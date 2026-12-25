import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  MAX_DNA_LENGTH,
  analyze,
  normalize,
  sanitizeDnaInput,
} from '@/core/genetik-engine';
import {
  EngineStatus,
  ScenarioGoal,
  ScenarioGoalType,
  evaluateGoal,
} from '@/core/goal-evaluator';

export type { EngineStatus, ScenarioGoal, ScenarioGoalType };

interface BioEngineProps {
  scenarioId: string;
  initialDna: string;
  wildTypeDna: string;
  goal: ScenarioGoal;
  onVictory?: (data: { finalDna: string; goalType: ScenarioGoalType }) => void;
}

const DEBOUNCE_THRESHOLD = 300;
const DEBOUNCE_MS = 150;

export function useBioEngine({
  scenarioId,
  initialDna,
  wildTypeDna,
  goal,
  onVictory,
}: BioEngineProps) {
  const [activeScenarioId, setActiveScenarioId] = useState(scenarioId);
  const [dna, setDnaState] = useState(initialDna);
  const [debouncedDna, setDebouncedDna] = useState(initialDna);
  const [wasTruncated, setWasTruncated] = useState(false);
  const [convertedUracilCount, setConvertedUracilCount] = useState(0);

  const hasVictoryTriggered = useRef(false);
  const onVictoryRef = useRef(onVictory);
  onVictoryRef.current = onVictory;

  // Reset state when switching scenarios or initial sequence
  useEffect(() => {
    setActiveScenarioId(scenarioId);
    setDnaState(initialDna);
    setDebouncedDna(initialDna);
    setWasTruncated(false);
    setConvertedUracilCount(0);
    hasVictoryTriggered.current = false;
  }, [scenarioId, initialDna]);

  // Debounce analysis only for large sequences (> 300 chars)
  useEffect(() => {
    if (dna.length <= DEBOUNCE_THRESHOLD) {
      setDebouncedDna(dna);
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedDna(dna);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [dna]);

  const setDna = useCallback((raw: string) => {
    const sanitized = sanitizeDnaInput(raw, {
      convertUtoT: false,
      maxLength: MAX_DNA_LENGTH,
    });
    setDnaState(sanitized.dna);
    setWasTruncated(sanitized.wasTruncated);
    setConvertedUracilCount(sanitized.convertedUracilCount);
  }, []);

  const resetDna = useCallback(() => {
    setDnaState(wildTypeDna);
    setDebouncedDna(wildTypeDna);
    setWasTruncated(false);
    setConvertedUracilCount(0);
    hasVictoryTriggered.current = false;
  }, [wildTypeDna]);

  const resetVictoryLatch = useCallback(() => {
    hasVictoryTriggered.current = false;
  }, []);

  const isScenarioSwitching = scenarioId !== activeScenarioId;
  const effectiveDna = isScenarioSwitching ? initialDna : debouncedDna;

  const analysis = useMemo(() => {
    return analyze(wildTypeDna, effectiveDna);
  }, [wildTypeDna, effectiveDna]);

  const goalEvaluation = useMemo(() => {
    return evaluateGoal(wildTypeDna, effectiveDna, goal, analysis);
  }, [wildTypeDna, effectiveDna, goal, analysis]);

  const status: EngineStatus = goalEvaluation.status;
  const goalReason = goalEvaluation.reason;

  // Victory Latch (fires once per session until resetDna or resetVictoryLatch)
  useEffect(() => {
    if (isScenarioSwitching) return;
    if (status === 'VICTORY' && !hasVictoryTriggered.current) {
      hasVictoryTriggered.current = true;
      onVictoryRef.current?.({
        finalDna: normalize(effectiveDna),
        goalType: goal.type,
      });
    }
  }, [isScenarioSwitching, status, effectiveDna, goal.type]);

  return {
    dna,
    setDna,
    resetDna,
    resetVictoryLatch,
    analysis,
    goalEvaluation,
    status,
    goalReason,
    wasTruncated,
    convertedUracilCount,
  };
}
