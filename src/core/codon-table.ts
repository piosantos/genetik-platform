export type AminoAcidClass =
  | 'nonpolar'
  | 'polar-uncharged'
  | 'acidic'
  | 'basic'
  | 'stop';

export interface CodonMeta {
  code1: string;       // e.g. 'E', 'V', '_'
  code3: string;       // e.g. 'Glu', 'Val', 'Stop'
  fullName: string;    // e.g. 'Glutamic acid', 'Valine', 'Stop codon'
  chemicalClass: AminoAcidClass;
}

const ALA: CodonMeta = { code1: 'A', code3: 'Ala', fullName: 'Alanine', chemicalClass: 'nonpolar' };
const VAL: CodonMeta = { code1: 'V', code3: 'Val', fullName: 'Valine', chemicalClass: 'nonpolar' };
const LEU: CodonMeta = { code1: 'L', code3: 'Leu', fullName: 'Leucine', chemicalClass: 'nonpolar' };
const ILE: CodonMeta = { code1: 'I', code3: 'Ile', fullName: 'Isoleucine', chemicalClass: 'nonpolar' };
const MET: CodonMeta = { code1: 'M', code3: 'Met', fullName: 'Methionine', chemicalClass: 'nonpolar' };
const PHE: CodonMeta = { code1: 'F', code3: 'Phe', fullName: 'Phenylalanine', chemicalClass: 'nonpolar' };
const TRP: CodonMeta = { code1: 'W', code3: 'Trp', fullName: 'Tryptophan', chemicalClass: 'nonpolar' };
const PRO: CodonMeta = { code1: 'P', code3: 'Pro', fullName: 'Proline', chemicalClass: 'nonpolar' };
const GLY: CodonMeta = { code1: 'G', code3: 'Gly', fullName: 'Glycine', chemicalClass: 'nonpolar' };

const SER: CodonMeta = { code1: 'S', code3: 'Ser', fullName: 'Serine', chemicalClass: 'polar-uncharged' };
const THR: CodonMeta = { code1: 'T', code3: 'Thr', fullName: 'Threonine', chemicalClass: 'polar-uncharged' };
const CYS: CodonMeta = { code1: 'C', code3: 'Cys', fullName: 'Cysteine', chemicalClass: 'polar-uncharged' };
const TYR: CodonMeta = { code1: 'Y', code3: 'Tyr', fullName: 'Tyrosine', chemicalClass: 'polar-uncharged' };
const ASN: CodonMeta = { code1: 'N', code3: 'Asn', fullName: 'Asparagine', chemicalClass: 'polar-uncharged' };
const GLN: CodonMeta = { code1: 'Q', code3: 'Gln', fullName: 'Glutamine', chemicalClass: 'polar-uncharged' };

const ASP: CodonMeta = { code1: 'D', code3: 'Asp', fullName: 'Aspartic acid', chemicalClass: 'acidic' };
const GLU: CodonMeta = { code1: 'E', code3: 'Glu', fullName: 'Glutamic acid', chemicalClass: 'acidic' };

const LYS: CodonMeta = { code1: 'K', code3: 'Lys', fullName: 'Lysine', chemicalClass: 'basic' };
const ARG: CodonMeta = { code1: 'R', code3: 'Arg', fullName: 'Arginine', chemicalClass: 'basic' };
const HIS: CodonMeta = { code1: 'H', code3: 'His', fullName: 'Histidine', chemicalClass: 'basic' };

const STOP: CodonMeta = { code1: '_', code3: 'Stop', fullName: 'Stop codon', chemicalClass: 'stop' };

export const CODON_TABLE: Readonly<Record<string, CodonMeta>> = Object.freeze({
  // Txx
  TTT: PHE, TTC: PHE, TTA: LEU, TTG: LEU,
  TCT: SER, TCC: SER, TCA: SER, TCG: SER,
  TAT: TYR, TAC: TYR, TAA: STOP, TAG: STOP,
  TGT: CYS, TGC: CYS, TGA: STOP, TGG: TRP,
  // Cxx
  CTT: LEU, CTC: LEU, CTA: LEU, CTG: LEU,
  CCT: PRO, CCC: PRO, CCA: PRO, CCG: PRO,
  CAT: HIS, CAC: HIS, CAA: GLN, CAG: GLN,
  CGT: ARG, CGC: ARG, CGA: ARG, CGG: ARG,
  // Axx
  ATT: ILE, ATC: ILE, ATA: ILE, ATG: MET,
  ACT: THR, ACC: THR, ACA: THR, ACG: THR,
  AAT: ASN, AAC: ASN, AAA: LYS, AAG: LYS,
  AGT: SER, AGC: SER, AGA: ARG, AGG: ARG,
  // Gxx
  GTT: VAL, GTC: VAL, GTA: VAL, GTG: VAL,
  GCT: ALA, GCC: ALA, GCA: ALA, GCG: ALA,
  GAT: ASP, GAC: ASP, GAA: GLU, GAG: GLU,
  GGT: GLY, GGC: GLY, GGA: GLY, GGG: GLY,
});

export function dnaToMrna(dna: string): string {
  return dna.toUpperCase().replace(/T/g, 'U');
}
