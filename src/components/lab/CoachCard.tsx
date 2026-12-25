'use client';

import { AnalysisResult, MutationType } from '@/core/genetik-engine';
import { EngineStatus } from '@/core/goal-evaluator';

interface CoachCardProps {
  analysis: Pick<AnalysisResult, 'isFrameshift' | 'events' | 'firstFrameshiftNucleotideIndex1Based'>;
  status: EngineStatus;
  goalReason: string;
}

const MUTATION_META: Record<MutationType, { label: string; badgeClass: string }> = {
  Silent: {
    label: 'Silent',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  Missense: {
    label: 'Missense',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  Nonsense: {
    label: 'Nonsense',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  Nonstop: {
    label: 'Nonstop',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  InFrameDeletion: {
    label: 'In-Frame Del',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  InFrameInsertion: {
    label: 'In-Frame Ins',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  Frameshift: {
    label: 'Frameshift',
    badgeClass: 'bg-red-100 text-red-800 border-red-200',
  },
};

function getStatusBannerStyle(status: EngineStatus): string {
  switch (status) {
    case 'VICTORY':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'FAIL_FRAMESHIFT':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'INVALID_INPUT':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'TRY_AGAIN':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    case 'SANDBOX':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'IDLE':
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200';
  }
}

export function CoachCard({ analysis, status, goalReason }: CoachCardProps) {
  const { isFrameshift, events, firstFrameshiftNucleotideIndex1Based } = analysis;

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
      <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
        Analysis Coach
      </h3>

      <div
        aria-live="polite"
        className={`p-3 rounded-lg border text-sm font-medium ${getStatusBannerStyle(status)}`}
      >
        {goalReason}
      </div>

      <div className="space-y-2">
        {isFrameshift && (
          <div className="p-3 bg-red-50 text-red-700 rounded-lg border border-red-200 text-sm">
            <strong>Frameshift Detected</strong>
            <p className="mt-0.5 text-red-600">
              Reading frame shifted starting at nucleotide{' '}
              {firstFrameshiftNucleotideIndex1Based ?? 1}, altering downstream codons.
            </p>
          </div>
        )}

        {events.map((e, i) => {
          const badge = MUTATION_META[e.type];
          const wtDisplay = e.wtCode3 ?? e.wtAA;
          const mutDisplay = e.mutCode3 ?? e.mutAA;

          return (
            <div
              key={`${e.type}-${e.codonIndex1Based}-${e.nucleotideIndex1Based}-${i}`}
              className="flex flex-wrap items-center gap-2 text-sm p-2.5 bg-slate-50 border border-slate-100 rounded-lg"
            >
              <span
                className={`px-2 py-0.5 rounded border text-xs font-bold uppercase ${badge.badgeClass}`}
              >
                {badge.label}
              </span>
              <span className="font-mono text-xs text-slate-500">
                Codon {e.codonIndex1Based} · nt {e.nucleotideIndex1Based}
              </span>
              <span className="font-mono text-xs text-slate-700 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                {e.wtCodon} &rarr; {e.mutCodon}
              </span>
              <span className="font-medium text-slate-800">
                {wtDisplay} &rarr; {mutDisplay}
              </span>
              {e.polarityShift && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-violet-100 text-violet-800 border border-violet-200">
                  {e.polarityShift.replace('->', '→')}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
