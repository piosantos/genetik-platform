'use client';

import { useBioEngine, GoalType } from '@/hooks/useBioEngine';
import { useLocalProgress } from '@/hooks/useLocalProgress';
import { BubbleChain } from './BubbleChain';
import { DNAEditor } from './DNAEditor';
import { CoachCard } from './CoachCard';
import { CheckCircle2, RotateCcw } from 'lucide-react';

interface LabWrapperProps {
    scenario: {
        id: string;
        title: string;
        wildTypeDna: string;
        description?: string;
        goalType: string; // Coming from DB/Mock as string
    };
}

export function LabWrapper({ scenario }: LabWrapperProps) {
    const { progress, storageError, recordVictory, resetProgress } = useLocalProgress(scenario.id);
    const goalType = scenario.goalType as GoalType;

    const { dna, setDna, analysis, status } = useBioEngine({
        initialDna: scenario.wildTypeDna,
        wildTypeDna: scenario.wildTypeDna,
        goalType: goalType,
        onVictory: async (payload) => {
            await recordVictory({
                finalDna: payload.finalDna,
                goalType: payload.goalType,
            });
        }
    });

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[calc(100vh-100px)]">
            {/* Left: Editor */}
            <div className="flex flex-col gap-4">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                        <h1 className="text-2xl font-bold text-slate-800">{scenario.title}</h1>
                        <Badge status={status} />
                    </div>
                    <p className="text-slate-500">{scenario.description}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <div className="text-sm font-medium text-emerald-600 bg-emerald-50 inline-block px-3 py-1 rounded-full">
                            Goal: Trigger a <strong>{goalType}</strong> Mutation
                        </div>
                        {progress?.completed && (
                            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                <span>
                                    Saved locally · {progress.completionCount}{' '}
                                    {progress.completionCount === 1 ? 'win' : 'wins'}
                                </span>
                                <button
                                    type="button"
                                    onClick={resetProgress}
                                    className="ml-1 inline-flex items-center gap-1 text-slate-400 hover:text-rose-600 transition-colors"
                                    title="Clear saved progress for this scenario"
                                >
                                    <RotateCcw className="h-3 w-3" />
                                    Reset
                                </button>
                            </div>
                        )}
                        {storageError && (
                            <span className="text-xs text-amber-600">{storageError}</span>
                        )}
                    </div>
                </div>

                <DNAEditor
                    value={dna}
                    onChange={setDna}
                    className="flex-1 min-h-[300px]"
                />
            </div>

            {/* Right: Visuals */}
            <div className="flex flex-col gap-4">
                <div className="bg-slate-800 p-6 rounded-xl shadow-inner flex-1 overflow-y-auto">
                    <h2 className="text-slate-400 text-sm font-semibold uppercase tracking-wider mb-4">Protein Chain Visualizer</h2>

                    <div className="space-y-8">
                        <div>
                            <h3 className="text-emerald-400 text-xs mb-2">Wild Type (Reference)</h3>
                            <BubbleChain chain={analysis.wtChain} />
                        </div>

                        <div>
                            <h3 className="text-blue-400 text-xs mb-2">Mutant (Current)</h3>
                            <BubbleChain chain={analysis.mutChain} />
                        </div>
                    </div>
                </div>

                <CoachCard analysis={analysis} />
            </div>
        </div>
    );
}

function Badge({ status }: { status: string }) {
    if (status === 'VICTORY') return <span className="bg-emerald-500 text-white px-3 py-1 rounded-full font-bold text-sm shadow-md animate-pulse">VICTORY 🏆</span>;
    if (status === 'FAIL_FRAMESHIFT') return <span className="bg-rose-500 text-white px-3 py-1 rounded-full font-bold text-sm shadow-md">FRAMESHIFT DETECTED ⚠️</span>;
    return <span className="bg-slate-200 text-slate-500 px-3 py-1 rounded-full text-sm">Status: {status}</span>;
}
