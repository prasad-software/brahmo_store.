import { GoogleGenAI, Type } from "@google/genai";
import { dbStore } from "../db";
import { LegalTemplate } from "../types";

export interface ClassificationResult {
  practiceArea: 'criminal' | 'corporate' | 'family' | 'property' | 'overlap';
  documentType: string;
  courtType: 'high_court' | 'sessions_court' | 'tribunal' | 'na';
  templateId: string;
}

// Keyword-based classification helper (as fallback and validator)
export function keywordClassify(queryStr: string): ClassificationResult {
  const query = queryStr.toLowerCase();
  
  let practiceArea: 'criminal' | 'corporate' | 'family' | 'property' | 'overlap' = 'corporate';
  let documentType = 'generic';
  let courtType: 'high_court' | 'sessions_court' | 'tribunal' | 'na' = 'na';
  let templateId = 'IN_GENERIC_FALLBACK';

  // Overlap check
  if (
    (query.includes("bail") || query.includes("criminal") || query.includes("bns") || query.includes("fir")) &&
    (query.includes("nclt") || query.includes("shareholder") || query.includes("nda") || query.includes("companies act"))
  ) {
    practiceArea = 'overlap';
    documentType = 'anticipatory_bail'; // Overlap defaults to bail header + corporate body
    courtType = 'high_court';
    // For overlap we might generate both but let's select the HC bail as entrypoint
    templateId = 'IN_CRIMINAL_BAIL_ANTICIPATORY_HC';
    return { practiceArea, documentType, courtType, templateId };
  }

  // Family law
  if (query.includes("family") || query.includes("divorce") || query.includes("maintenance") || query.includes("wife") || query.includes("husband")) {
    practiceArea = 'family';
    documentType = 'divorce_petition';
    courtType = 'na';
    templateId = 'IN_GENERIC_FALLBACK';
    return { practiceArea, documentType, courtType, templateId };
  }

  // Property law
  if (query.includes("property") || query.includes("rera") || query.includes("tenant") || query.includes("possession") || query.includes("injunction")) {
    practiceArea = 'property';
    documentType = 'property_dispute';
    courtType = 'na';
    templateId = 'IN_GENERIC_FALLBACK';
    return { practiceArea, documentType, courtType, templateId };
  }

  // Criminal
  if (query.includes("bail") || query.includes("quashing") || query.includes("fir") || query.includes("cheating") || query.includes("theft") || query.includes("bns") || query.includes("318") || query.includes("303") || query.includes("351")) {
    practiceArea = 'criminal';
    
    if (query.includes("quash") || query.includes("quashing") || query.includes("528") || query.includes("482 crpc")) {
      documentType = 'fir_quashing';
      courtType = 'high_court';
      templateId = 'IN_CRIMINAL_FIR_QUASHING_HC';
    } else if (query.includes("sessions") || query.includes("regular bail") || query.includes("303") || query.includes("theft") || query.includes("patiala")) {
      documentType = 'sessions_bail';
      courtType = 'sessions_court';
      templateId = 'IN_CRIMINAL_BAIL_SESSIONS';
    } else {
      documentType = 'anticipatory_bail';
      courtType = 'high_court';
      templateId = 'IN_CRIMINAL_BAIL_ANTICIPATORY_HC';
    }
  } 
  // Corporate
  else if (query.includes("nda") || query.includes("agreement") || query.includes("contract") || query.includes("nclt") || query.includes("shareholder") || query.includes("oppression") || query.includes("companies act")) {
    practiceArea = 'corporate';
    
    if (query.includes("nclt") || query.includes("oppression") || query.includes("shareholder") || query.includes("mismanagement") || query.includes("241")) {
      documentType = 'nclt_petition';
      courtType = 'tribunal';
      templateId = 'IN_CORPORATE_NCLT_OPPRESSION';
    } else {
      documentType = 'nda_review';
      courtType = 'na';
      templateId = 'IN_CORPORATE_NDA_REVIEW';
    }
  }

  return { practiceArea, documentType, courtType, templateId };
}

export async function classifyQuery(query: string, geminiClient?: GoogleGenAI): Promise<ClassificationResult> {
  const fallback = keywordClassify(query);
  
  if (!geminiClient) {
    return fallback;
  }

  try {
    const response = await geminiClient.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `You are an AI directory and template routing engine. Analyze the following lawyer query and return a valid JSON object matching the routing rules.

Query: "${query}"

Available templates:
1. IN_CRIMINAL_BAIL_ANTICIPATORY_HC (For High Court / Delhi High court anticipatory bail, Section 482 BNSS, cheating, BNS 318, etc.)
2. IN_CRIMINAL_FIR_QUASHING_HC (For FIR Quashing, Delhi High court, Section 528 BNSS, criminal intimidation BNS 351, 61, etc.)
3. IN_CRIMINAL_BAIL_SESSIONS (For Sessions Court bail, Patiala House, Regular bail, criminal theft BNS 303, etc.)
4. IN_CORPORATE_NDA_REVIEW (For mutual non-disclosure agreements, contract review, start-ups, confidentiality)
5. IN_CORPORATE_NCLT_OPPRESSION (For NCLT, Companies Act Section 241, oppression, mismanagement, shareholder dispute)
6. IN_GENERIC_FALLBACK (For any other queries like Property, Family law, divorces, etc.)

Your response must be JSON only. Return exactly these fields:
{
  "practiceArea": "criminal" | "corporate" | "family" | "property" | "overlap",
  "documentType": "anticipatory_bail" | "fir_quashing" | "nda_review" | "nclt_petition" | "sessions_bail" | "generic",
  "courtType": "high_court" | "sessions_court" | "tribunal" | "na",
  "templateId": string (one of the template IDs above)
}
`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            practiceArea: { type: Type.STRING },
            documentType: { type: Type.STRING },
            courtType: { type: Type.STRING },
            templateId: { type: Type.STRING }
          },
          required: ["practiceArea", "documentType", "courtType", "templateId"]
        }
      }
    });

    const text = response.text?.trim() || "";
    const res = JSON.parse(text);
    
    // Verify it's a valid template, else use fallback
    const matched = dbStore.templates.find(t => t.templateId === res.templateId);
    if (matched) {
      return {
        practiceArea: res.practiceArea as any,
        documentType: res.documentType,
        courtType: res.courtType as any,
        templateId: res.templateId
      };
    }
    return fallback;
  } catch (e) {
    console.warn("AI Classification failed, using keyword fallback", e);
    return fallback;
  }
}
