import { useState, useEffect, useCallback, useRef } from 'react';
import { get, update, del } from 'idb-keyval';
import { MAX_DNA_LENGTH, normalize } from '@/core/genetik-engine';
import { ScenarioGoalType } from '@/core/goal-evaluator';
import { SCENARIO_ID_PATTERN } from '@/data/scenarios';

export type AttemptRecord = {
  id: string;
  scenarioId: string;
  status: 'VICTORY';
  finalDna: string;
  goalType: ScenarioGoalType;
  timestampUtc: string;
};

export type ScenarioProgress = {
  schemaVersion: 1;
  scenarioId: string;
  completed: boolean;
  completionCount: number;
  lastCompletedAt: string | null;
  history: AttemptRecord[];
};

const STORAGE_PREFIX = 'genetik_v1:progress:';
const MAX_HISTORY = 25;
const DNA_STORAGE_PATTERN = /^[ATCG]{3,3000}$/;

const VALID_GOAL_TYPES: ReadonlySet<string> = new Set<ScenarioGoalType>([
  'Silent',
  'Missense',
  'Nonsense',
  'Frameshift',
  'InFrameIndel',
  'Sandbox',
]);

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

function isValidAttemptRecord(
  raw: unknown,
  expectedScenarioId: string
): raw is AttemptRecord {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return false;
  }
  const rec = raw as Record<string, unknown>;
  return (
    typeof rec.id === 'string' &&
    rec.id.length > 0 &&
    rec.scenarioId === expectedScenarioId &&
    rec.status === 'VICTORY' &&
    typeof rec.finalDna === 'string' &&
    DNA_STORAGE_PATTERN.test(rec.finalDna) &&
    typeof rec.goalType === 'string' &&
    VALID_GOAL_TYPES.has(rec.goalType) &&
    isValidIsoTimestamp(rec.timestampUtc)
  );
}

export function parseScenarioProgress(
  raw: unknown,
  expectedScenarioId?: string
): ScenarioProgress | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }

  const obj = raw as Record<string, unknown>;

  if (obj.schemaVersion !== 1) {
    return null;
  }

  if (
    typeof obj.scenarioId !== 'string' ||
    !SCENARIO_ID_PATTERN.test(obj.scenarioId)
  ) {
    return null;
  }

  if (expectedScenarioId !== undefined && obj.scenarioId !== expectedScenarioId) {
    return null;
  }

  if (typeof obj.completed !== 'boolean') {
    return null;
  }

  if (
    typeof obj.completionCount !== 'number' ||
    !Number.isInteger(obj.completionCount) ||
    obj.completionCount < 0
  ) {
    return null;
  }

  if (
    obj.lastCompletedAt !== null &&
    !isValidIsoTimestamp(obj.lastCompletedAt)
  ) {
    return null;
  }

  if (!Array.isArray(obj.history) || obj.history.length > MAX_HISTORY) {
    return null;
  }

  for (const item of obj.history) {
    if (!isValidAttemptRecord(item, obj.scenarioId)) {
      return null;
    }
  }

  return {
    schemaVersion: 1,
    scenarioId: obj.scenarioId,
    completed: obj.completed,
    completionCount: obj.completionCount,
    lastCompletedAt: obj.lastCompletedAt,
    history: obj.history as AttemptRecord[],
  };
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getStorageKey(scenarioId: string): string {
  return `${STORAGE_PREFIX}${scenarioId}`;
}

export function useLocalProgress(scenarioId: string) {
  const [progress, setProgress] = useState<ScenarioProgress | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [isSessionOnly, setIsSessionOnly] = useState(false);

  const [trackedScenarioId, setTrackedScenarioId] = useState(scenarioId);
  if (scenarioId !== trackedScenarioId) {
    setTrackedScenarioId(scenarioId);
    setLoaded(false);
    setStorageError(null);
    setStorageNotice(null);
    setIsSessionOnly(false);
  }

  const mountedRef = useRef(true);
  const activeScenarioRef = useRef(scenarioId);

  useEffect(() => {
    activeScenarioRef.current = scenarioId;
  }, [scenarioId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (!SCENARIO_ID_PATTERN.test(scenarioId)) {
      Promise.resolve().then(() => {
        if (!active) return;
        setProgress(null);
        setLoaded(true);
      });
      return () => {
        active = false;
      };
    }

    const key = getStorageKey(scenarioId);

    get<unknown>(key)
      .then(async (saved) => {
        if (!active) return;

        if (saved === undefined || saved === null) {
          setProgress(null);
          return;
        }

        const parsed = parseScenarioProgress(saved, scenarioId);
        if (!parsed) {
          try {
            await del(key);
          } catch {
            // Ignore cleanup failure
          }
          if (!active) return;
          setProgress(null);
          setStorageNotice('Saved progress format was reset.');
          return;
        }

        setProgress(parsed);
      })
      .catch((err) => {
        if (!active) return;
        console.warn('Unable to read local progress from IndexedDB:', err);
        setStorageError('Local storage unavailable');
      })
      .finally(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [scenarioId]);

  const recordVictory = useCallback(
    async (data: { finalDna: string; goalType: ScenarioGoalType }) => {
      if (!SCENARIO_ID_PATTERN.test(scenarioId)) {
        return null;
      }

      const cleanDna = normalize(data.finalDna);
      if (cleanDna.length < 3 || cleanDna.length > MAX_DNA_LENGTH) {
        return null;
      }

      const timestampUtc = new Date().toISOString();
      const attempt: AttemptRecord = {
        id: createId(),
        scenarioId,
        status: 'VICTORY',
        finalDna: cleanDna,
        goalType: data.goalType,
        timestampUtc,
      };

      const key = getStorageKey(scenarioId);
      const isStillCurrent = () =>
        mountedRef.current && activeScenarioRef.current === scenarioId;

      try {
        let persisted: ScenarioProgress | null = null;
        await update<unknown>(key, (rawExisting) => {
          const existing = parseScenarioProgress(rawExisting, scenarioId);
          const updated: ScenarioProgress = {
            schemaVersion: 1,
            scenarioId,
            completed: true,
            completionCount: (existing?.completionCount ?? 0) + 1,
            lastCompletedAt: timestampUtc,
            history: [attempt, ...(existing?.history ?? [])].slice(0, MAX_HISTORY),
          };
          persisted = updated;
          return updated;
        });

        if (isStillCurrent()) {
          if (persisted) {
            setProgress(persisted);
          }
          setIsSessionOnly(false);
          setStorageError(null);
          setStorageNotice(null);
        }
        return attempt;
      } catch (err) {
        console.warn('Unable to save local progress to IndexedDB:', err);
        if (isStillCurrent()) {
          setProgress((prev) => ({
            schemaVersion: 1,
            scenarioId,
            completed: true,
            completionCount: (prev?.completionCount ?? 0) + 1,
            lastCompletedAt: timestampUtc,
            history: [attempt, ...(prev?.history ?? [])].slice(0, MAX_HISTORY),
          }));
          setIsSessionOnly(true);
          setStorageError('Local storage unavailable — progress kept for this session only.');
        }
        return attempt;
      }
    },
    [scenarioId]
  );

  const resetProgress = useCallback(async () => {
    const isStillCurrent = () =>
      mountedRef.current && activeScenarioRef.current === scenarioId;

    if (!SCENARIO_ID_PATTERN.test(scenarioId)) {
      if (isStillCurrent()) {
        setProgress(null);
        setIsSessionOnly(false);
      }
      return;
    }

    const key = getStorageKey(scenarioId);
    try {
      await del(key);
      if (isStillCurrent()) {
        setProgress(null);
        setIsSessionOnly(false);
        setStorageError(null);
        setStorageNotice(null);
      }
    } catch (err) {
      console.warn('Unable to clear local progress from IndexedDB:', err);
      if (isStillCurrent()) {
        setProgress(null);
        setIsSessionOnly(false);
        setStorageError('Local storage unavailable');
      }
    }
  }, [scenarioId]);

  return {
    progress,
    loaded,
    storageError,
    storageNotice,
    isSessionOnly,
    recordVictory,
    resetProgress,
  };
}
