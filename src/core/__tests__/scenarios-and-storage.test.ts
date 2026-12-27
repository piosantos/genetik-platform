import { describe, expect, it } from 'vitest';
import { evaluateGoal } from '@/core/goal-evaluator';
import { SCENARIOS, SCENARIO_ID_PATTERN, getScenarioById } from '@/data/scenarios';
import { parseScenarioProgress } from '@/hooks/useLocalProgress';

function replaceRange(seq: string, start: number, deleteCount: number, insert = ''): string {
  return seq.slice(0, start) + insert + seq.slice(start + deleteCount);
}

describe('Scenario Catalog & Local Storage Validation', () => {
  it('CAT-01: every scenario has a valid slug, valid coding length, verified biological reference provenance, and unknown slugs return undefined', () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(5);

    for (const scenario of SCENARIOS) {
      expect(SCENARIO_ID_PATTERN.test(scenario.id)).toBe(true);
      expect(scenario.wildTypeDna.length).toBeGreaterThanOrEqual(3);
      expect(scenario.wildTypeDna.length % 3).toBe(0);
      expect(getScenarioById(scenario.id)).toEqual(scenario);

      expect(scenario.reference).toBeDefined();
      expect(scenario.reference.geneSymbol).toBe(scenario.geneSymbol);
      expect(scenario.reference.organism).toBe('Homo sapiens');
      expect(scenario.reference.transcriptAccession).toBe('NM_000518.5');
      expect(scenario.reference.proteinAccession).toBe('NP_000509.1');
      expect(scenario.reference.assembly).toBe('GRCh38');
      expect(scenario.reference.genomicAccession).toBe('NC_000011.10');
      expect(scenario.reference.sequenceType).toBe('CDS');
      expect(scenario.reference.strandConvention).toBe('5-to-3-coding-strand');
      expect(scenario.reference.cdsStart).toBe(1);
      expect(scenario.reference.cdsEnd).toBe(scenario.wildTypeDna.length);
      expect(scenario.reference.alignmentConvention.length).toBeGreaterThan(0);
      expect(scenario.reference.sourceUrl).toBe(
        'https://www.ncbi.nlm.nih.gov/nuccore/NM_000518.5'
      );
    }

    expect(getScenarioById('unknown-slug')).toBeUndefined();
    expect(getScenarioById('../etc/passwd')).toBeUndefined();
    expect(getScenarioById('')).toBeUndefined();
  });

  it('CAT-02: every non-Sandbox scenario has a verified mutant sequence that evaluates to VICTORY', () => {
    const winningMutants: Record<string, (wt: string) => string> = {
      'sickle-cell-hbb': (wt) => replaceRange(wt, 18, 3, 'GTG'), // codon 7 GAG -> GTG (c.20A>T)
      'silent-wobble-hbb': (wt) => replaceRange(wt, 18, 3, 'GAA'), // codon 7 GAG -> GAA (Glu -> Glu)
      'nonsense-truncation-hbb': (wt) => replaceRange(wt, 18, 3, 'TAG'), // codon 7 GAG -> TAG (Stop)
      'frameshift-reading-frame-hbb': (wt) => replaceRange(wt, 18, 1), // 1-bp deletion at nt 19
    };

    const nonSandbox = SCENARIOS.filter((s) => s.goal.type !== 'Sandbox');
    expect(nonSandbox.length).toBeGreaterThan(0);

    for (const scenario of nonSandbox) {
      const makeMutant = winningMutants[scenario.id];
      expect(makeMutant, `Missing winning mutant fixture for ${scenario.id}`).toBeDefined();

      const mutDna = makeMutant(scenario.wildTypeDna);
      const result = evaluateGoal(scenario.wildTypeDna, mutDna, scenario.goal);
      expect(result.status).toBe('VICTORY');
      expect(result.matched).toBe(true);
    }
  });

  it('STORAGE-01: parseScenarioProgress accepts valid v1 payloads and safely rejects corrupt payloads', () => {
    const validPayload = {
      schemaVersion: 1,
      scenarioId: 'sickle-cell-hbb',
      completed: true,
      completionCount: 2,
      lastCompletedAt: '2026-12-24T12:00:00.000Z',
      history: [
        {
          id: 'attempt-1',
          scenarioId: 'sickle-cell-hbb',
          status: 'VICTORY',
          finalDna: 'ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGG',
          goalType: 'Missense',
          timestampUtc: '2026-12-24T12:00:00.000Z',
        },
      ],
    };

    expect(parseScenarioProgress(validPayload, 'sickle-cell-hbb')).toEqual(validPayload);

    // Wrong schemaVersion & invalid history
    expect(
      parseScenarioProgress({ schemaVersion: 99, history: 'invalid' })
    ).toBeNull();

    // Oversized finalDna (> 3000 bp)
    expect(
      parseScenarioProgress({
        ...validPayload,
        history: [
          {
            ...validPayload.history[0],
            finalDna: 'A'.repeat(3001),
          },
        ],
      })
    ).toBeNull();

    // Missing required fields
    expect(parseScenarioProgress({ schemaVersion: 1, scenarioId: 'sickle-cell-hbb' })).toBeNull();

    // Invalid scenario ID
    expect(
      parseScenarioProgress({
        ...validPayload,
        scenarioId: 'INVALID_ID!!',
      })
    ).toBeNull();

    // Scenario ID mismatch against expectedScenarioId
    expect(parseScenarioProgress(validPayload, 'silent-wobble-hbb')).toBeNull();

    // Primitives and null
    expect(parseScenarioProgress(null)).toBeNull();
    expect(parseScenarioProgress('corrupt')).toBeNull();
    expect(parseScenarioProgress([])).toBeNull();
  });
});
