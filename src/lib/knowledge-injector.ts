import { dbStore } from "../db";
import { KnowledgeNode, NodeType } from "../types";

export interface InjectorOutput {
  insertedNodes: KnowledgeNode[];
  formattedConstraints: string;
  formattedAntiPatterns: string;
  formattedDecisions: string;
  formattedClientFacts: string;
  tokenUsage: number;
  enrichedTemplatePrompt: string;
}

// Simple approximation for tokens (4 characters per token as standard LLM metric)
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

// Relevance ranking algorithm for nodes
export function calculateRelevance(node: KnowledgeNode, query: string, matterId?: string): number {
  const qLower = query.toLowerCase();
  let score = 0;

  // Exact client or matter matching is extremely high relevance
  if (matterId && node.matterId === matterId) {
    score += 500;
  }

  // Tag overlap
  for (const tag of node.tags) {
    if (qLower.includes(tag.toLowerCase())) {
      score += 40;
    }
  }

  // Phrase overlaps in title
  const titleWords = node.title.toLowerCase().split(/\s+/);
  for (const word of titleWords) {
    if (word.length > 3 && qLower.includes(word)) {
      score += 5;
    }
  }

  // Phrase overlaps in content
  const contentWords = node.content.toLowerCase().split(/\s+/);
  for (const word of contentWords) {
    if (word.length > 3 && qLower.includes(word)) {
      score += 1;
    }
  }

  return score;
}

export function injectKnowledge(
  templatePrompt: string,
  query: string,
  practiceArea: string,
  matterId?: string
): InjectorOutput {
  // 1. Fetch nodes matching practice area
  // In case of overlap, fetch from both criminal and corporate
  let targetArea = practiceArea;
  const allNodes = dbStore.knowledgeNodes;
  
  let candidates = allNodes.filter(node => {
    if (targetArea === 'overlap') {
      return node.practiceArea === 'criminal' || node.practiceArea === 'corporate' || node.practiceArea === 'overlap';
    }
    if (targetArea === 'criminal') {
      return node.practiceArea === 'criminal' || node.tags.includes('bail') || node.tags.includes('quashing');
    }
    if (targetArea === 'corporate') {
      return node.practiceArea === 'corporate' || node.tags.includes('nda') || node.tags.includes('nclt');
    }
    return node.practiceArea === targetArea;
  });

  // Calculate scores and sort candidates
  const scoredNodes = candidates.map(node => ({
    node,
    score: calculateRelevance(node, query, matterId)
  }));

  // Filter out zero-score node facts unless they are specific to this client/matter
  const relevantScored = scoredNodes.filter(item => {
    if (item.node.matterId === matterId || item.node.clientId) return true;
    return item.score > 0;
  });

  // Sort by relevance descending
  relevantScored.sort((a, b) => b.score - a.score);

  // Group by category type
  const constraints: typeof relevantScored = [];
  const antiPatterns: typeof relevantScored = [];
  const decisions: typeof relevantScored = [];
  const clientFacts: typeof relevantScored = [];

  for (const item of relevantScored) {
    switch (item.node.nodeType) {
      case "CONSTRAINT":
        constraints.push(item);
        break;
      case "ANTI_PATTERN":
        antiPatterns.push(item);
        break;
      case "DECISION":
        decisions.push(item);
        break;
      case "CLIENT_FACT":
        clientFacts.push(item);
        break;
    }
  }

  // --- TOKEN BUDGET LIMITER (Max 3,000 tokens ~ 12,000 characters) ---
  const MAX_TOKEN_BUDGET = 3000;
  
  // Format nodes as a structured text block
  const formatBlock = (items: typeof relevantScored): string => {
    if (items.length === 0) return "No specific guidelines available.";
    return items.map(x => `[${x.node.id}] ${x.node.title}: "${x.node.content}"`).join("\n");
  };

  const getFullSize = () => {
    const cStr = formatBlock(constraints);
    const apStr = formatBlock(antiPatterns);
    const dStr = formatBlock(decisions);
    const cfStr = formatBlock(clientFacts);
    return estimateTokens(cStr + apStr + dStr + cfStr);
  };

  // Truncate starting from clientFacts (Priority 4), then decisions (Priority 3), then antiPatterns (Priority 2)
  while (getFullSize() > MAX_TOKEN_BUDGET && clientFacts.length > 0) {
    clientFacts.pop(); // discard lowest score client fact
  }
  while (getFullSize() > MAX_TOKEN_BUDGET && decisions.length > 0) {
    decisions.pop(); // discard lowest score decision
  }
  while (getFullSize() > MAX_TOKEN_BUDGET && antiPatterns.length > 0) {
    antiPatterns.pop(); // discard lowest score anti-pattern
  }
  // Constraints are Priority 1 and should rarely be touched unless absolutely necessary

  // Format final sets
  const formattedConstraints = formatBlock(constraints);
  const formattedAntiPatterns = formatBlock(antiPatterns);
  const formattedDecisions = formatBlock(decisions);
  const formattedClientFacts = formatBlock(clientFacts);

  const insertedNodes = [
    ...constraints.map(x => x.node),
    ...antiPatterns.map(x => x.node),
    ...decisions.map(x => x.node),
    ...clientFacts.map(x => x.node)
  ];

  // Perform surgical replacements of template placeholders
  let enrichedTemplatePrompt = templatePrompt;
  enrichedTemplatePrompt = enrichedTemplatePrompt.replace("{INJECTION_CONSTRAINTS}", formattedConstraints);
  enrichedTemplatePrompt = enrichedTemplatePrompt.replace("{INJECTION_ANTI_PATTERNS}", formattedAntiPatterns);
  enrichedTemplatePrompt = enrichedTemplatePrompt.replace("{INJECTION_DECISIONS}", formattedDecisions);
  enrichedTemplatePrompt = enrichedTemplatePrompt.replace("{INJECTION_CLIENT_FACTS}", formattedClientFacts);

  const tokenUsage = estimateTokens(formattedConstraints + formattedAntiPatterns + formattedDecisions + formattedClientFacts);

  return {
    insertedNodes,
    formattedConstraints,
    formattedAntiPatterns,
    formattedDecisions,
    formattedClientFacts,
    tokenUsage,
    enrichedTemplatePrompt
  };
}
