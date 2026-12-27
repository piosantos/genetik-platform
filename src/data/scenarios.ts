import { ScenarioGoal } from '@/core/goal-evaluator';

export interface BiologicalReference {
  geneSymbol: string;
  organism: 'Homo sapiens';
  transcriptAccession: string;
  proteinAccession: string;
  assembly: string;
  genomicAccession: string;
  sequenceType: 'CDS';
  strandConvention: '5-to-3-coding-strand';
  cdsStart: number;
  cdsEnd: number;
  alignmentConvention: string;
  sourceUrl: string;
}

export interface Scenario {
  schemaVersion: 1;
  id: string;
  title: string;
  geneSymbol: string;
  wildTypeDna: string;
  description: string;
  clinicalBoundaryNote: string;
  numberingNote?: string;
  reference: BiologicalReference;
  goal: ScenarioGoal;
}

export const SCENARIO_ID_PATTERN = /^[a-z0-9-]{1,64}$/;

const HBB_CODING_FRAGMENT =
  'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGG';

const HBB_MANE_SELECT_REFERENCE: BiologicalReference = {
  geneSymbol: 'HBB',
  organism: 'Homo sapiens',
  transcriptAccession: 'NM_000518.5',
  proteinAccession: 'NP_000509.1',
  assembly: 'GRCh38',
  genomicAccession: 'NC_000011.10',
  sequenceType: 'CDS',
  strandConvention: '5-to-3-coding-strand',
  cdsStart: 1,
  cdsEnd: 93,
  alignmentConvention:
    'Gotoh affine-gap global alignment with deterministic 3-prime repeat right-alignment',
  sourceUrl: 'https://www.ncbi.nlm.nih.gov/nuccore/NM_000518.5',
};

const CLINICAL_BOUNDARY_NOTE =
  'Educational simulator only. Not intended for clinical genetic counseling, medical diagnosis, or treatment decisions.';

export const SCENARIOS: readonly Scenario[] = [
  {
    schemaVersion: 1,
    id: 'sickle-cell-hbb',
    title: 'Case Study: Sickle Cell Anemia (HBB)',
    geneSymbol: 'HBB',
    wildTypeDna: HBB_CODING_FRAGMENT,
    description:
      'Investigate the human beta-globin (HBB) gene. Introduce the single point mutation at codon 7 (GAG -> GTG, c.20A>T) to substitute Glutamic acid with Valine.',
    clinicalBoundaryNote: CLINICAL_BOUNDARY_NOTE,
    numberingNote:
      'Codon 7 in full-length HBB (p.Glu7Val, c.20A>T) corresponds to position 6 (Glu6Val) in the mature beta-globin chain after initiator Methionine cleavage.',
    reference: HBB_MANE_SELECT_REFERENCE,
    goal: {
      type: 'Missense',
      maxMutationCount: 1,
      targetRules: [
        {
          codonIndex1Based: 7,
          expectedWtCodon: 'GAG',
          expectedMutCodon: 'GTG',
          expectedMutAA: 'V',
        },
      ],
    },
  },
  {
    schemaVersion: 1,
    id: 'silent-wobble-hbb',
    title: 'Synonymous Mutation & Wobble Base (HBB)',
    geneSymbol: 'HBB',
    wildTypeDna: HBB_CODING_FRAGMENT,
    description:
      'Explore genetic code redundancy. Change a single wobble-position nucleotide (for example, codon 7 GAG -> GAA) so the translated amino acid sequence remains unchanged.',
    clinicalBoundaryNote: CLINICAL_BOUNDARY_NOTE,
    reference: HBB_MANE_SELECT_REFERENCE,
    goal: {
      type: 'Silent',
      maxMutationCount: 1,
    },
  },
  {
    schemaVersion: 1,
    id: 'nonsense-truncation-hbb',
    title: 'Premature Stop Codon (Beta-Thalassemia Model)',
    geneSymbol: 'HBB',
    wildTypeDna: HBB_CODING_FRAGMENT,
    description:
      'Convert an internal coding codon (for example, codon 7 GAG -> TAG) into a premature stop codon (TAA, TAG, or TGA) and observe immediate polypeptide truncation.',
    clinicalBoundaryNote: CLINICAL_BOUNDARY_NOTE,
    reference: HBB_MANE_SELECT_REFERENCE,
    goal: {
      type: 'Nonsense',
      maxMutationCount: 1,
    },
  },
  {
    schemaVersion: 1,
    id: 'frameshift-reading-frame-hbb',
    title: 'Reading Frame Disruption (HBB)',
    geneSymbol: 'HBB',
    wildTypeDna: HBB_CODING_FRAGMENT,
    description:
      'Insert or delete 1–2 nucleotides to shift the triplet reading frame and observe how downstream codons and stop positions are altered.',
    clinicalBoundaryNote: CLINICAL_BOUNDARY_NOTE,
    reference: HBB_MANE_SELECT_REFERENCE,
    goal: {
      type: 'Frameshift',
    },
  },
  {
    schemaVersion: 1,
    id: 'open-sandbox-hbb',
    title: 'Open Genetics Sandbox (HBB)',
    geneSymbol: 'HBB',
    wildTypeDna: HBB_CODING_FRAGMENT,
    description:
      'Freely experiment with substitutions, in-frame indels, stop codons, and frameshifts on the HBB coding fragment with real-time analysis and no pass/fail gate.',
    clinicalBoundaryNote: CLINICAL_BOUNDARY_NOTE,
    reference: HBB_MANE_SELECT_REFERENCE,
    goal: {
      type: 'Sandbox',
    },
  },
];

export function getScenarioById(id: string): Scenario | undefined {
  if (!SCENARIO_ID_PATTERN.test(id)) {
    return undefined;
  }
  return SCENARIOS.find((scenario) => scenario.id === id);
}
