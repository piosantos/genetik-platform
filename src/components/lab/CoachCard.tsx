'use client';

import { MutationEvent } from '@/core/genetik-engine';

interface CoachCardProps {
    analysis: {
        isFrameshift: boolean;
        events: MutationEvent[];
    };
}

export function CoachCard({ analysis }: CoachCardProps) {
    const { isFrameshift, events } = analysis;
    const hasMutations = events.length > 0;

    return (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold mb-2 flex items-center gap-2">
                🧬 Analysis Coach
            </h3>

            {!hasMutations && !isFrameshift && (
                <p className="text-slate-500">Perfect match! No mutations detected.</p>
            )}

            <div className="space-y-2">
                {isFrameshift && (
                    <div className="p-3 bg-red-50 text-red-700 rounded-lg border border-red-200">
                        <strong>⚠️ Frameshift Detected!</strong>
                        <p className="text-sm">The reading frame has shifted, altering all subsequent amino acids.</p>
                    </div>
                )}

                {events.map((e, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm p-2 bg-slate-50 rounded">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${getTypeColor(e.type)}`}>
                            {e.type}
                        </span>
                        <span>
                            Pos {e.index}: {e.wtAA} ➔ {e.mutAA}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function getTypeColor(type: string) {
    switch (type) {
        case 'Silent': return 'bg-emerald-100 text-emerald-700';
        case 'Missense': return 'bg-yellow-100 text-yellow-700';
        case 'Nonsense': return 'bg-rose-100 text-rose-700';
        default: return 'bg-slate-200';
    }
}
