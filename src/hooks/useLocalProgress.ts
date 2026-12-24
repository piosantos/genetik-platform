import { useState, useEffect, useCallback } from 'react';
import { get, set, del } from 'idb-keyval';

export type AttemptRecord = {
    id: string;
    scenarioId: string;
    status: 'VICTORY';
    finalDna: string;
    goalType: string;
    timestamp: number;
};

export type ScenarioProgress = {
    scenarioId: string;
    completed: boolean;
    completionCount: number;
    lastCompletedAt: number | null;
    history: AttemptRecord[];
};

const STORAGE_PREFIX = 'progress:';
const MAX_HISTORY = 25;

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

    useEffect(() => {
        let active = true;
        const key = getStorageKey(scenarioId);

        get<ScenarioProgress>(key)
            .then((saved) => {
                if (!active) return;
                setProgress(saved ?? null);
                setStorageError(null);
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

    const recordVictory = useCallback(async (data: { finalDna: string; goalType: string }) => {
        const timestamp = Date.now();
        const attempt: AttemptRecord = {
            id: createId(),
            scenarioId,
            status: 'VICTORY',
            finalDna: data.finalDna,
            goalType: data.goalType,
            timestamp,
        };

        const key = getStorageKey(scenarioId);

        try {
            const existing = await get<ScenarioProgress>(key);
            const updated: ScenarioProgress = {
                scenarioId,
                completed: true,
                completionCount: (existing?.completionCount ?? 0) + 1,
                lastCompletedAt: timestamp,
                history: [attempt, ...(existing?.history ?? [])].slice(0, MAX_HISTORY),
            };

            await set(key, updated);
            setProgress(updated);
            setStorageError(null);
            return attempt;
        } catch (err) {
            console.warn('Unable to save local progress to IndexedDB:', err);
            setStorageError('Local storage unavailable');
            return null;
        }
    }, [scenarioId]);

    const resetProgress = useCallback(async () => {
        const key = getStorageKey(scenarioId);
        try {
            await del(key);
            setProgress(null);
            setStorageError(null);
        } catch (err) {
            console.warn('Unable to clear local progress from IndexedDB:', err);
            setStorageError('Local storage unavailable');
        }
    }, [scenarioId]);

    return {
        progress,
        loaded,
        storageError,
        recordVictory,
        resetProgress,
    };
}
