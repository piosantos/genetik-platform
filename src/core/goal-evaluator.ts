import { AnalysisResult, analyze, normalize } from './genetik-engine';

export type ScenarioGoalType =
  | 'Silent'
  | 'Missense'
  | 'Nonsense'
  | 'Frameshift'
  | 'InFrameIndel'
  | 'Sandbox';

export interface TargetCodonRule {
  codonIndex1Based: number;
  expectedWtCodon?: string;
  expectedMutCodon?: string;
  expectedMutAA?: string;
}

export interface ScenarioGoal {
  type: ScenarioGoalType;
  maxMutationCount?: number;
  targetRules?: TargetCodonRule[];
}

export type EngineStatus =
  | 'IDLE'
  | 'INVALID_INPUT'
  | 'VICTORY'
  | 'FAIL_FRAMESHIFT'
  | 'TRY_AGAIN'
  | 'SANDBOX';

export interface GoalEvaluationResult {
  status: EngineStatus;
  matched: boolean;
  reason: string;
}

export function evaluateGoal(
  wtDna: string,
  mutDna: string,
  goal: ScenarioGoal,
  precomputedAnalysis?: AnalysisResult
): GoalEvaluationResult {
  const wtClean = normalize(wtDna);
  const mutClean = normalize(mutDna);

  // 1. Sub-codon or empty input
  if (mutClean.length < 3) {
    return {
      status: 'INVALID_INPUT',
      matched: false,
      reason: 'DNA sequence must contain at least 3 valid nucleotides (1 complete codon).',
    };
  }

  // 2. Unchanged wild-type sequence
  if (mutClean === wtClean) {
    return {
      status: 'IDLE',
      matched: false,
      reason: 'Sequence matches wild-type DNA. Introduce a mutation to begin.',
    };
  }

  // 3. Sandbox mode
  if (goal.type === 'Sandbox') {
    return {
      status: 'SANDBOX',
      matched: false,
      reason: 'Sandbox mode active — explore any DNA mutations freely.',
    };
  }

  const analysis = precomputedAnalysis ?? analyze(wtClean, mutClean);

  // 4. Unexpected frameshift failure
  if (analysis.isFrameshift && goal.type !== 'Frameshift') {
    return {
      status: 'FAIL_FRAMESHIFT',
      matched: false,
      reason: `Frameshift detected at nucleotide ${analysis.firstFrameshiftNucleotideIndex1Based ?? 1}, disrupting the downstream reading frame.`,
    };
  }

  const { events } = analysis;

  // 5. Enforce maxMutationCount (including mutations downstream of a premature stop)
  const totalMutationCount = events.length + analysis.postStopMutationCount;
  if (
    goal.maxMutationCount !== undefined &&
    totalMutationCount > goal.maxMutationCount
  ) {
    return {
      status: 'TRY_AGAIN',
      matched: false,
      reason:
        analysis.postStopMutationCount > 0
          ? `Expected at most ${goal.maxMutationCount} mutation(s), but detected ${totalMutationCount} (including ${analysis.postStopMutationCount} downstream of a stop codon).`
          : `Expected at most ${goal.maxMutationCount} mutation(s), but detected ${totalMutationCount}.`,
    };
  }

  // 6. Enforce targetRules
  if (goal.targetRules && goal.targetRules.length > 0) {
    for (const rule of goal.targetRules) {
      const expectedWt = rule.expectedWtCodon?.toUpperCase();
      const expectedMut = rule.expectedMutCodon?.toUpperCase();
      const expectedAA = rule.expectedMutAA?.toUpperCase();

      const ruleSatisfied = events.some(
        (e) =>
          e.codonIndex1Based === rule.codonIndex1Based &&
          (expectedWt === undefined || e.wtCodon === expectedWt) &&
          (expectedMut === undefined || e.mutCodon === expectedMut) &&
          (expectedAA === undefined || e.mutAA === expectedAA)
      );

      if (ruleSatisfied) {
        continue;
      }

      const matchingEvent = events.find(
        (e) => e.codonIndex1Based === rule.codonIndex1Based
      );

      if (!matchingEvent) {
        return {
          status: 'TRY_AGAIN',
          matched: false,
          reason: `Expected a mutation at codon ${rule.codonIndex1Based}, but none was found there.`,
        };
      }

      if (expectedWt !== undefined && matchingEvent.wtCodon !== expectedWt) {
        return {
          status: 'TRY_AGAIN',
          matched: false,
          reason: `Codon ${rule.codonIndex1Based} wild-type mismatch: expected ${expectedWt}, found ${matchingEvent.wtCodon}.`,
        };
      }

      if (expectedMut !== undefined && matchingEvent.mutCodon !== expectedMut) {
        return {
          status: 'TRY_AGAIN',
          matched: false,
          reason: `Codon ${rule.codonIndex1Based} requires mutant codon ${expectedMut}, but found ${matchingEvent.mutCodon}.`,
        };
      }

      if (expectedAA !== undefined && matchingEvent.mutAA !== expectedAA) {
        return {
          status: 'TRY_AGAIN',
          matched: false,
          reason: `Codon ${rule.codonIndex1Based} requires amino acid ${expectedAA}, but produced ${matchingEvent.mutAA}.`,
        };
      }

      return {
        status: 'TRY_AGAIN',
        matched: false,
        reason: `Codon ${rule.codonIndex1Based} did not satisfy all target rule constraints.`,
      };
    }
  }

  // 7. Enforce goal.type
  let typeMatched = false;
  let failureReason = `Mutation does not satisfy goal type "${goal.type}".`;

  switch (goal.type) {
    case 'Frameshift':
      typeMatched = analysis.isFrameshift;
      if (!typeMatched) {
        failureReason = 'Goal requires a frameshift mutation (indel not divisible by 3).';
      }
      break;
    case 'Silent':
      typeMatched =
        events.length > 0 && events.every((e) => e.type === 'Silent');
      if (!typeMatched) {
        failureReason = 'Goal requires only Silent mutation(s) with no amino acid changes.';
      }
      break;
    case 'Missense':
      typeMatched =
        events.some((e) => e.type === 'Missense') &&
        events.every((e) => e.type === 'Missense' || e.type === 'Silent');
      if (!typeMatched) {
        failureReason = 'Goal requires a Missense mutation without Nonsense, Nonstop, or Indel events.';
      }
      break;
    case 'Nonsense':
      typeMatched =
        events.some((e) => e.type === 'Nonsense') && !analysis.isFrameshift;
      if (!typeMatched) {
        failureReason = 'Goal requires a Nonsense (premature stop) mutation without a frameshift.';
      }
      break;
    case 'InFrameIndel':
      typeMatched =
        events.some(
          (e) =>
            e.type === 'InFrameDeletion' || e.type === 'InFrameInsertion'
        ) && !analysis.isFrameshift;
      if (!typeMatched) {
        failureReason = 'Goal requires an in-frame insertion or deletion (multiple of 3 bp).';
      }
      break;
  }

  if (typeMatched) {
    return {
      status: 'VICTORY',
      matched: true,
      reason: `Target ${goal.type} mutation achieved!`,
    };
  }

  return {
    status: 'TRY_AGAIN',
    matched: false,
    reason: failureReason,
  };
}
