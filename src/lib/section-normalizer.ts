import { dbStore } from "../db";

export interface NormalizerOutput {
  normalizedText: string;
  normalizedCount: number;
  replacedList: Array<{ old: string; new: string }>;
}

export function normalizeSections(text: string): NormalizerOutput {
  if (!text) {
    return { normalizedText: "", normalizedCount: 0, replacedList: [] };
  }

  let normalizedText = text;
  let normalizedCount = 0;
  const replacedList: Array<{ old: string; new: string }> = [];

  // Sort section mappings by length of oldSection descending to avoid partial replacements!
  const sortedMappings = [...dbStore.sectionMappings].sort(
    (a, b) => b.oldSection.length - a.oldSection.length
  );

  for (const mapping of sortedMappings) {
    // We want to handle variations:
    // "Section 420 IPC" -> "Section 318 BNS"
    // "Section 420 of IPC" -> "Section 318 of BNS"
    // "Section 420 of the IPC" -> "Section 318 of the BNS"
    // "420, IPC" -> "318, BNS"
    
    // Create multiple search targets to catch different legal styles
    const oldSecNum = mapping.oldSection.replace("Section ", "").replace(" IPC", "").replace(" CrPC", "").replace(" IEA", "");
    const newSecNum = mapping.newSection.replace("Section ", "").replace(" BNS", "").replace(" BNSS", "").replace(" BSA", "");
    
    const targets = [
      {
        oldStr: mapping.oldSection, // Standard "Section 420 IPC"
        newStr: mapping.newSection
      },
      {
        oldStr: `${oldSecNum} of the ${mapping.oldAct}`, // "420 of the IPC"
        newStr: `${newSecNum} of the ${mapping.newAct}`
      },
      {
        oldStr: `${oldSecNum} of ${mapping.oldAct}`, // "420 of IPC"
        newStr: `${newSecNum} of ${mapping.newAct}`
      },
      {
        oldStr: `${oldSecNum}, ${mapping.oldAct}`, // "420, IPC"
        newStr: `${newSecNum}, ${mapping.newAct}`
      },
      {
        oldStr: `${oldSecNum} ${mapping.oldAct}`, // "420 IPC"
        newStr: `${newSecNum} ${mapping.newAct}`
      }
    ];

    for (const target of targets) {
      // Precise case-insensitive global replace
      const regex = new RegExp(`\\b${target.oldStr.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'gi');
      if (regex.test(normalizedText)) {
        normalizedText = normalizedText.replace(regex, target.newStr);
        normalizedCount++;
        replacedList.push({ old: target.oldStr, new: target.newStr });
      }
    }
  }

  return {
    normalizedText,
    normalizedCount,
    replacedList
  };
}
