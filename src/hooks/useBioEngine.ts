import { useState, useMemo, useEffect, useRef } from 'react';
import { analyze, normalize } from '@/core/genetik-engine';

export type GoalType = 'Silent' | 'Missense' | 'Nonsense' | 'Frameshift' | 'None';
export type GameStatus = 'IDLE' | 'VICTORY' | 'FAIL_FRAMESHIFT' | 'TRY_AGAIN';

interface BioEngineProps {
    initialDna: string;
    wildTypeDna: string;
    goalType: GoalType;
    onVictory?: (data: { finalDna: string; goalType: GoalType }) => void;
}

export function useBioEngine({ initialDna, wildTypeDna, goalType, onVictory }: BioEngineProps) {
    const [dna, setDna] = useState(initialDna);
    const hasVictoryTriggered = useRef(false);

    const analysis = useMemo(() => {
        return analyze(wildTypeDna, dna);
    }, [dna, wildTypeDna]);

    const status = useMemo((): GameStatus => {
        // 0. If no change, Idle
        if (normalize(dna) === normalize(wildTypeDna)) return 'IDLE';

        const { isFrameshift, events } = analysis;
        const hasSilent = events.some(e => e.type === 'Silent');
        const hasMissense = events.some(e => e.type === 'Missense');
        const hasNonsense = events.some(e => e.type === 'Nonsense');

        // 1. Check Frameshift Fail (if not the goal)
        if (isFrameshift && goalType !== 'Frameshift') return 'FAIL_FRAMESHIFT';

        // 2. Victory Conditions (Strict)
        if (goalType === 'Frameshift' && isFrameshift) return 'VICTORY';
        if (goalType === 'Silent' && hasSilent && !hasMissense && !hasNonsense && !isFrameshift) return 'VICTORY';
        if (goalType === 'Missense' && hasMissense && !hasNonsense && !isFrameshift) return 'VICTORY';
        if (goalType === 'Nonsense' && hasNonsense && !isFrameshift) return 'VICTORY';

        // 3. Fallback
        return 'TRY_AGAIN';
    }, [dna, wildTypeDna, analysis, goalType]);

    // Victory Latch
    useEffect(() => {
        if (status === 'VICTORY' && !hasVictoryTriggered.current) {
            hasVictoryTriggered.current = true;
            if (onVictory) {
                onVictory({ finalDna: dna, goalType });
            }
        } else if (status !== 'VICTORY') {
            // Reset if user keeps editing and breaks victory (optional, but good for replay)
            // For this build, we latch ONCE per session to prevent duplicate wins
        }
    }, [status, dna, goalType, onVictory]);

    return {
        dna,
        setDna,
        analysis,
        status
    };
}
