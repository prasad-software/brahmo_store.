export interface LegalMatter {
  id: string;
  name: string;
  clientName: string;
  practiceArea: 'criminal' | 'corporate' | 'family' | 'property' | 'overlap';
  courtName: string;
  caseDetails: string;
  chargeOrTopic: string;
  firNumber?: string;
  policeStation?: string;
  status: string;
}

export interface LegalTemplate {
  id: string;
  templateId: string;
  jurisdiction: string;
  practiceArea: 'criminal' | 'corporate' | 'family' | 'property' | 'overlap';
  documentType: 'anticipatory_bail' | 'fir_quashing' | 'nda_review' | 'nclt_petition' | 'sessions_bail' | 'property_dispute' | 'divorce_petition' | 'generic';
  courtType: 'high_court' | 'sessions_court' | 'tribunal' | 'na';
  displayName: string;
  systemPrompt: string;
  autoResearchQuery: string;
  qualityChecks: string[]; // checklist
}

export type NodeType = 'CONSTRAINT' | 'ANTI_PATTERN' | 'DECISION' | 'CLIENT_FACT';

export interface KnowledgeNode {
  id: string;
  nodeType: NodeType;
  title: string;
  content: string;
  practiceArea: string;
  tags: string[];
  clientId?: string | null;
  matterId?: string | null;
}

export interface SectionMapping {
  oldSection: string;
  newSection: string;
  oldAct: string;
  newAct: string;
}

export interface CourtFormat {
  courtCode: string;
  courtName: string;
  headerTemplate: string;
  partyFormat: string;
  closingFormat: string;
}

export interface IKCase {
  docid: number;
  title: string;
  citation: string;
  court: string;
  date: string;
  headline: string;
  numcites?: number;
}

export interface GenerationResult {
  level1Text: string;
  level1Score: number;
  level1Issues: string[];
  
  level2Text: string;
  level2Score: number;
  level2Issues: string[];
  
  level3Text: string;
  level3Score: number;
  level3Issues: string[];
  
  injectedNodeIds: string[];
  resolvedTemplateId: string;
  ikSearchQuery: string;
  ikCases: IKCase[];
  tokenUsage: number;
  normalizedSectionsCount: number;
  replacedSections: Array<{ old: string; new: string }>;
}
