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

  const [trackedKey, setTrackedKey] = useState(`${scenarioId}:${initialDna}`);
  const hasVictoryTriggered = useRef(false);
  const lastRecordedVictoryDnaRef = useRef<string | null>(null);
  const onVictoryRef = useRef(onVictory);

  useEffect(() => {
    onVictoryRef.current = onVictory;
  }, [onVictory]);

  // Reset state when switching scenarios or initial sequence
  const currentKey = `${scenarioId}:${initialDna}`;
  if (currentKey !== trackedKey) {
    setTrackedKey(currentKey);
    setActiveScenarioId(scenarioId);
    setDnaState(initialDna);
    setDebouncedDna(initialDna);
    setWasTruncated(false);
  }

  useEffect(() => {
    hasVictoryTriggered.current = false;
    lastRecordedVictoryDnaRef.current = null;
  }, [scenarioId, initialDna]);

  // Debounce analysis only for large sequences (> 300 chars)
  useEffect(() => {
    if (dna.length <= DEBOUNCE_THRESHOLD) {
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
  }, []);

  const resetDna = useCallback(() => {
    setDnaState(wildTypeDna);
    setDebouncedDna(wildTypeDna);
    setWasTruncated(false);
    hasVictoryTriggered.current = false;
    lastRecordedVictoryDnaRef.current = null;
  }, [wildTypeDna]);

  const resetVictoryLatch = useCallback(() => {
    hasVictoryTriggered.current = false;
  }, []);

  const isScenarioSwitching = scenarioId !== activeScenarioId;
  const isAnalyzing =
    !isScenarioSwitching &&
    dna.length > DEBOUNCE_THRESHOLD &&
    dna !== debouncedDna;
  const effectiveDna = isScenarioSwitching
    ? initialDna
    : dna.length <= DEBOUNCE_THRESHOLD
      ? dna
      : debouncedDna;

  const analysis = useMemo(() => {
    return analyze(wildTypeDna, effectiveDna);
  }, [wildTypeDna, effectiveDna]);

  const goalEvaluation = useMemo(() => {
    return evaluateGoal(wildTypeDna, effectiveDna, goal, analysis);
  }, [wildTypeDna, effectiveDna, goal, analysis]);

  const status: EngineStatus = goalEvaluation.status;
  const goalReason = goalEvaluation.reason;

  // Victory Latch (fires once per session until resetDna, or exiting & re-entering VICTORY)
  useEffect(() => {
    if (isScenarioSwitching) return;
    if (status !== 'VICTORY') {
      lastRecordedVictoryDnaRef.current = null;
      return;
    }
    const normalizedEffectiveDna = normalize(effectiveDna);
    if (
      !hasVictoryTriggered.current &&
      lastRecordedVictoryDnaRef.current !== normalizedEffectiveDna
    ) {
      hasVictoryTriggered.current = true;
      lastRecordedVictoryDnaRef.current = normalizedEffectiveDna;
      onVictoryRef.current?.({
        finalDna: normalizedEffectiveDna,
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
    isAnalyzing,
  };
}
