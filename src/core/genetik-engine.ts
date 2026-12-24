export type AminoAcid = { codon: string; code: string; name: string; index: number; };
export type MutationEvent = { index: number; type: 'Silent' | 'Missense' | 'Nonsense'; wtAA: string; mutAA: string; };

const CODON_MAP: Record<string, string> = {
    'ATA': 'I', 'ATC': 'I', 'ATT': 'I', 'ATG': 'M', 'ACA': 'T', 'ACC': 'T', 'ACG': 'T', 'ACT': 'T',
    'AAC': 'N', 'AAT': 'N', 'AAA': 'K', 'AAG': 'K', 'AGC': 'S', 'AGT': 'S', 'AGA': 'R', 'AGG': 'R',
    'CTA': 'L', 'CTC': 'L', 'CTG': 'L', 'CTT': 'L', 'CCA': 'P', 'CCC': 'P', 'CCG': 'P', 'CCT': 'P',
    'CAC': 'H', 'CAT': 'H', 'CAA': 'Q', 'CAG': 'Q', 'CGA': 'R', 'CGC': 'R', 'CGG': 'R', 'CGT': 'R',
    'GTA': 'V', 'GTC': 'V', 'GTG': 'V', 'GTT': 'V', 'GCA': 'A', 'GCC': 'A', 'GCG': 'A', 'GCT': 'A',
    'GAC': 'D', 'GAT': 'D', 'GAA': 'E', 'GAG': 'E', 'GGA': 'G', 'GGC': 'G', 'GGG': 'G', 'GGT': 'G',
    'TCA': 'S', 'TCC': 'S', 'TCG': 'S', 'TCT': 'S', 'TTC': 'F', 'TTT': 'F', 'TTA': 'L', 'TTG': 'L',
    'TAC': 'Y', 'TAT': 'Y', 'TAA': '_', 'TAG': '_', 'TGC': 'C', 'TGT': 'C', 'TGA': '_', 'TGG': 'W',
};

export function normalize(dna: string) { return dna.toUpperCase().replace(/[^ATCG]/g, ''); }

export function translate(dna: string): AminoAcid[] {
    const clean = normalize(dna);
    const chain: AminoAcid[] = [];
    for (let i = 0; i < clean.length; i += 3) {
        if (i + 3 > clean.length) break;
        const codon = clean.substring(i, i + 3);
        const code = CODON_MAP[codon] || '?';
        chain.push({ codon, code, name: code, index: i / 3 });
    }
    return chain;
}

export function analyze(wt: string, mut: string) {
    const wtClean = normalize(wt);
    const mutClean = normalize(mut);
    const wtChain = translate(wtClean);
    const mutChain = translate(mutClean);

    const lenDiff = Math.abs(wtClean.length - mutClean.length);
    const isFrameshift = lenDiff > 0 && lenDiff % 3 !== 0;

    const events: MutationEvent[] = [];
    const maxLen = Math.max(wtChain.length, mutChain.length);

    for (let i = 0; i < maxLen; i++) {
        const w = wtChain[i] || { code: 'GAP', codon: '---', name: 'GAP', index: i };
        const m = mutChain[i] || { code: 'GAP', codon: '---', name: 'GAP', index: i };

        if (w.codon === m.codon) continue;

        let type: MutationEvent['type'] = 'Missense';
        if (w.code === m.code) type = 'Silent';
        else if (m.code === '_') type = 'Nonsense';

        events.push({ index: i, type, wtAA: w.code, mutAA: m.code });
    }
    return { isFrameshift, events, wtChain, mutChain };
}
