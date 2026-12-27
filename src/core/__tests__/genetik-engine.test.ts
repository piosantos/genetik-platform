import { describe, expect, it } from 'vitest';
import { alignNucleotides } from '@/core/alignment';
import { CODON_TABLE, dnaToMrna } from '@/core/codon-table';
import {
  MAX_DNA_LENGTH,
  analyze,
  normalize,
  sanitizeDnaInput,
  translate,
  translateDetailed,
} from '@/core/genetik-engine';
import { ScenarioGoal, evaluateGoal } from '@/core/goal-evaluator';

const HBB_WT =
  'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGG';

const SICKLE_CELL_GOAL: ScenarioGoal = {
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
};

function replaceRange(seq: string, start: number, deleteCount: number, insert = ''): string {
  return seq.slice(0, start) + insert + seq.slice(start + deleteCount);
}

describe('Genetik Core Biology Engine', () => {
  it('ENG-01: rejects empty and sub-codon inputs without emitting events or spoofing victory', () => {
    for (const input of ['', 'AT', '123---']) {
      const result = analyze(HBB_WT, input);
      expect(result.isValidInput).toBe(false);
      expect(result.isFrameshift).toBe(false);
      expect(result.events).toEqual([]);

      const goalEval = evaluateGoal(HBB_WT, input, SICKLE_CELL_GOAL, result);
      expect(goalEval.status).toBe('INVALID_INPUT');
      expect(goalEval.matched).toBe(false);
    }
  });

  it('ENG-02: detects 3-bp in-frame deletions (codon 1 and internal codon 7) without false Missense events', () => {
    // Delete codon 1 (ATG at 0..2)
    const delCodon1 = replaceRange(HBB_WT, 0, 3);
    const res1 = analyze(HBB_WT, delCodon1);
    expect(res1.isValidInput).toBe(true);
    expect(res1.isFrameshift).toBe(false);
    expect(res1.events).toHaveLength(1);
    expect(res1.events[0].type).toBe('InFrameDeletion');
    expect(res1.events[0].codonIndex1Based).toBe(1);
    expect(res1.events[0].wtCodon).toBe('ATG');
    expect(res1.events.some((e) => e.type === 'Missense')).toBe(false);
    expect(evaluateGoal(HBB_WT, delCodon1, SICKLE_CELL_GOAL, res1).status).toBe('TRY_AGAIN');
    expect(evaluateGoal(HBB_WT, delCodon1, { type: 'InFrameIndel' }, res1).status).toBe('VICTORY');

    // Delete internal codon 7 (GAG at 18..20)
    const delCodon7 = replaceRange(HBB_WT, 18, 3);
    const res7 = analyze(HBB_WT, delCodon7);
    expect(res7.isValidInput).toBe(true);
    expect(res7.isFrameshift).toBe(false);
    expect(res7.events).toHaveLength(1);
    expect(res7.events[0].type).toBe('InFrameDeletion');
    expect(res7.events[0].wtCodon).toBe('GAG');
    expect(res7.events.some((e) => e.type === 'Missense')).toBe(false);
    expect(evaluateGoal(HBB_WT, delCodon7, SICKLE_CELL_GOAL, res7).status).toBe('TRY_AGAIN');
    expect(evaluateGoal(HBB_WT, delCodon7, { type: 'InFrameIndel' }, res7).status).toBe('VICTORY');
  });

  it('ENG-02b: detects 3-bp in-frame insertion (AAA before codon 7) without false Missense events', () => {
    const insBefore7 = replaceRange(HBB_WT, 18, 0, 'AAA');
    const res = analyze(HBB_WT, insBefore7);
    expect(res.isValidInput).toBe(true);
    expect(res.isFrameshift).toBe(false);
    expect(res.events).toHaveLength(1);
    expect(res.events[0].type).toBe('InFrameInsertion');
    expect(res.events[0].mutCodon).toBe('AAA');
    expect(res.events[0].mutAA).toBe('K');
    expect(res.events.some((e) => e.type === 'Missense')).toBe(false);
    expect(evaluateGoal(HBB_WT, insBefore7, { type: 'InFrameIndel' }, res).status).toBe('VICTORY');
  });

  it('ENG-03: catches compensating indels (-1 bp at index 3 and +1 bp at index 30, net lenDiff === 0) as Frameshift', () => {
    // Delete 1 bp at 0-based index 3, then insert 'A' at 0-based index 30
    const afterDel = replaceRange(HBB_WT, 3, 1);
    const compensating = replaceRange(afterDel, 30, 0, 'A');
    expect(compensating.length).toBe(HBB_WT.length);

    const res = analyze(HBB_WT, compensating);
    expect(res.isFrameshift).toBe(true);
    expect(res.firstFrameshiftNucleotideIndex1Based).toBe(4);
    expect(res.events.some((e) => e.type === 'Frameshift')).toBe(true);

    expect(evaluateGoal(HBB_WT, compensating, SICKLE_CELL_GOAL, res).status).toBe('FAIL_FRAMESHIFT');
    expect(evaluateGoal(HBB_WT, compensating, { type: 'Frameshift' }, res).status).toBe('VICTORY');
  });

  it('ENG-04: halts translation at premature stop codon (codon 7 GAG -> TAG) and reports 24 truncated codons', () => {
    const nonsenseMut = replaceRange(HBB_WT, 18, 3, 'TAG');
    const res = analyze(HBB_WT, nonsenseMut);

    expect(res.isFrameshift).toBe(false);
    expect(res.mutChain).toHaveLength(7);
    expect(res.mutChain[6].code).toBe('_');
    expect(res.mutChain[6].code3).toBe('Stop');
    expect(res.mutTranslation.terminatedByStop).toBe(true);
    expect(res.truncatedCodonCount).toBe(24);
    expect(res.events).toHaveLength(1);
    expect(res.events[0].type).toBe('Nonsense');
    expect(res.events[0].codonIndex1Based).toBe(7);
    expect(res.events[0].nucleotideIndex1Based).toBe(19);
    expect(evaluateGoal(HBB_WT, nonsenseMut, { type: 'Nonsense' }, res).status).toBe('VICTORY');
  });

  it('ENG-05: rejects off-target missense mutation (codon 2 GTG -> ATG) on target-locked Sickle Cell goal', () => {
    const offTarget = replaceRange(HBB_WT, 3, 3, 'ATG');
    const res = analyze(HBB_WT, offTarget);

    expect(res.isFrameshift).toBe(false);
    expect(res.events).toHaveLength(1);
    expect(res.events[0].type).toBe('Missense');
    expect(res.events[0].codonIndex1Based).toBe(2);

    const goalEval = evaluateGoal(HBB_WT, offTarget, SICKLE_CELL_GOAL, res);
    expect(goalEval.status).toBe('TRY_AGAIN');
    expect(goalEval.matched).toBe(false);
  });

  it('ENG-06: validates exact HBB Sickle Cell mutation c.20A>T (codon 7 GAG -> GTG)', () => {
    const sickleMut = replaceRange(HBB_WT, 18, 3, 'GTG');
    const res = analyze(HBB_WT, sickleMut);

    expect(res.isValidInput).toBe(true);
    expect(res.isFrameshift).toBe(false);
    expect(res.events).toHaveLength(1);

    const event = res.events[0];
    expect(event.type).toBe('Missense');
    expect(event.codonIndex1Based).toBe(7);
    expect(event.nucleotideIndex1Based).toBe(20);
    expect(event.wtCodon).toBe('GAG');
    expect(event.mutCodon).toBe('GTG');
    expect(event.wtAA).toBe('E');
    expect(event.mutAA).toBe('V');
    expect(event.polarityShift).toBe('acidic -> nonpolar');

    const goalEval = evaluateGoal(HBB_WT, sickleMut, SICKLE_CELL_GOAL, res);
    expect(goalEval.status).toBe('VICTORY');
    expect(goalEval.matched).toBe(true);
  });

  it('ENG-07: classifies silent mutation (codon 7 GAG -> GAA) and evaluates goals accurately', () => {
    const silentMut = replaceRange(HBB_WT, 18, 3, 'GAA');
    const res = analyze(HBB_WT, silentMut);

    expect(res.events).toHaveLength(1);
    expect(res.events[0].type).toBe('Silent');
    expect(res.events[0].wtAA).toBe('E');
    expect(res.events[0].mutAA).toBe('E');

    expect(evaluateGoal(HBB_WT, silentMut, { type: 'Silent' }, res).status).toBe('VICTORY');
    expect(evaluateGoal(HBB_WT, silentMut, SICKLE_CELL_GOAL, res).status).toBe('TRY_AGAIN');
  });

  it('ENG-08: detects Nonstop / readthrough mutation (ATGCCCTAA -> ATGCCCGAA)', () => {
    const res = analyze('ATGCCCTAA', 'ATGCCCGAA');
    expect(res.isFrameshift).toBe(false);
    expect(res.events).toHaveLength(1);
    expect(res.events[0].type).toBe('Nonstop');
    expect(res.events[0].codonIndex1Based).toBe(3);
    expect(res.events[0].wtAA).toBe('_');
    expect(res.events[0].mutAA).toBe('E');
  });

  it('ENG-09: verifies codon table completeness (64 codons, 20 AAs + Stop) and dnaToMrna', () => {
    const keys = Object.keys(CODON_TABLE);
    expect(keys).toHaveLength(64);

    const uniqueCodes = new Set(Object.values(CODON_TABLE).map((m) => m.code1));
    expect(uniqueCodes.size).toBe(21); // 20 standard amino acids + '_'
    expect(uniqueCodes.has('_')).toBe(true);

    expect(dnaToMrna('ATGGTGCAC')).toBe('AUGGUGCAC');
    expect(normalize('atgc-123')).toBe('ATGC');
    expect(translate('ATGGTGCAC').map((a) => a.code)).toEqual(['M', 'V', 'H']);
    expect(translateDetailed('ATGTAACCC').truncatedCodonCount).toBe(1);
  });

  it('ENG-10: sanitizeDnaInput caps sequences > 3000 bp, converts U->T when enabled, and analyzes 3000 bp in < 100 ms', () => {
    const longInput = 'AUG'.repeat(1200); // 3600 bases with uracil
    const sanitizedDefault = sanitizeDnaInput(longInput);
    expect(sanitizedDefault.convertedUracilCount).toBe(0);
    expect(sanitizedDefault.dna.length).toBe(2400); // U stripped
    expect(sanitizedDefault.wasTruncated).toBe(false);

    const sanitizedUtoT = sanitizeDnaInput(longInput, { convertUtoT: true });
    expect(sanitizedUtoT.convertedUracilCount).toBe(1200);
    expect(sanitizedUtoT.wasTruncated).toBe(true);
    expect(sanitizedUtoT.dna.length).toBe(MAX_DNA_LENGTH);

    // Performance check: 3000 bp sequence with a single point mutation
    const wt3000 = 'ATG' + 'GCT'.repeat(999); // 3000 bp, no stop codons
    const mut3000 = replaceRange(wt3000, 1500, 3, 'GTG'); // codon 501 GCT (A) -> GTG (V)

    const t0 = performance.now();
    const res = analyze(wt3000, mut3000);
    const elapsedMs = performance.now() - t0;

    expect(res.isFrameshift).toBe(false);
    expect(res.events).toHaveLength(1);
    expect(res.events[0].type).toBe('Missense');
    expect(res.events[0].codonIndex1Based).toBe(501);
    expect(elapsedMs).toBeLessThan(process.env.CI ? 500 : 100);
  });

  it('ENG-11: extreme length divergence (3000 bp vs 3 bp) finishes within budget without OOM and classifies cleanly', () => {
    const wt3000 = 'ATG' + 'GCT'.repeat(999);
    const t0 = performance.now();
    const res = analyze(wt3000, 'ATG');
    const elapsedMs = performance.now() - t0;

    expect(elapsedMs).toBeLessThan(process.env.CI ? 500 : 50);
    expect(res.isValidInput).toBe(true);
    expect(res.isFrameshift).toBe(false);
    expect(res.mutChain).toHaveLength(1);
    expect(res.events).toHaveLength(999);
    expect(res.events.every((e) => e.type === 'InFrameDeletion')).toBe(true);
  });

  it('ENG-12: tracks mutCodonIndex1Based accurately for 3-bp deletion, 6-bp insertion, and deletion + downstream missense', () => {
    // 3-bp deletion at codon 6 (CCT) -> mutCodonIndex1Based is null
    const del6 = replaceRange(HBB_WT, 15, 3);
    const resDel = analyze(HBB_WT, del6);
    expect(resDel.events).toHaveLength(1);
    expect(resDel.events[0].type).toBe('InFrameDeletion');
    expect(resDel.events[0].codonIndex1Based).toBe(6);
    expect(resDel.events[0].mutCodonIndex1Based).toBeNull();

    // 6-bp insertion (AAATTT) before codon 7 -> two sequential mutant indices (7 and 8)
    const ins6 = replaceRange(HBB_WT, 18, 0, 'AAATTT');
    const resIns = analyze(HBB_WT, ins6);
    expect(resIns.isFrameshift).toBe(false);
    expect(resIns.events).toHaveLength(2);
    expect(resIns.events[0].type).toBe('InFrameInsertion');
    expect(resIns.events[0].mutCodon).toBe('AAA');
    expect(resIns.events[0].mutCodonIndex1Based).toBe(7);
    expect(resIns.events[1].type).toBe('InFrameInsertion');
    expect(resIns.events[1].mutCodon).toBe('TTT');
    expect(resIns.events[1].mutCodonIndex1Based).toBe(8);
    expect(resIns.mutChain[6].codon).toBe('AAA');
    expect(resIns.mutChain[7].codon).toBe('TTT');

    // Upstream 3-bp deletion (codon 2 GTG at 3..5) + downstream missense (wt codon 7 GAG -> GTG)
    const del2ThenMissense7 = replaceRange(
      replaceRange(HBB_WT, 18, 3, 'GTG'),
      3,
      3
    );
    const resCombo = analyze(HBB_WT, del2ThenMissense7);
    expect(resCombo.isFrameshift).toBe(false);
    expect(resCombo.events).toHaveLength(2);

    const delEvent = resCombo.events.find((e) => e.type === 'InFrameDeletion');
    const missenseEvent = resCombo.events.find((e) => e.type === 'Missense');
    expect(delEvent).toBeDefined();
    expect(delEvent?.codonIndex1Based).toBe(2);
    expect(delEvent?.mutCodonIndex1Based).toBeNull();

    expect(missenseEvent).toBeDefined();
    expect(missenseEvent?.codonIndex1Based).toBe(7);
    expect(missenseEvent?.mutCodonIndex1Based).toBe(6);
    expect(resCombo.mutChain[5].codon).toBe('GTG');
    expect(resCombo.mutChain[5].code).toBe('V');
  });

  it('ENG-13: slices frameshift mutCodon using mutant coordinates after an upstream in-frame 3-bp insertion', () => {
    // Insert 3-bp AAA before codon 3 (wt 0-based index 6), then delete 1 bp at wt index 18 (mutant index 21)
    const withIns = replaceRange(HBB_WT, 6, 0, 'AAA');
    const withInsAndFs = replaceRange(withIns, 21, 1);

    const res = analyze(HBB_WT, withInsAndFs);
    expect(res.isFrameshift).toBe(true);
    expect(res.firstFrameshiftNucleotideIndex1Based).toBe(19);
    expect(res.firstFrameshiftMutNucleotideIndex1Based).toBe(22);

    const fsEvent = res.events.find((e) => e.type === 'Frameshift');
    expect(fsEvent).toBeDefined();
    expect(fsEvent?.codonIndex1Based).toBe(7);
    expect(fsEvent?.mutCodonIndex1Based).toBe(8);
    expect(fsEvent?.wtCodon).toBe('GAG');
    expect(fsEvent?.mutCodon).toBe('AGG');
    expect(fsEvent?.mutCodon).toBe(withInsAndFs.slice(21, 24));
  });

  it('ENG-14: counts mutations downstream of a premature stop codon and blocks maxMutationCount bypass', () => {
    // Premature stop at codon 7 (GAG -> TAG) plus scrambled codons 8 and 9
    let scrambled = replaceRange(HBB_WT, 18, 3, 'TAG');
    scrambled = replaceRange(scrambled, 21, 3, 'CCC');
    scrambled = replaceRange(scrambled, 24, 3, 'TTT');

    const res = analyze(HBB_WT, scrambled);
    expect(res.isFrameshift).toBe(false);
    expect(res.mutChain).toHaveLength(7);
    expect(res.events).toHaveLength(1);
    expect(res.events[0].type).toBe('Nonsense');
    expect(res.postStopMutationCount).toBe(2);

    const goalEval = evaluateGoal(
      HBB_WT,
      scrambled,
      { type: 'Nonsense', maxMutationCount: 1 },
      res
    );
    expect(goalEval.status).toBe('TRY_AGAIN');
    expect(goalEval.matched).toBe(false);
  });

  it('ENG-15: enforces homopolymer/tandem-repeat determinism and flags isApproximateAlignment on large banded shifts', () => {
    // Homopolymer deletion is deterministically right-aligned (3'-shifted)
    const homoA = alignNucleotides('ATGAAAAACCC', 'ATGAAAACCC');
    const homoB = alignNucleotides('ATGAAAAACCC', 'ATGAAAACCC');
    expect(homoA).toEqual(homoB);
    expect(homoA.isApproximateAlignment).toBe(false);
    expect(homoA.indels).toHaveLength(1);
    expect(homoA.indels[0].wtStart0Based).toBe(7);

    // Tandem-repeat deletion is deterministically right-aligned
    const tandemA = alignNucleotides('ATGAGAGAGCCC', 'ATGAGAGCCC');
    const tandemB = alignNucleotides('ATGAGAGAGCCC', 'ATGAGAGCCC');
    expect(tandemA).toEqual(tandemB);
    expect(tandemA.isApproximateAlignment).toBe(false);

    // Deterministic non-repetitive > 400 bp core with a 90 bp compensating shift (> 64 bp band)
    const nonStopCodons = ['GCT', 'GCC', 'GCA', 'GCG', 'CGT', 'CGC', 'AAT', 'AAC', 'GAT', 'GAC', 'TGC', 'CAA', 'CAG', 'GAA', 'GAG', 'GGT', 'GGC', 'CAT', 'CAC', 'ATT', 'ATC', 'CTG', 'AAA', 'AAG', 'TTC', 'CCT', 'CCG', 'TCT', 'ACC', 'TGG', 'TAC', 'GTG'];
    const buildSeq = (count: number, seed: number) => {
      let s = seed;
      let out = '';
      for (let i = 0; i < count; i++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        out += nonStopCodons[(s >>> 16) % nonStopCodons.length];
      }
      return out;
    };

    const flankLeft = 'ATG' + buildSeq(5, 11);   // 18 bp
    const shiftDel = buildSeq(30, 29);           // 90 bp
    const middle = buildSeq(120, 47);            // 360 bp
    const shiftIns = buildSeq(30, 83);           // 90 bp
    const flankRight = buildSeq(5, 97);          // 15 bp

    const wtLarge = flankLeft + shiftDel + middle + flankRight;   // 483 bp (core 450 bp)
    const mutLarge = flankLeft + middle + shiftIns + flankRight;  // 483 bp (core 450 bp)

    const aligned = alignNucleotides(wtLarge, mutLarge);
    expect(aligned.isApproximateAlignment).toBe(true);

    const analysis = analyze(wtLarge, mutLarge);
    expect(analysis.isApproximateAlignment).toBe(true);

    // Two SNP substitutions 500 bp apart (zero indels) stay exact within the band
    const wtSnp = 'ATG' + 'GCT'.repeat(200); // 603 bp
    const mutSnp = replaceRange(replaceRange(wtSnp, 3, 1, 'C'), 503, 1, 'A');
    const snpAligned = alignNucleotides(wtSnp, mutSnp);
    expect(snpAligned.indels).toHaveLength(0);
    expect(snpAligned.isApproximateAlignment).toBe(false);
    const snpAnalysis = analyze(wtSnp, mutSnp);
    expect(snpAnalysis.isApproximateAlignment).toBe(false);
  });
});
