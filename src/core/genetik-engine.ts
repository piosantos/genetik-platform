import { alignNucleotides } from './alignment';
import { AminoAcidClass, CODON_TABLE, CodonMeta, dnaToMrna } from './codon-table';

export const MAX_DNA_LENGTH = 3000;

export type AminoAcid = {
  index: number;             // 0-based (legacy compatibility)
  codonIndex1Based: number;  // 1-based biological codon position
  codon: string;             // DNA coding-strand triplet (e.g., 'GAG')
  mrnaCodon: string;         // mRNA triplet (e.g., 'GAG' or 'GUG')
  code: string;              // 1-letter code ('E', 'V', '_')
  code3: string;             // 3-letter code ('Glu', 'Val', 'Stop')
  name: string;              // Full name ('Glutamic acid', 'Valine', 'Stop codon')
  chemicalClass: AminoAcidClass;
};

export interface TranslationResult {
  chain: AminoAcid[];
  totalCompleteCodons: number;
  truncatedCodonCount: number;
  trailingNucleotides: number;
  terminatedByStop: boolean;
}

export type MutationType =
  | 'Silent'
  | 'Missense'
  | 'Nonsense'
  | 'Nonstop'
  | 'InFrameDeletion'
  | 'InFrameInsertion'
  | 'Frameshift';

export type MutationEvent = {
  index: number;                      // 0-based wild-type codon index (legacy compatibility)
  codonIndex1Based: number;           // 1-based wild-type biological codon index
  mutCodonIndex1Based: number | null; // 1-based mutant chain codon index (null for InFrameDeletion)
  nucleotideIndex1Based: number;      // 1-based nucleotide position in wild-type coding strand
  type: MutationType;
  wtCodon: string;
  mutCodon: string;
  wtAA: string;                       // 1-letter code or 'GAP'
  mutAA: string;                      // 1-letter code or 'GAP'
  wtCode3?: string;
  mutCode3?: string;
  polarityShift?: string;             // e.g. 'acidic -> nonpolar' when chemicalClass changes
};

export interface SanitizeDnaOptions {
  convertUtoT?: boolean;
  maxLength?: number;
}

export interface SanitizeDnaResult {
  dna: string;
  wasTruncated: boolean;
  convertedUracilCount: number;
}

export interface AnalysisResult {
  isValidInput: boolean;
  isFrameshift: boolean;
  isApproximateAlignment: boolean;
  firstFrameshiftNucleotideIndex1Based: number | null;
  firstFrameshiftMutNucleotideIndex1Based: number | null;
  postStopMutationCount: number;
  events: MutationEvent[];
  wtChain: AminoAcid[];
  mutChain: AminoAcid[];
  wtTranslation: TranslationResult;
  mutTranslation: TranslationResult;
  truncatedCodonCount: number;
}

export function normalize(dna: string): string {
  return dna.toUpperCase().replace(/[^ATCG]/g, '');
}

export function sanitizeDnaInput(
  raw: string,
  options?: SanitizeDnaOptions
): SanitizeDnaResult {
  const convertUtoT = options?.convertUtoT ?? false;
  const maxLength = options?.maxLength ?? MAX_DNA_LENGTH;

  let upper = raw.toUpperCase();
  let convertedUracilCount = 0;

  if (convertUtoT) {
    const matches = upper.match(/U/g);
    convertedUracilCount = matches ? matches.length : 0;
    if (convertedUracilCount > 0) {
      upper = upper.replace(/U/g, 'T');
    }
  }

  const cleaned = upper.replace(/[^ATCG]/g, '');
  const wasTruncated = cleaned.length > maxLength;
  const dna = wasTruncated ? cleaned.slice(0, maxLength) : cleaned;

  return { dna, wasTruncated, convertedUracilCount };
}

function getCodonMeta(codon: string): CodonMeta {
  return (
    CODON_TABLE[codon] ?? {
      code1: '?',
      code3: 'Unk',
      fullName: 'Unknown',
      chemicalClass: 'nonpolar',
    }
  );
}

export function translateDetailed(dna: string): TranslationResult {
  const clean = normalize(dna);
  const totalCompleteCodons = Math.floor(clean.length / 3);
  const trailingNucleotides = clean.length % 3;
  const chain: AminoAcid[] = [];
  let terminatedByStop = false;
  let truncatedCodonCount = 0;

  for (let i = 0; i < totalCompleteCodons; i++) {
    const codon = clean.slice(i * 3, i * 3 + 3);
    const meta = getCodonMeta(codon);
    chain.push({
      index: i,
      codonIndex1Based: i + 1,
      codon,
      mrnaCodon: dnaToMrna(codon),
      code: meta.code1,
      code3: meta.code3,
      name: meta.fullName,
      chemicalClass: meta.chemicalClass,
    });

    if (meta.code1 === '_') {
      terminatedByStop = true;
      truncatedCodonCount = totalCompleteCodons - (i + 1);
      break;
    }
  }

  return {
    chain,
    totalCompleteCodons,
    truncatedCodonCount,
    trailingNucleotides,
    terminatedByStop,
  };
}

export function translate(dna: string): AminoAcid[] {
  return translateDetailed(dna).chain;
}

function compareAlignedCodon(
  wtCodon: string,
  mutCodon: string,
  wtCodonStart0Based: number,
  mutCodonIndex1Based: number
): { event: MutationEvent | null; mutTerminated: boolean } {
  const wtMeta = getCodonMeta(wtCodon);
  const mutMeta = getCodonMeta(mutCodon);
  const mutTerminated = mutMeta.code1 === '_';

  if (wtCodon === mutCodon) {
    return { event: null, mutTerminated };
  }

  const codonIndex0 = Math.floor(wtCodonStart0Based / 3);
  let diffOffset = 0;
  for (let b = 0; b < 3; b++) {
    if (wtCodon[b] !== mutCodon[b]) {
      diffOffset = b;
      break;
    }
  }
  const nucleotideIndex1Based = wtCodonStart0Based + diffOffset + 1;

  let type: MutationType;
  let polarityShift: string | undefined;

  if (wtMeta.code1 === mutMeta.code1) {
    type = 'Silent';
  } else if (wtMeta.code1 !== '_' && mutMeta.code1 === '_') {
    type = 'Nonsense';
  } else if (wtMeta.code1 === '_' && mutMeta.code1 !== '_') {
    type = 'Nonstop';
  } else {
    type = 'Missense';
    if (wtMeta.chemicalClass !== mutMeta.chemicalClass) {
      polarityShift = `${wtMeta.chemicalClass} -> ${mutMeta.chemicalClass}`;
    }
  }

  return {
    event: {
      index: codonIndex0,
      codonIndex1Based: codonIndex0 + 1,
      mutCodonIndex1Based,
      nucleotideIndex1Based,
      type,
      wtCodon,
      mutCodon,
      wtAA: wtMeta.code1,
      mutAA: mutMeta.code1,
      wtCode3: wtMeta.code3,
      mutCode3: mutMeta.code3,
      ...(polarityShift ? { polarityShift } : {}),
    },
    mutTerminated,
  };
}

function splitIntoCodons(seq: string): string[] {
  const codons: string[] = [];
  for (let i = 0; i + 3 <= seq.length; i += 3) {
    codons.push(seq.slice(i, i + 3));
  }
  return codons;
}

export function analyze(wt: string, mut: string): AnalysisResult {
  const wtClean = normalize(wt);
  const mutClean = normalize(mut);
  const wtTranslation = translateDetailed(wtClean);
  const mutTranslation = translateDetailed(mutClean);

  // Rule 1: Empty or sub-codon mutant input
  if (mutClean.length < 3) {
    return {
      isValidInput: false,
      isFrameshift: false,
      isApproximateAlignment: false,
      firstFrameshiftNucleotideIndex1Based: null,
      firstFrameshiftMutNucleotideIndex1Based: null,
      postStopMutationCount: 0,
      events: [],
      wtChain: wtTranslation.chain,
      mutChain: mutTranslation.chain,
      wtTranslation,
      mutTranslation,
      truncatedCodonCount: mutTranslation.truncatedCodonCount,
    };
  }

  // Fast path: identical sequences
  if (wtClean === mutClean) {
    return {
      isValidInput: true,
      isFrameshift: false,
      isApproximateAlignment: false,
      firstFrameshiftNucleotideIndex1Based: null,
      firstFrameshiftMutNucleotideIndex1Based: null,
      postStopMutationCount: 0,
      events: [],
      wtChain: wtTranslation.chain,
      mutChain: mutTranslation.chain,
      wtTranslation,
      mutTranslation,
      truncatedCodonCount: mutTranslation.truncatedCodonCount,
    };
  }

  const alignment = alignNucleotides(wtClean, mutClean);

  // Rule 2: Frameshift
  if (alignment.isFrameshift) {
    const fsNt1Based = alignment.firstFrameshiftNucleotideIndex1Based ?? 1;
    const fsMutNt1Based = alignment.firstFrameshiftMutNucleotideIndex1Based ?? fsNt1Based;
    const fsCodonIdx0 = Math.floor((fsNt1Based - 1) / 3);
    const fsMutCodonIdx0 = Math.floor((fsMutNt1Based - 1) / 3);
    const wtCodon = wtClean.slice(fsCodonIdx0 * 3, fsCodonIdx0 * 3 + 3);
    const mutCodon = mutClean.slice(fsMutCodonIdx0 * 3, fsMutCodonIdx0 * 3 + 3);
    const wtMeta = wtCodon.length === 3 ? getCodonMeta(wtCodon) : undefined;
    const mutMeta = mutCodon.length === 3 ? getCodonMeta(mutCodon) : undefined;

    const events: MutationEvent[] = [
      {
        index: fsCodonIdx0,
        codonIndex1Based: fsCodonIdx0 + 1,
        mutCodonIndex1Based: fsMutCodonIdx0 + 1,
        nucleotideIndex1Based: fsNt1Based,
        type: 'Frameshift',
        wtCodon: wtCodon.length === 3 ? wtCodon : '---',
        mutCodon: mutCodon.length === 3 ? mutCodon : '---',
        wtAA: wtMeta?.code1 ?? 'GAP',
        mutAA: mutMeta?.code1 ?? 'GAP',
        wtCode3: wtMeta?.code3 ?? 'GAP',
        mutCode3: mutMeta?.code3 ?? 'GAP',
      },
    ];

    // If the shifted reading frame hits a premature stop codon, report it
    if (mutTranslation.terminatedByStop && mutTranslation.chain.length > 0) {
      const stopAA = mutTranslation.chain[mutTranslation.chain.length - 1];
      const hasUpstreamShift = fsMutNt1Based !== fsNt1Based;
      const wtAtStop = hasUpstreamShift ? undefined : wtTranslation.chain[stopAA.index];
      if (stopAA.index >= fsMutCodonIdx0 && wtAtStop?.code !== '_') {
        events.push({
          index: stopAA.index,
          codonIndex1Based: stopAA.codonIndex1Based,
          mutCodonIndex1Based: stopAA.codonIndex1Based,
          nucleotideIndex1Based: stopAA.index * 3 + 1,
          type: 'Nonsense',
          wtCodon: wtAtStop?.codon ?? '---',
          mutCodon: stopAA.codon,
          wtAA: wtAtStop?.code ?? 'GAP',
          mutAA: stopAA.code,
          wtCode3: wtAtStop?.code3 ?? 'GAP',
          mutCode3: stopAA.code3,
        });
      }
    }

    return {
      isValidInput: true,
      isFrameshift: true,
      isApproximateAlignment: alignment.isApproximateAlignment,
      firstFrameshiftNucleotideIndex1Based: fsNt1Based,
      firstFrameshiftMutNucleotideIndex1Based: fsMutNt1Based,
      postStopMutationCount: 0,
      events,
      wtChain: wtTranslation.chain,
      mutChain: mutTranslation.chain,
      wtTranslation,
      mutTranslation,
      truncatedCodonCount: mutTranslation.truncatedCodonCount,
    };
  }

  // Rule 3 & 4: In-frame indels and/or substitutions along aligned codons
  const events: MutationEvent[] = [];
  let postStopMutationCount = 0;

  if (alignment.indels.length === 0) {
    // Pure substitution walk (no indels)
    const completeCodons = Math.min(
      Math.floor(wtClean.length / 3),
      Math.floor(mutClean.length / 3)
    );
    let mutTerminated = false;

    for (let i = 0; i < completeCodons; i++) {
      const wtStart = i * 3;
      const wtCodon = wtClean.slice(wtStart, wtStart + 3);
      const mutCodon = mutClean.slice(wtStart, wtStart + 3);

      if (!mutTerminated) {
        const { event, mutTerminated: stopped } = compareAlignedCodon(
          wtCodon,
          mutCodon,
          wtStart,
          i + 1
        );
        if (event) {
          events.push(event);
        }
        if (stopped) {
          mutTerminated = true;
        }
      } else if (wtCodon !== mutCodon) {
        postStopMutationCount++;
      }
    }

    if (
      mutTerminated &&
      wtClean.slice(completeCodons * 3) !== mutClean.slice(completeCodons * 3)
    ) {
      postStopMutationCount++;
    }
  } else {
    // Synchronized codon-block walk over alignedWt / alignedMut
    const { alignedWt, alignedMut } = alignment;
    let wtBuf = '';
    let mutBuf = '';
    let wtPos = 0;
    let mutPos = 0;
    let blockWtStart = 0;
    let blockMutStart = 0;
    let mutTerminated = false;

    for (let k = 0; k < alignedWt.length; k++) {
      const wc = alignedWt[k];
      const mc = alignedMut[k];
      if (wc !== '-') {
        wtBuf += wc;
        wtPos++;
      }
      if (mc !== '-') {
        mutBuf += mc;
        mutPos++;
      }

      if (
        wtBuf.length % 3 === 0 &&
        mutBuf.length % 3 === 0 &&
        (wtBuf.length > 0 || mutBuf.length > 0)
      ) {
        const wtCodons = splitIntoCodons(wtBuf);
        const mutCodons = splitIntoCodons(mutBuf);
        const blockMutCodonStart1Based = Math.floor(blockMutStart / 3) + 1;

        // Trim identical prefix codons
        let prefix = 0;
        while (
          prefix < wtCodons.length &&
          prefix < mutCodons.length &&
          wtCodons[prefix] === mutCodons[prefix]
        ) {
          if (!mutTerminated && getCodonMeta(mutCodons[prefix]).code1 === '_') {
            mutTerminated = true;
          }
          prefix++;
        }

        // Trim identical suffix codons
        let wtEnd = wtCodons.length;
        let mutEnd = mutCodons.length;
        while (
          wtEnd > prefix &&
          mutEnd > prefix &&
          wtCodons[wtEnd - 1] === mutCodons[mutEnd - 1]
        ) {
          wtEnd--;
          mutEnd--;
        }

        const wtRem = wtCodons.slice(prefix, wtEnd);
        const mutRem = mutCodons.slice(prefix, mutEnd);
        const remWtStart = blockWtStart + prefix * 3;
        const remMutCodonStart1Based = blockMutCodonStart1Based + prefix;

        // Compare paired codons in the remaining middle
        const pairedCount = Math.min(wtRem.length, mutRem.length);
        for (let p = 0; p < pairedCount; p++) {
          if (!mutTerminated) {
            const { event, mutTerminated: stopped } = compareAlignedCodon(
              wtRem[p],
              mutRem[p],
              remWtStart + p * 3,
              remMutCodonStart1Based + p
            );
            if (event) {
              events.push(event);
            }
            if (stopped) {
              mutTerminated = true;
            }
          } else if (wtRem[p] !== mutRem[p]) {
            postStopMutationCount++;
          }
        }

        // Extra wild-type codons -> InFrameDeletion
        for (let d = pairedCount; d < wtRem.length; d++) {
          if (!mutTerminated) {
            const wtCodon = wtRem[d];
            const wtMeta = getCodonMeta(wtCodon);
            const delWtStart = remWtStart + d * 3;
            const codonIdx0 = Math.floor(delWtStart / 3);
            events.push({
              index: codonIdx0,
              codonIndex1Based: codonIdx0 + 1,
              mutCodonIndex1Based: null,
              nucleotideIndex1Based: delWtStart + 1,
              type: 'InFrameDeletion',
              wtCodon,
              mutCodon: '---',
              wtAA: wtMeta.code1,
              mutAA: 'GAP',
              wtCode3: wtMeta.code3,
              mutCode3: 'GAP',
            });
          } else {
            postStopMutationCount++;
          }
        }

        // Extra mutant codons -> InFrameInsertion
        for (let ins = pairedCount; ins < mutRem.length; ins++) {
          if (!mutTerminated) {
            const mutCodon = mutRem[ins];
            const mutMeta = getCodonMeta(mutCodon);
            const insWtAnchor = remWtStart + pairedCount * 3;
            const codonIdx0 = Math.floor(insWtAnchor / 3);
            events.push({
              index: codonIdx0,
              codonIndex1Based: codonIdx0 + 1,
              mutCodonIndex1Based: remMutCodonStart1Based + ins,
              nucleotideIndex1Based: insWtAnchor + 1,
              type: 'InFrameInsertion',
              wtCodon: '---',
              mutCodon,
              wtAA: 'GAP',
              mutAA: mutMeta.code1,
              wtCode3: 'GAP',
              mutCode3: mutMeta.code3,
            });
            if (mutMeta.code1 === '_') {
              mutTerminated = true;
            }
          } else {
            postStopMutationCount++;
          }
        }

        // Check if any trimmed suffix codon terminates translation
        if (!mutTerminated) {
          for (let s = mutEnd; s < mutCodons.length; s++) {
            if (getCodonMeta(mutCodons[s]).code1 === '_') {
              mutTerminated = true;
              break;
            }
          }
        }

        wtBuf = '';
        mutBuf = '';
        blockWtStart = wtPos;
        blockMutStart = mutPos;
      }
    }

    if (mutTerminated && (wtBuf.length > 0 || mutBuf.length > 0) && wtBuf !== mutBuf) {
      postStopMutationCount++;
    }
  }

  return {
    isValidInput: true,
    isFrameshift: false,
    isApproximateAlignment: alignment.isApproximateAlignment,
    firstFrameshiftNucleotideIndex1Based: null,
    firstFrameshiftMutNucleotideIndex1Based: null,
    postStopMutationCount,
    events,
    wtChain: wtTranslation.chain,
    mutChain: mutTranslation.chain,
    wtTranslation,
    mutTranslation,
    truncatedCodonCount: mutTranslation.truncatedCodonCount,
  };
}
