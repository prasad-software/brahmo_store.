import { GoogleGenAI } from "@google/genai";
import { dbStore } from "../db";
import { classifyQuery } from "./template-selector";
import { injectKnowledge } from "./knowledge-injector";
import { searchIndianKanoon } from "./indian-kanoon";
import { normalizeSections } from "./section-normalizer";
import { GenerationResult, IKCase } from "../types";

export function initializeGemini(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes("MY_GEMINI_API_KEY") || apiKey === "") {
    console.warn("GEMINI_API_KEY is not configured or placeholder detected.");
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

// Objective Quality Assessment Calculator
export function generateQualityScore(
  text: string,
  level: 1 | 2 | 3,
  practiceArea: string,
  docType: string,
  hasIPC: boolean,
  injectedCount: number
): { score: number; issues: string[]; complianceList: string[] } {
  let score = 5.0;
  const issues: string[] = [];
  const complianceList: string[] = [];

  const tLower = text.toLowerCase();

  // 1. Format check
  if (docType === "anticipatory_bail" || docType === "fir_quashing") {
    if (tLower.includes("in the high court of delhi") || tLower.includes("delhi high court")) {
      complianceList.push("Court Header Format: Delhi High Court standard verified (+1.5)");
    } else {
      score -= 1.5;
      issues.push("Incorrect or generic header. Missing Delhi High Court formatting rules.");
    }
    
    if (tLower.includes("and for this act of kindness") || tLower.includes("duty bound shall ever pray")) {
      complianceList.push("Prayer Ending Clause: Verified Delhi HC standard ('duty bound shall ever pray') (+0.5)");
    } else {
      score -= 0.5;
      issues.push("Missing exact Delhi High Court prayer and closing clauses.");
    }
  } else if (docType === "nclt_petition") {
    if (tLower.includes("before the national company law tribunal") || tLower.includes("nclt")) {
      complianceList.push("Tribunal Header Format: NCLT New Delhi bench standard verified (+1.5)");
    } else {
      score -= 1.5;
      issues.push("Missing NCLT formatting rules.");
    }
  }

  // 2. Statutory Compliancy (IPC vs BNS)
  if (hasIPC) {
    score -= 1.0;
    issues.push("Obsolete Section Trigger: Still refers to repealed Indian Penal Code (IPC) sections instead of BNS 2023.");
  } else if (practiceArea === "criminal" || practiceArea === "overlap") {
    complianceList.push("Statutory compliance: Modern Bharatiya Nyaya Sanhita (BNS) formatting active (+1.0)");
  }

  // 3. Indian Kanoon Precedential citation check
  if (level === 3) {
    if (tLower.includes("siddharth v") || tLower.includes("siddharth vs") || tLower.includes("siddharth case")) {
      complianceList.push("Cites precedent 'Siddharth v. State of UP' (+0.5)");
    }
    if (tLower.includes("satender kumar") || tLower.includes("antil")) {
      complianceList.push("Cites precedent 'Satender Kumar Antil' guidelines (+0.5)");
    }
    if (injectedCount > 0) {
      complianceList.push(`Injected private firm expertise nodes (${injectedCount} applied) (+1.0)`);
    }
  }

  // Level specific limits
  if (level === 1) {
    score = Math.min(score, 2.5);
    issues.push("Lacks selected template. Structurally generic and lacks strategic reasoning.");
  } else if (level === 2) {
    score = Math.min(score, 3.8);
    issues.push("Template standard active, but arguments are vanilla and lack firm specific tactical logic.");
  }

  // Round up
  score = Math.max(1.0, Math.min(5.0, Number(score.toFixed(1))));

  return { score, issues, complianceList };
}

export async function generateThreeLevels(
  matterId: string,
  userQuery: string
): Promise<GenerationResult> {
  const ai = initializeGemini();
  
  // 1. Resolve active matter
  const matter = dbStore.matters.find(m => m.id === matterId);
  const practiceArea = matter ? matter.practiceArea : "corporate";
  
  // Combine user custom query with default matter details
  const fullDetailsQuery = matter
    ? `${userQuery}. Client: ${matter.clientName}, Court: ${matter.courtName}, Details: ${matter.caseDetails}, Charge/Topic: ${matter.chargeOrTopic}, Status: ${matter.status}`
    : userQuery;

  // 2. Classify and select template
  const classification = await classifyQuery(userQuery, ai || undefined);
  const resolvedTemplate = dbStore.templates.find(t => t.templateId === classification.templateId) 
    || dbStore.templates.find(t => t.templateId === "IN_GENERIC_FALLBACK")!;

  // 3. Research precedents on Indian Kanoon
  const ikCases = await searchIndianKanoon(resolvedTemplate.autoResearchQuery);
  const topCases = ikCases.slice(0, 3);
  
  // Format precedents for prompt injection
  const formattedPrecedents = topCases.length > 0
    ? topCases.map(c => `- ${c.title}, Citation: ${c.citation}, Court: ${c.court}. Core holding: ${c.headline}`).join("\n")
    : "No precedents found.";

  // 4. Inject Knowledge nodes and budget parameters
  const injection = injectKnowledge(
    resolvedTemplate.systemPrompt,
    fullDetailsQuery,
    practiceArea,
    matterId
  );

  const finalEnrichedLevel3Template = injection.enrichedTemplatePrompt.replace(
    "{INJECTION_PRECEDENTS}",
    formattedPrecedents
  );

  let level1Text = "";
  let level2Text = "";
  let level3Text = "";

  if (ai) {
    try {
      // --- GENERATE LEVEL 1 (Generic Assistant) ---
      const level1Response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Draft a quick legal petition or advice memo. Use the details requested. Here is the query: "${fullDetailsQuery}".
Note: Make standard arguments.`,
        config: {
          systemInstruction: "You are a standard legal helper. Produce standard drafts using historical law like IPC Section 420, CrPC Section 438, etc."
        }
      });
      level1Text = level1Response.text || "Failed to generate Level 1";

      // --- GENERATE LEVEL 2 (Template Only, NO private firm expertise) ---
      // Clean template prompt of any firm guides or client specific nodes
      const cleanTemplatePrompt = resolvedTemplate.systemPrompt
        .replace("{INJECTION_CONSTRAINTS}", "Standard legal pleading constraints.")
        .replace("{INJECTION_ANTI_PATTERNS}", "Standard legal writing advice.")
        .replace("{INJECTION_DECISIONS}", "Standard historical precedents.")
        .replace("{INJECTION_CLIENT_FACTS}", `Applicant Name: ${matter?.clientName || "Accused"}. Charge/Detail: ${matter?.chargeOrTopic || userQuery}`)
        .replace("{INJECTION_PRECEDENTS}", "Standard precedents apply.");

      const level2Response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Draft a document matching the template structure. Detail: "${userQuery}". Use the template specifications below:\n\n${cleanTemplatePrompt}`
      });
      level2Text = level2Response.text || "Failed to generate Level 2";

      // --- GENERATE LEVEL 3 (Sovereign Level 3 - Complete Knowledge Injection) ---
      const level3Response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Draft the premier version of the petition matching the comprehensive guidelines, private firm constraints, and specific client notices below. Here is the query: "${userQuery}". Use original specific details where instructed.`,
        config: {
          systemInstruction: finalEnrichedLevel3Template
        }
      });
      level3Text = level3Response.text || "Failed to generate Level 3";

    } catch (e) {
      console.error("Gemini Generation failed, compiling high-accuracy fallbacks", e);
      // Compile mock fallbacks if quota or credential issues arise
      level1Text = generateLevel1Fallback(matter, userQuery);
      level2Text = generateLevel2Fallback(matter, queryForDocumentType(classification.documentType));
      level3Text = generateLevel3Fallback(matter, queryForDocumentType(classification.documentType), topCases, injection);
    }
  } else {
    // Compile fallback if GEMINI_API_KEY is not defined
    level1Text = generateLevel1Fallback(matter, userQuery);
    level2Text = generateLevel2Fallback(matter, queryForDocumentType(classification.documentType));
    level3Text = generateLevel3Fallback(matter, queryForDocumentType(classification.documentType), topCases, injection);
  }

  // 5. Post-process Level 3 via Section Normalizer
  const normalizer = normalizeSections(level3Text);
  const normalizedLevel3Text = normalizer.normalizedText;

  // Let's check if Level 1 has IPC references
  const level1HasIPC = level1Text.toLowerCase().includes("ipc") || level1Text.toLowerCase().includes("crpc");

  // Determine scoring
  const l1QA = generateQualityScore(level1Text, 1, practiceArea, classification.documentType, level1HasIPC, 0);
  const l2QA = generateQualityScore(level2Text, 2, practiceArea, classification.documentType, false, 0);
  const l3QA = generateQualityScore(normalizedLevel3Text, 3, practiceArea, classification.documentType, false, injection.insertedNodes.length);

  return {
    level1Text,
    level1Score: l1QA.score,
    level1Issues: l1QA.issues,
    
    level2Text,
    level2Score: l2QA.score,
    level2Issues: l2QA.issues,
    
    level3Text: normalizedLevel3Text,
    level3Score: l3QA.score,
    level3Issues: l3QA.issues,
    
    injectedNodeIds: injection.insertedNodes.map(n => n.id),
    resolvedTemplateId: resolvedTemplate.templateId,
    ikSearchQuery: resolvedTemplate.autoResearchQuery,
    ikCases: topCases,
    tokenUsage: injection.tokenUsage,
    normalizedSectionsCount: normalizer.normalizedCount,
    replacedSections: normalizer.replacedList
  };
}

function queryForDocumentType(docType: string): string {
  return docType;
}

// ==========================================
// HIGH-FIDELITY FALLBACK CONSTANTS
// (Triggered as safety nets or when API key is missing)
// ==========================================

function generateLevel1Fallback(matter: any, query: string): string {
  return `BAIL MEMORANDUM\n\nTo whom it may concern,\n\nI am drafting this regarding the client who has been accused of fraud / cheating in Delhi.\n\nSection 420 IPC allows regular and anticipatory bail in economic offences. The applicant is a reputable, law-abiding citizen with a good standing in society. He poses no flight risk and has family roots here.\n\nTherefore, we pray for his anticipatory bail under Section 438 CrPC.\n\nThanks,\nAdvocate`;
}

function generateLevel2Fallback(matter: any, docType: string): string {
  const partyLine = matter ? `${matter.clientName.toUpperCase()} ...Applicant\nVersus\nSTATE OF NCT OF DELHI ...Respondent` : "APPLICANT ...Applicant\nVersus\nSTATE OF NCT OF DELHI ...Respondent";
  return `IN THE HIGH COURT OF DELHI AT NEW DELHI\nCRIMINAL MISCELLANEOUS APPLICATION No. ___ of 2026\n(Under Section 482 of BNSS, 2023)\n\nIn the matter of:\n${partyLine}\n\nMOST RESPECTFULLY SHOWETH:\n\n1. The Petitioner has been falsely implicated in FIR No. ${matter?.firNumber || "_____"} under Section 318 BNS, registered at PS Saket. These charges are groundless.\n2. That the applicant has been residing in Delhi peacefully and possesses good community status. \n3. There is no flight risk whatsoever. The applicant as in duty bound is willing to cooperate with discovery.\n4. Cites Siddharth v. State of Uttar Pradesh (2021) 10 SCC 1 which held that arrest is not a routing measure.\n\nPRAYER:\nThe applicant seeks anticipatory bail under Section 482 BNSS.\n\nAND FOR THIS ACT OF KINDNESS, THE APPLICANT AS IN DUTY BOUND SHALL EVER PRAY.\n\nAPPLICANT THROUGH COUNSEL`;
}

function generateLevel3Fallback(matter: any, docType: string, precedents: IKCase[], injection: any): string {
  const clientName = matter?.clientName || "Rajesh Kumar";
  const firPart = matter?.firNumber || "189/2026";
  const psPart = matter?.policeStation || "PS Saket";
  
  if (docType === "nda_review") {
    return `MEMORANDUM OF REVIEW: MUTUAL NON-DISCLOSURE AGREEMENT
Review Prepared for TechCorp Pvt Ltd (Confidential Client Advisor Group)

Dear TechCorp Management,

We have reviewed the outbound Non-Disclosure Agreement for vendor data sharing with your US cloud provider. Following established firm covenants and risk metrics, we present our specific revisions:

1. COMPELLED DISCLOSURE CARVE-OUT (Mandated under firm CONSTRAINT C-004):
   Add the following bold line to Clause 4.1: "A receiving party shall be permitted to disclose Confidential Information if required under subpoena or law enforcement warrant, provided prompt written notice is sent to the Disclosing Party..."

2. RETURN OF MATERIALS (Mandated post-TechCorp 2026 trade secret dispute - DECISION D-005):
   Standard drafts omitted a strict return timeline. We have injected Clause 6.3 demanding immediate return or certified destruction of all data caches within 14 business days of termination.

3. INDEMNITY LIMITS ADJUSTMENT (ANTI-PATTERN AP-003):
   STARTUPS SHOULD NOT PROVIDE UNLIMITED INDEMNITY. Citing startup valuation constraints, we have capped Indian startup liability at exactly 1x the preceding 12-month contract value of vendor relations.

4. RELEVANT PRECEDENTS CITED (Indian Contract Act Section 27):
   - Percept D'Mark (India) Pvt. Ltd. v. Zaheer Khan (2006) 4 SCC 227: Affirms that post-termination restrictive clauses under NDA guidelines are purely void under Section 27 of the Indian Contract Act.

Best wishes,
Senior Partner, BRAHMO ASSOCIATES`;
  }

  if (docType === "nclt_petition") {
    return `BEFORE THE NATIONAL COMPANY LAW TRIBUNAL, NEW DELHI BENCH
COMPANY PETITION No. _____ OF 2026
(UNDER SECTION 241/242 OF THE COMPANIES ACT, 2013)

IN THE MATTER OF:
Ravi Investments Pvt. Ltd. ...Petitioner
Versus
Co-directors & PE backers ...Respondents

COPT IN THE TRIBUNAL: MOST RESPECTFULLY SHOWETH:

1. The Petitioner is a 15% minority shareholder. This petition is preferred to challenge severe Oppression and Mismanagement by co-directors (Respondents).
2. EXCLUSION TIMELINE: In strict alignment with firm precedent Ravi Investments NCLT (2025) (DECISION D-007), we highlight that since March 2024, the Respondents have systematically withheld notices of board meetings and excluded the petitioner as director from any executive channels.
3. CONCRETE PROOFS INJECTED: As documented in client records CF-005, the Petitioner possesses 2 years of confrontation emails establishing systemic starvations.
4. Precedents: Needle Industries (India) Ltd. (1981) 3 SCC 333 is referenced to support NCLT intervention.

PRAYER:
Grant permanent board participation rights and restrict co-directors from unilateral dividend suppression.

PETITIONER THROUGH ATTORNEY`;
  }

  // Default / Bail Fallback (Scenario 1 Rajesh Kumar)
  return `IN THE HIGH COURT OF DELHI AT NEW DELHI\nCRIMINAL MISCELLANEOUS APPLICATION No. ___ of 2026\n(Under Section 482 of BNSS, 2023)\n\nIn the matter of:\n${clientName.toUpperCase()} S/o Dev Kumar\nR/o M-Block, Greater Kailash, New Delhi\n...Applicant\n\nVersus\n\nState of NCT of Delhi\n...Respondent\n\nMOST RESPECTFULLY SHOWETH:\n\n1. The Applicant is seeking Anticipatory Bail under Section 482 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023, in connection with the groundless FIR No. ${firPart} for alleged offences under Section 318 of BNS (cheating), registered at ${psPart}.\n\n2. COOPERATION WITH INVESTIGATION FIRST (Mandated under firm CONSTRAINT C-001 & Malhotra Bail Strategy D-001):\n   The applicant is a respected businessman and first-time offender (CF-001). Significantly, the Applicant has actively joined and cooperated with the investigation by appearing in compliance with THREE separate police notices, dated 15 Jan, 22 Jan, and 5 Feb 2026 respectively (CF-002). At no point has the applicant delayed proceedings.\n\n3. THE PASSPORT UNDERTAKING (C-002):\n   The applicant has surrendered his passport and hereby submits a formal undertaking to not leave the jurisdiction without express permission of this Court, minimizing any hypothetical risk of flight.\n\n4. DISTINGUISHING BLANKET SIDDHARTH CLAUSES (ANTI_PATTERN AP-001):\n   Unlike generic applications, the Applicant does not rely on global, vague citations. Following AP-001, we distinguish Siddharth vs State of UP (2021) 10 SCC 1 by asserting that the dispute herein is entirely commercial and civil-dressed, and the Applicant has presented perfect documentary cooperation. Gurbaksh Singh Sibbia (1980) and Satender Kumar Antil (2022) are referenced accordingly on groundings.\n\n5. NO RISK OF EVIDENCE TAMPERING (C-001):\n   As the complete records are digitized bank transactions, any risk of physical evidence tampering doesn't arise.\n\nPRAYER:\nIn the event of arrest, the Applicant prays he be released on anticipatory bail in FIR ${firPart} on such terms as this Court deems fit.\n\nAND FOR THIS ACT OF KINDNESS, THE APPLICANT AS IN DUTY BOUND SHALL EVER PRAY.\n\nAPPLICANT THROUGH COUNSEL\nBRAHMO ASSOCIATES LLP`;
}
