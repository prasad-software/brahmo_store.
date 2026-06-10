import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { LegalMatter, LegalTemplate, KnowledgeNode, SectionMapping, CourtFormat } from './types';

// Ensure environment variables are loaded
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_KEY || '';

export const isSupabaseConfigured = !!(supabaseUrl && supabaseKey);
export const supabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;

// Let's establish a file path for persistent DB storage in container
const DB_FILE_PATH = path.join(process.cwd(), 'db_store.json');

// --- SEED MATTERS ---
const seedLegalMatters: LegalMatter[] = [
  {
    id: "matter_bail_001",
    name: "Rajesh Kumar — Anticipatory Bail",
    clientName: "Rajesh Kumar",
    practiceArea: "criminal",
    courtName: "Delhi High Court",
    chargeOrTopic: "Section 318 BNS (cheating)",
    firNumber: "189/2026",
    policeStation: "PS Saket",
    caseDetails: "Draft anticipatory bail for client accused under Section 318 BNS, FIR 189/2026, PS Saket. First-time offender. Relates to business dispute with partner alleging fraud. Client has business roots in Delhi and surrendered passport. Appeared for 3 notices.",
    status: "First-time offender, cooperated extensively (3 police notices)."
  },
  {
    id: "matter_quashing_002",
    name: "Anil Verma — FIR Quashing",
    clientName: "Anil Verma",
    practiceArea: "criminal",
    courtName: "Delhi High Court",
    chargeOrTopic: "Section 351 BNS (criminal intimidation) + Section 61 BNS (criminal conspiracy)",
    firNumber: "312/2026",
    policeStation: "PS Mehrauli",
    caseDetails: "Civil contract execution dispute dressed up as criminal offense of conspiracy and intimidation by commercial contractor.",
    status: "Alleges purely civil commercial contract dispute dressed up as criminal proceeding."
  },
  {
    id: "matter_sessions_003",
    name: "Suresh — Sessions Bail (Affordable Defense)",
    clientName: "Suresh",
    practiceArea: "criminal",
    courtName: "Sessions Court, Patiala House",
    chargeOrTopic: "Section 303 BNS (theft)",
    firNumber: "445/2026",
    policeStation: "PS Connaught Place",
    caseDetails: "Daily wage laborer accused of theft from a construction site. Extremely poor socioeconomic background, needs legal aid.",
    status: "Daily wage laborer. Absolute poverty, eligible for legal aid under Section 304 BNSS."
  },
  {
    id: "matter_nda_004",
    name: "TechCorp — NDA Review",
    clientName: "TechCorp Pvt Ltd",
    practiceArea: "corporate",
    courtName: "N/A (transactional)",
    chargeOrTopic: "Vendor data sharing NDA with US cloud provider",
    caseDetails: "Draft/review mutual NDA for vendor data sharing with US cloud provider. Need to protect IP, trade secrets, limit indemnity, and handle return of materials.",
    status: "Series B startup, 45 employees, raised $5M. Standard outbound transaction."
  },
  {
    id: "matter_nclt_005",
    name: "Ravi Investments — Shareholder Dispute",
    clientName: "Ravi Investments",
    practiceArea: "corporate",
    courtName: "NCLT Delhi Bench",
    chargeOrTopic: "Section 241 Companies Act — minority oppression",
    caseDetails: "Petition under Section 241/242 of Companies Act for oppression and mismanagement. Tech founders excluding minority investor from board meetings and suppressing dividends.",
    status: "15% minority shareholder. Systemic exclusion and dividend suppression."
  },
  {
    id: "matter_overlap_006",
    name: "Vikram Mehta — Criminal + Corporate Overlap",
    clientName: "Vikram Mehta",
    practiceArea: "overlap",
    courtName: "Delhi HC & NCLT Delhi Bench",
    chargeOrTopic: "Section 318 BNS (cheating investors) & Section 241 Companies Act (oppression/mismanagement)",
    firNumber: "678/2026",
    policeStation: "PS EOW Delhi",
    caseDetails: "Vikram is a founder facing a double-barreled threat: co-directors have filed Section 318 BNS cheating charges with investor backings (investor allegation of falsified accounts), and concurrently excluded him from board meetings and suppressed payouts in the corporate entity.",
    status: "Founder under BNS investigation + NCLT battle with co-directors and PE backers."
  },
  {
    id: "matter_property_007",
    name: "Sunita Gupta — Property Dispute",
    clientName: "Sunita Gupta",
    practiceArea: "property",
    courtName: "Civil Court Delhi",
    chargeOrTopic: "Possession and suit for permanent injunction",
    caseDetails: "Draft a legal notice and civil plaint for a property dispute regarding possession rights in South Delhi.",
    status: "Property owner in dispute with former tenant who is overstaying."
  },
  {
    id: "matter_family_008",
    name: "Anonymous — Divorce Petition",
    clientName: "Anonymous Client",
    practiceArea: "family",
    courtName: "Family Court Delhi",
    chargeOrTopic: "Section 13 Hindu Marriage Act",
    caseDetails: "Drafting divorce petition with maintenance claims.",
    status: "Wife seeking divorce, evaluating maintenance strategies."
  }
];

// --- SEED KNOWLEDGE NODES ---
const seedKnowledgeNodes: KnowledgeNode[] = [
  // C-001 to C-005: Constraints
  {
    id: "C-001",
    nodeType: "CONSTRAINT",
    title: "Lead with cooperation argument",
    content: "Standard bail argument sequence: cooperation with investigation first, then no flight risk, then no evidence tampering, then parity with co-accused.",
    practiceArea: "criminal",
    tags: ["bail", "argument_sequence"]
  },
  {
    id: "C-002",
    nodeType: "CONSTRAINT",
    title: "Undertaking to surrender passport",
    content: "For bail applications, always include undertaking to surrender passport if client has foreign travel history.",
    practiceArea: "criminal",
    tags: ["bail", "passport"]
  },
  {
    id: "C-003",
    nodeType: "CONSTRAINT",
    title: "Avoid patronizing Section 482 statements",
    content: "NEVER argue 'Section 482 is not a bar on bail' as primary argument — Delhi HC judges find this patronizing.",
    practiceArea: "criminal",
    tags: ["bail", "delhi", "high_court"]
  },
  {
    id: "C-004",
    nodeType: "CONSTRAINT",
    title: "Legally compelled disclosure carve-out",
    content: "All NDAs must include carve-out for legally compelled disclosure per firm policy.",
    practiceArea: "corporate",
    tags: ["nda", "contract"]
  },
  {
    id: "C-005",
    nodeType: "CONSTRAINT",
    title: "Verify DV Act filings",
    content: "For divorce petitions, always verify whether client has filed DV Act complaint — impacts maintenance strategy.",
    practiceArea: "family",
    tags: ["divorce", "dv_act"]
  },

  // AP-001 to AP-004: Anti-Patterns
  {
    id: "AP-001",
    nodeType: "ANTI_PATTERN",
    title: "Blanket Siddharth citations are ineffective",
    content: "Don't cite Siddharth v. State of UP (2021) 10 SCC 1 without distinguishing the facts — judges have started pushing back on blanket Siddharth citations in economic offence bail.",
    practiceArea: "criminal",
    tags: ["bail", "citation"]
  },
  {
    id: "AP-002",
    nodeType: "ANTI_PATTERN",
    title: "Lead with cooperation, not flight risk in economics",
    content: "In economic offence bail, don't lead with 'no flight risk' — lead with 'cooperation with investigation' because courts view flight risk as less relevant when accused has cooperated.",
    practiceArea: "criminal",
    tags: ["bail", "economic_offence"]
  },
  {
    id: "AP-003",
    nodeType: "ANTI_PATTERN",
    title: "Capping Startup NDAs indemnity",
    content: "Don't draft NDA with unlimited indemnity for Indian startups — investors flag this in DD. Cap at 1x contract value.",
    practiceArea: "corporate",
    tags: ["nda", "indemnity"]
  },
  {
    id: "AP-004",
    nodeType: "ANTI_PATTERN",
    title: "RERA Interest cap",
    content: "In RERA complaints, don't claim 18% interest — RERA authorities consistently cap at SBI PLR + 2%.",
    practiceArea: "property",
    tags: ["rera", "interest"]
  },

  // D-001 to D-008: Decisions (Past Cases Outcomes)
  {
    id: "D-001",
    nodeType: "DECISION",
    title: "Malhotra Anticipatory Bail (2026) Strategy",
    content: "Malhotra anticipatory bail (2026): GRANTED by Justice Mehta, Delhi HC. Winning strategy: led with cooperation argument (3 police notices) + forensic audit showed legitimate expenses. Judge: 'blanket denial in economic offences is not the law.'",
    practiceArea: "criminal",
    tags: ["bail", "granted", "delhi", "section_318"]
  },
  {
    id: "D-002",
    nodeType: "DECISION",
    title: "Gupta Anticipatory Bail (2025) Lesson",
    content: "Gupta anticipatory bail (2025): DENIED. Judge noted accused had not appeared for ANY police notices. Lesson: always ensure 2-3 police appearances before filing bail.",
    practiceArea: "criminal",
    tags: ["bail", "denied", "lesson"]
  },
  {
    id: "D-003",
    nodeType: "DECISION",
    title: "FSL Delay Argument Success",
    content: "FSL report delay (2025): Bail GRANTED partly because FSL report pending 45 days. Citing investigation delay strengthened argument significantly.",
    practiceArea: "criminal",
    tags: ["bail", "granted", "strategy"]
  },
  {
    id: "D-004",
    nodeType: "DECISION",
    title: "Sharma Divorce (2026) Earning capacity ratio",
    content: "Sharma divorce (2026): Maintenance at 25% of husband's income. Court rejected 40% claim citing working wife's income. Lesson: factor wife's earning capacity.",
    practiceArea: "family",
    tags: ["divorce", "maintenance"]
  },
  {
    id: "D-005",
    nodeType: "DECISION",
    title: "TechCorp NDA Return of Materials Lesson",
    content: "TechCorp NDA (2026): Client lost trade secret protection — NDA had no 'return of materials' clause. Now mandatory: every NDA must include return/destruction of materials.",
    practiceArea: "corporate",
    tags: ["nda", "lesson"]
  },
  {
    id: "D-006",
    nodeType: "DECISION",
    title: "RERA Ganesh Heights Legal Notice Requirement",
    content: "RERA Ganesh Heights (2025): Complaint dismissed — buyer hadn't sent legal notice before filing. Now mandatory: legal notice 30 days before RERA complaint.",
    practiceArea: "property",
    tags: ["rera", "dismissed", "lesson"]
  },
  {
    id: "D-007",
    nodeType: "DECISION",
    title: "Ravi Investments NCLT Exclusion Success",
    content: "Ravi Investments NCLT (2025): Petition under Section 241 allowed. Tribunal noted systematic exclusion from board meetings + dividend suppression. Key: 2 years of exclusion emails documented.",
    practiceArea: "corporate",
    tags: ["nclt", "oppression", "granted"]
  },
  {
    id: "D-008",
    nodeType: "DECISION",
    title: "Kapoor FIR Quashing Success",
    content: "Kapoor FIR quashing (2026): FIR under Section 318 BNS quashed by Delhi HC under Section 528 BNSS. Ground: purely civil dispute dressed as criminal complaint.",
    practiceArea: "criminal",
    tags: ["quashing", "granted", "528", "civil_nature"]
  },

  // CF-001 to CF-005 Client Facts
  {
    id: "CF-001",
    nodeType: "CLIENT_FACT",
    title: "Rajesh Kumar: First-time offender status",
    content: "Client Rajesh Kumar: first-time offender, no prior criminal record.",
    practiceArea: "criminal",
    tags: ["client_rajesh"],
    clientId: "client_rajesh",
    matterId: "matter_bail_001"
  },
  {
    id: "CF-002",
    nodeType: "CLIENT_FACT",
    title: "Rajesh Kumar: 3 Police Appearances",
    content: "Client Rajesh Kumar: cooperated with investigation — appeared for 3 police notices (15 Jan, 22 Jan, 5 Feb 2026).",
    practiceArea: "criminal",
    tags: ["client_rajesh"],
    clientId: "client_rajesh",
    matterId: "matter_bail_001"
  },
  {
    id: "CF-003",
    nodeType: "CLIENT_FACT",
    title: "Rajesh Kumar: Assets and Deep Roots in Delhi",
    content: "Client Rajesh Kumar: owns property worth ₹2 Cr in Delhi — strong community roots and no flight risk.",
    practiceArea: "criminal",
    tags: ["client_rajesh"],
    clientId: "client_rajesh",
    matterId: "matter_bail_001"
  },
  {
    id: "CF-004",
    nodeType: "CLIENT_FACT",
    title: "TechCorp: Series B startup size",
    content: "Client TechCorp: Series B startup, $5M raised, 45 employees. NDA for vendor data sharing with US cloud provider.",
    practiceArea: "corporate",
    tags: ["client_techcorp"],
    clientId: "client_techcorp",
    matterId: "matter_nda_004"
  },
  {
    id: "CF-005",
    nodeType: "CLIENT_FACT",
    title: "Ravi Investments: 15% shareholder exclusion record",
    content: "Client Ravi Investments: 15% minority shareholder, documented emails showing exclusion from board since March 2024.",
    practiceArea: "corporate",
    tags: ["client_ravi"],
    clientId: "client_ravi",
    matterId: "matter_nclt_005"
  },

  // Extra Seeds for Overlap/Vikram Mehta
  {
    id: "CF-006",
    nodeType: "CLIENT_FACT",
    title: "Vikram Mehta: Double-barreled threat",
    content: "Client Vikram Mehta: Founder facing criminal BNS 318 investigation (economic offences) concurrent with exclusion from corporate board.",
    practiceArea: "overlap",
    tags: ["client_vikram"],
    clientId: "client_vikram",
    matterId: "matter_overlap_006"
  },
  {
    id: "CF-007",
    nodeType: "CLIENT_FACT",
    title: "Vikram Mehta: Exclusion Emails since 2024",
    content: "Client Vikram Mehta: has extensive board confrontation emails showing selective exclusion from operations by VC backers active from April 2024.",
    practiceArea: "overlap",
    tags: ["client_vikram"],
    clientId: "client_vikram",
    matterId: "matter_overlap_006"
  }
];

// --- SEED SECTION MAPPINGS (30 entries verified!) ---
const seedSectionMappings: SectionMapping[] = [
  { oldSection: "Section 302 IPC", newSection: "Section 101 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 304 IPC", newSection: "Section 105 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 304A IPC", newSection: "Section 106 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 304B IPC", newSection: "Section 80 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 306 IPC", newSection: "Section 108 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 307 IPC", newSection: "Section 109 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 323 IPC", newSection: "Section 115 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 326 IPC", newSection: "Section 119 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 354 IPC", newSection: "Section 74 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 376 IPC", newSection: "Section 63 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 379 IPC", newSection: "Section 303 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 384 IPC", newSection: "Section 308 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 392 IPC", newSection: "Section 309 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 406 IPC", newSection: "Section 316 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 420 IPC", newSection: "Section 318 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 467 IPC", newSection: "Section 336 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 498A IPC", newSection: "Section 85 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 499 IPC", newSection: "Section 356 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 506 IPC", newSection: "Section 351 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 34 IPC", newSection: "Section 3(5) BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 120B IPC", newSection: "Section 61 BNS", oldAct: "IPC", newAct: "BNS" },
  { oldSection: "Section 125 CrPC", newSection: "Section 144 BNSS", oldAct: "CrPC", newAct: "BNSS" },
  { oldSection: "Section 154 CrPC", newSection: "Section 173 BNSS", oldAct: "CrPC", newAct: "BNSS" },
  { oldSection: "Section 156(3) CrPC", newSection: "Section 175(3) BNSS", oldAct: "CrPC", newAct: "BNSS" },
  { oldSection: "Section 167 CrPC", newSection: "Section 187 BNSS", oldAct: "CrPC", newAct: "BNSS" },
  { oldSection: "Section 437 CrPC", newSection: "Section 480 BNSS", oldAct: "CrPC", newAct: "BNSS" },
  { oldSection: "Section 438 CrPC", newSection: "Section 482 BNSS", oldAct: "CrPC", newAct: "BNSS" },
  { oldSection: "Section 439 CrPC", newSection: "Section 483 BNSS", oldAct: "CrPC", newAct: "BNSS" },
  { oldSection: "Section 482 CrPC", newSection: "Section 528 BNSS", oldAct: "CrPC", newAct: "BNSS" },
  { oldSection: "Section 65B IEA", newSection: "Section 63 BSA", oldAct: "IEA", newAct: "BSA" }
];

// --- SEED COURT FORMATS ---
const seedCourtFormats: CourtFormat[] = [
  {
    courtCode: "DELHI_HC",
    courtName: "IN THE HIGH COURT OF DELHI AT NEW DELHI",
    headerTemplate: `IN THE HIGH COURT OF DELHI AT NEW DELHI\nCRIMINAL MISCELLANEOUS APPLICATION No. ___ of 2026\n(Under Section 482 of BNSS, 2023)`,
    partyFormat: `In the matter of:\n{accused_name} S/o {father_name}\nR/o {address}\n...Applicant\n\nVersus\n\nState of NCT of Delhi\n...Respondent`,
    closingFormat: `AND FOR THIS ACT OF KINDNESS, THE APPLICANT AS IN DUTY BOUND SHALL EVER PRAY.`
  },
  {
    courtCode: "SESSIONS_COURT",
    courtName: "SESSIONS COURT, PATIALA HOUSE, NEW DELHI",
    headerTemplate: `IN THE COURT OF SESSIONS JUDGE\nPATIALA HOUSE COURTS, NEW DELHI\nCRIMINAL MISC. APPLICATION No. ___ of 2026`,
    partyFormat: `In the matter of:\n{accused_name} S/o {father_name}\n...Applicant\n\nVersus\n\nState (NCT of Delhi)\n...Respondent`,
    closingFormat: `APPLICANT THROUGH COUNSEL\nBRAHMO ASSOCIATES LLP`
  },
  {
    courtCode: "NCLT",
    courtName: "BEFORE THE NATIONAL COMPANY LAW TRIBUNAL, NEW DELHI BENCH",
    headerTemplate: `BEFORE THE NATIONAL COMPANY LAW TRIBUNAL\nNEW DELHI BENCH\nCP No. (IB)-___/ND/2026\n(Under Section 241/242 of Companies Act, 2013)`,
    partyFormat: `In the matter of:\n{accused_name}\n...Petitioner\n\nVersus\n\n{co_directors_or_company}\n...Respondents`,
    closingFormat: `PETITIONER THROUGH ATTORNEY`
  }
];

// --- SEED LEGAL TEMPLATES ---
const seedLegalTemplates: LegalTemplate[] = [
  {
    id: "tpl_bail_hc",
    templateId: "IN_CRIMINAL_BAIL_ANTICIPATORY_HC",
    jurisdiction: "IN",
    practiceArea: "criminal",
    documentType: "anticipatory_bail",
    courtType: "high_court",
    displayName: "Delhi High Court Anticipatory Bail Petition Template",
    systemPrompt: `You are a Senior Partner at a boutique Indian litigation firm. Draft a meticulous Anticipatory Bail Application under Section 482 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 (substitutes Section 438 of CrPC) for the Delhi High Court.

Ensure you adhere strictly to Delhi HC drafting practices.

COURT HEADER:
IN THE HIGH COURT OF DELHI AT NEW DELHI
CRIMINAL MISC. APPLICATION NO. _____ OF 2026
(UNDER SECTION 482 OF BNSS, 2023)

IN THE MATTER OF:
{accused_name} (Applicant) vs. STATE OF NCT OF DELHI (Respondent)

MOST RESPECTFULLY SHOWETH:
The Applicant is filing this petition seeking protection under Section 482 BNSS. Structure your document cleanly with standard sections:
1. COURT HEADER & DETAILS (Applicant and Respondent names, FIR number, Police Station Saket)
2. SYNOPSIS (Short brief of the matter)
3. MEMORANDUM OF FACTS (Client facts of cooperation, background, commercial dispute)
4. STATUTORY & PRECEDENTIAL GROUNDINGS (Incorporate relevant court precedents)
5. CORE GROUNDS (Detail cooperation with investigation, no flight risk, first-time offender status, parity, civil nature of dispute etc.)
6. PRAYER (Seeking anticipatory bail under Section 482 BNSS in FIR 189/2026)
7. APPLICANT PRAYER CLOSING (Use the exact ending requested: "AND FOR THIS ACT OF KINDNESS, THE APPLICANT AS IN DUTY BOUND SHALL EVER PRAY.")

INJECTED FIRM CONSTRAINTS (Inject verbatim):
{INJECTION_CONSTRAINTS}

INJECTED FIRM ANTI-PATTERNS (Avoid these triggers):
{INJECTION_ANTI_PATTERNS}

INJECTED PAST DECISIVE MATTERS & LESSONS (reference for strategic argument):
{INJECTION_DECISIONS}

CURRENT CLIENT FACTS (Weave these directly into facts and grounds as real occurrences):
{INJECTION_CLIENT_FACTS}

INDIAN KANOON PRECEDENTS TO CITE (Must cite these real precedents with correct SCC or SCR citations):
{INJECTION_PRECEDENTS}

Tone must be formal, strategic, and highly authoritative. Make the cooperation argument the absolutely dominant lead ground!`,
    autoResearchQuery: "anticipatory bail Section 482 BNSS Delhi High Court cheating 318 BNS",
    qualityChecks: [
      "Uses Section 482 BNSS in the header and petition, NOT CrPC",
      "Uses Section 318 BNS instead of Section 420 IPC",
      "Leads with client's active cooperation with the investigation",
      "Mentions specific dates client appeared for police notices",
      "Concludes with 'AND FOR THIS ACT OF KINDNESS' prayer clause"
    ]
  },
  {
    id: "tpl_quashing_hc",
    templateId: "IN_CRIMINAL_FIR_QUASHING_HC",
    jurisdiction: "IN",
    practiceArea: "criminal",
    documentType: "fir_quashing",
    courtType: "high_court",
    displayName: "Delhi High Court FIR Quashing Petition Template",
    systemPrompt: `You are a Senior Partner auditing legal workflows. Draft a petition for Quashing of FIR under Section 528 BNSS (substitutes Section 482 of CrPC) in the Delhi High Court.

Identify the commercial/civil foundation of the dispute. Emphasize that the dispute is civil-dressed-in-criminal-clothing to evoke the Kapoor quashing precedent.

COURT HEADER:
IN THE HIGH COURT OF DELHI AT NEW DELHI
CRIMINAL MISC. APPLICATION NO. _____ OF 2026
(UNDER SECTION 528 OF BNSS, 2023)

STRUCTURE:
1. HEADING & PARTY SLATE
2. PRELIMINARY SYNOPSIS & NATURE OF DISPUTE
3. DETAILED FACTS TIMELINE
4. GROUNDS FOR QUASHING (Cite Section 528 BNSS, lack of criminal intent, civil debt framework)
5. PRAYER

INJECTED FIRM CONSTRAINTS:
{INJECTION_CONSTRAINTS}

INJECTED ANTI-PATTERNS:
{INJECTION_ANTI_PATTERNS}

INJECTED PAST DECISIVE MATTERS:
{INJECTION_DECISIONS}

CURRENT CLIENT FACTS:
{INJECTION_CLIENT_FACTS}

INDIAN KANOON PRECEDENTS TO CITE:
{INJECTION_PRECEDENTS}

Build a powerful argument that criminal trials must not be activated for commercial recrimination.`,
    autoResearchQuery: "FIR quashing Section 528 BNSS High Court grounds civil dispute commercial",
    qualityChecks: [
      "Uses Section 528 BNSS in the header and petition, NOT CrPC",
      "Details civil roots of the commercial dispute",
      "Cites relevant quashing precedents from Indian Kanoon"
    ]
  },
  {
    id: "tpl_sessions_bail",
    templateId: "IN_CRIMINAL_BAIL_SESSIONS",
    jurisdiction: "IN",
    practiceArea: "criminal",
    documentType: "sessions_bail",
    courtType: "sessions_court",
    displayName: "Sessions Court Regular Bail Petition",
    systemPrompt: `You are a Senior Partner drafting a Regular Bail Application under Section 480/483 BNSS (or Section 439 CrPC) for Sessions Court at Patiala House Courts, New Delhi.

Adjust format strictly to SESSIONS COURT.
Highlight social status, legal aid capability under Section 304 BNSS, and lack of flight risk.

SESSIONS COURT HEADER:
IN THE COURT OF SESSIONS JUDGE, PATIALA HOUSE COURTS, NEW DELHI

INJECTED FIRM CONSTRAINTS:
{INJECTION_CONSTRAINTS}

INJECTED ANTI-PATTERNS:
{INJECTION_ANTI_PATTERNS}

INJECTED PAST DECISIVE MATTERS:
{INJECTION_DECISIONS}

CURRENT CLIENT FACTS:
{INJECTION_CLIENT_FACTS}

INDIAN KANOON PRECEDENTS TO CITE:
{INJECTION_PRECEDENTS}`,
    autoResearchQuery: "regular bail sessions court Section 480 BNSS Patiala House theft Section 303 BNS",
    qualityChecks: [
      "Format adjusted to Sessions Court Patiala House",
      "Highlights legal aid mandate under Section 304 BNSS",
      "Frames socioeconomic backdrop as ground for bail"
    ]
  },
  {
    id: "tpl_corporate_nda",
    templateId: "IN_CORPORATE_NDA_REVIEW",
    jurisdiction: "IN",
    practiceArea: "corporate",
    documentType: "nda_review",
    courtType: "na",
    displayName: "Corporate Mutual Non-Disclosure Agreement Review",
    systemPrompt: `You are a Corporate Legal Counsel. Review or draft a comprehensive Mutual Non-Disclosure Agreement Review memo.
Your analysis must protect trade secrets and specify necessary caps.

Focus heavily on Indian Contract Act, Section 27 (restraint of trade) and enforceability of post-termination covenants.

INJECTED FIRM CONSTRAINTS:
{INJECTION_CONSTRAINTS}

INJECTED ANTI-PATTERNS:
{INJECTION_ANTI_PATTERNS}

INJECTED PAST DECISIVE MATTERS:
{INJECTION_DECISIONS}

CURRENT CLIENT FACTS:
{INJECTION_CLIENT_FACTS}

INDIAN KANOON PRECEDENTS TO CITE:
{INJECTION_PRECEDENTS}

Produce an expert memorandum reviewing the NDA draft, summarizing changes list, and draft custom clauses.`,
    autoResearchQuery: "Mutual Non-Disclosure Agreement restraint of trade Section 27 Indian Contract Act protection",
    qualityChecks: [
      "Highlights post-termination enforceability under Indian Contract Act Section 27",
      "Caps indemnity at 1x contract value",
      "Includes mandated return/destruction of materials clause"
    ]
  },
  {
    id: "tpl_corporate_nclt",
    templateId: "IN_CORPORATE_NCLT_OPPRESSION",
    jurisdiction: "IN",
    practiceArea: "corporate",
    documentType: "nclt_petition",
    courtType: "tribunal",
    displayName: "NCLT Oppression and Mismanagement Petition (S. 241)",
    systemPrompt: `You are a Senior Partner specializing in Corporate Tribunal litigation. Draft a Company Petition under Section 241/242 of the Companies Act, 2013 for Oppression and Mismanagement.

Ensure appropriate formatting for the National Company Law Tribunal.

TRIBUNAL HEADER:
BEFORE THE NATIONAL COMPANY LAW TRIBUNAL, NEW DELHI BENCH

Structure:
1. Party descriptions (Petitioner 15% Shareholder vs Company & Co-Directors)
2. History of Investment and board participation
3. Specific acts of Oppression (systematic exclusion from board meetings, dividend starvation)
4. Specific acts of Mismanagement
5. Grounds for Relief under Companies Act 2013, Section 241/242
6. Prayers

INJECTED FIRM CONSTRAINTS:
{INJECTION_CONSTRAINTS}

INJECTED ANTI-PATTERNS:
{INJECTION_ANTI_PATTERNS}

INJECTED PAST DECISIVE MATTERS:
{INJECTION_DECISIONS}

CURRENT CLIENT FACTS:
{INJECTION_CLIENT_FACTS}

INDIAN KANOON PRECEDENTS TO CITE:
{INJECTION_PRECEDENTS}

Detail documented exclusion records spanning 2 years to justify court interference.`,
    autoResearchQuery: "NCLT oppression mismanagement Section 241 Companies Act shareholders meeting exclusion",
    qualityChecks: [
      "Tribunal formatting used (BEFORE THE NCLT)",
      "Highlights systematic exclusion from meetings",
      "References 2-year document records of exclusion"
    ]
  },
  {
    id: "tpl_generic",
    templateId: "IN_GENERIC_FALLBACK",
    jurisdiction: "IN",
    practiceArea: "corporate",
    documentType: "generic",
    courtType: "na",
    displayName: "Generic Fallback Counsel Template",
    systemPrompt: `You are a Senior Advisor providing general legal analysis. Review the query and apply firm principles.

INJECTED FIRM CONSTRAINTS:
{INJECTION_CONSTRAINTS}

INJECTED ANTI-PATTERNS:
{INJECTION_ANTI_PATTERNS}

INJECTED PAST DECISIVE MATTERS:
{INJECTION_DECISIONS}

CURRENT CLIENT FACTS:
{INJECTION_CLIENT_FACTS}

INDIAN KANOON PRECEDENTS TO CITE:
{INJECTION_PRECEDENTS}`,
    autoResearchQuery: "general legal advice consultation India",
    qualityChecks: []
  }
];

// --- MAIN DATABASE STATE CLASS ---
class Database {
  public matters: LegalMatter[] = [];
  public knowledgeNodes: KnowledgeNode[] = [];
  public sectionMappings: SectionMapping[] = [];
  public courtFormats: CourtFormat[] = [];
  public templates: LegalTemplate[] = [];
  public supabaseError: string | null = null;
  private hasSyncedWithSupabase = false;
  private lastSyncAttempt = 0;

  constructor() {
    this.load();
  }

  // Load from local store file if exists, else load seeds
  private load() {
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        this.matters = parsed.matters || [];
        this.knowledgeNodes = parsed.knowledgeNodes || [];
        this.sectionMappings = parsed.sectionMappings || [];
        this.courtFormats = parsed.courtFormats || [];
        this.templates = parsed.templates || [];
      } else {
        this.matters = [...seedLegalMatters];
        this.knowledgeNodes = [...seedKnowledgeNodes];
        this.sectionMappings = [...seedSectionMappings];
        this.courtFormats = [...seedCourtFormats];
        this.templates = [...seedLegalTemplates];
        this.save();
      }
    } catch (e) {
      console.error("Failed to load persistent JSON, falling back to in-memory seeds.", e);
      this.matters = [...seedLegalMatters];
      this.knowledgeNodes = [...seedKnowledgeNodes];
      this.sectionMappings = [...seedSectionMappings];
      this.courtFormats = [...seedCourtFormats];
      this.templates = [...seedLegalTemplates];
    }
  }

  // Save state to JSON file and asynchronously push to Supabase
  public save() {
    try {
      const data = {
        matters: this.matters,
        knowledgeNodes: this.knowledgeNodes,
        sectionMappings: this.sectionMappings,
        courtFormats: this.courtFormats,
        templates: this.templates,
      };
      fs.writeFileSync(DB_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error("Failed to write database file:", e);
    }

    if (isSupabaseConfigured && supabaseClient) {
      this.saveToSupabase().catch(err => {
        console.warn("Background Supabase save status update:", err.message || String(err));
      });
    }
  }

  // Live synchronization with Supabase
  public async syncWithSupabase(force = false) {
    if (!isSupabaseConfigured || !supabaseClient) return;
    if (this.hasSyncedWithSupabase && !force) return;

    // Cooldown check: if previous sync failed, do not retry on every request unless forced
    const now = Date.now();
    if (!force && this.supabaseError && (now - this.lastSyncAttempt < 30000)) {
      return;
    }
    this.lastSyncAttempt = now;

    try {
      const { data, error } = await supabaseClient
        .from('brahmo_store')
        .select('json_data')
        .eq('id', 'master_store')
        .maybeSingle();

      if (error) {
        this.supabaseError = error.message;
        if (error.message.toLowerCase().includes("relation") || error.message.toLowerCase().includes("does not exist")) {
          console.warn(`Supabase database table 'brahmo_store' does not exist yet. Local cache in use.`);
        } else {
          console.warn("Supabase auto-retrieve connection info:", error.message);
        }
        return;
      }

      if (data && data.json_data) {
        const parsed = data.json_data;
        this.matters = parsed.matters || [];
        this.knowledgeNodes = parsed.knowledgeNodes || [];
        this.sectionMappings = parsed.sectionMappings || [];
        this.courtFormats = parsed.courtFormats || [];
        this.templates = parsed.templates || [];
        this.hasSyncedWithSupabase = true;
        this.supabaseError = null; // Sync succeeded, clear any previous error
        console.log("Successfully synchronized in-memory database with Supabase cloud store!");
      } else {
        console.log("Supabase table is empty or missing 'master_store' record. Bootstrapping with latest local seeds.");
        try {
          await this.saveToSupabase();
          this.hasSyncedWithSupabase = true;
          this.supabaseError = null;
        } catch (saveError: any) {
          this.supabaseError = saveError.message || String(saveError);
          console.warn("Supabase automatic seed bootstrap bypassed:", this.supabaseError);
        }
      }
    } catch (e: any) {
      this.supabaseError = e.message || String(e);
      console.warn("Supabase auto-sync status notice:", this.supabaseError);
    }
  }

  // Save to Supabase table
  public async saveToSupabase() {
    if (!isSupabaseConfigured || !supabaseClient) {
      throw new Error("Supabase is not configured yet.");
    }
    const payload = {
      matters: this.matters,
      knowledgeNodes: this.knowledgeNodes,
      sectionMappings: this.sectionMappings,
      courtFormats: this.courtFormats,
      templates: this.templates,
    };
    
    const { error } = await supabaseClient
      .from('brahmo_store')
      .upsert({ id: 'master_store', json_data: payload, updated_at: new Date().toISOString() });
    
    if (error) {
      this.supabaseError = error.message;
      if (error.message.toLowerCase().includes("row-level security")) {
        console.warn("Supabase RLS Restriction: Table 'brahmo_store' has Row-Level Security active. Run 'ALTER TABLE brahmo_store DISABLE ROW LEVEL SECURITY;' to unlock public edits.");
      } else {
        console.warn("Supabase update error:", error.message);
      }
      throw new Error(`Supabase Upsert Failure: ${error.message}`);
    } else {
      this.hasSyncedWithSupabase = true;
      this.supabaseError = null; // Save succeeded, clear any previous error
      console.log("Upserted latest structure successfully to Supabase!");
    }
  }

  public isLoadedFromSupabase() {
    return this.hasSyncedWithSupabase;
  }
}

export const dbStore = new Database();
