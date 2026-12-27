'use client';

import { useMemo, useState } from 'react';
import { useBioEngine } from '@/hooks/useBioEngine';
import { useLocalProgress } from '@/hooks/useLocalProgress';
import { Scenario } from '@/data/scenarios';
import { EngineStatus } from '@/core/goal-evaluator';
import { BubbleChain } from './BubbleChain';
import { DNAEditor } from './DNAEditor';
import { CoachCard } from './CoachCard';
import { CheckCircle2, Info, RotateCcw } from 'lucide-react';

interface LabWrapperProps {
  scenario: Scenario;
}

export function LabWrapper({ scenario }: LabWrapperProps) {
  const {
    progress,
    loaded,
    storageError,
    storageNotice,
    isSessionOnly,
    recordVictory,
    resetProgress,
  } = useLocalProgress(scenario.id);

  const [confirmingClear, setConfirmingClear] = useState(false);

  const {
    dna,
    setDna,
    resetDna,
    resetVictoryLatch,
    analysis,
    status,
    goalReason,
    wasTruncated,
    isAnalyzing,
  } = useBioEngine({
    scenarioId: scenario.id,
    initialDna: scenario.wildTypeDna,
    wildTypeDna: scenario.wildTypeDna,
    goal: scenario.goal,
    onVictory: async (payload) => {
      await recordVictory({
        finalDna: payload.finalDna,
        goalType: payload.goalType,
      });
    },
  });

  const mutatedCodons = useMemo(() => {
    return new Set(
      analysis.events
        .map((e) => e.mutCodonIndex1Based)
        .filter((idx): idx is number => idx !== null)
    );
  }, [analysis.events]);

  const handleConfirmClearProgress = async () => {
    await resetProgress();
    resetVictoryLatch();
    setConfirmingClear(false);
  };

  return (
    <div className="flex flex-col gap-6 min-h-[calc(100vh-140px)]">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 flex-1">
        {/* Left: Scenario Info & Editor */}
        <div className="flex flex-col gap-4">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h1 className="text-xl md:text-2xl font-bold text-slate-800">
                {scenario.title}
              </h1>
              <StatusBadge status={status} />
            </div>

            <p className="text-sm md:text-base text-slate-600">{scenario.description}</p>

            {scenario.numberingNote && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                <Info className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{scenario.numberingNote}</span>
              </div>
            )}

            <details className="rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-600">
              <summary className="cursor-pointer select-none px-3 py-2 font-medium text-slate-700 hover:text-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg">
                Reference provenance ({scenario.reference.transcriptAccession})
              </summary>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 px-3 pb-3 pt-1 font-mono text-[11px] text-slate-600">
                <div>
                  <dt className="inline font-sans font-semibold text-slate-700">Transcript: </dt>
                  <dd className="inline">{scenario.reference.transcriptAccession}</dd>
                </div>
                <div>
                  <dt className="inline font-sans font-semibold text-slate-700">Protein: </dt>
                  <dd className="inline">{scenario.reference.proteinAccession}</dd>
                </div>
                <div>
                  <dt className="inline font-sans font-semibold text-slate-700">Assembly: </dt>
                  <dd className="inline">{scenario.reference.assembly}</dd>
                </div>
                <div>
                  <dt className="inline font-sans font-semibold text-slate-700">Genomic: </dt>
                  <dd className="inline">{scenario.reference.genomicAccession}</dd>
                </div>
                <div>
                  <dt className="inline font-sans font-semibold text-slate-700">CDS range: </dt>
                  <dd className="inline">
                    {scenario.reference.cdsStart}..{scenario.reference.cdsEnd}
                  </dd>
                </div>
                <div>
                  <dt className="inline font-sans font-semibold text-slate-700">Strand: </dt>
                  <dd className="inline">{scenario.reference.strandConvention}</dd>
                </div>
                <div className="sm:col-span-2 pt-1 font-sans">
                  <a
                    href={scenario.reference.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
                  >
                    View {scenario.reference.transcriptAccession} on NCBI
                  </a>
                </div>
              </dl>
            </details>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              <div className="text-xs md:text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 inline-block px-3 py-1 rounded-full">
                {scenario.goal.type === 'Sandbox' ? (
                  <>
                    Mode: <strong>Open Sandbox</strong>
                  </>
                ) : (
                  <>
                    Goal: Trigger a <strong>{scenario.goal.type}</strong> Mutation
                  </>
                )}
              </div>

              {loaded && progress?.completed && (
                <div className="inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span>
                    {isSessionOnly ? 'Session only' : 'Saved locally'} ·{' '}
                    {progress.completionCount}{' '}
                    {progress.completionCount === 1 ? 'win' : 'wins'}
                  </span>

                  {!confirmingClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmingClear(true)}
                      className="ml-1 inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 transition-colors"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Clear wins?
                    </button>
                  ) : (
                    <span className="ml-1 inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleConfirmClearProgress}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingClear(false)}
                        className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors"
                      >
                        Cancel
                      </button>
                    </span>
                  )}
                </div>
              )}

              {storageNotice && (
                <span className="text-xs text-slate-500">{storageNotice}</span>
              )}
              {storageError && (
                <span className="text-xs text-amber-700">{storageError}</span>
              )}
            </div>
          </div>

          <DNAEditor
            value={dna}
            wildTypeDna={scenario.wildTypeDna}
            onChange={setDna}
            onReset={resetDna}
            wasTruncated={wasTruncated}
            className="flex-1"
          />
        </div>

        {/* Right: Visuals & Coach */}
        <div className="flex flex-col gap-4">
          <div className="bg-slate-800 p-6 rounded-xl shadow-inner flex-1 overflow-y-auto">
            <h2 className="text-slate-400 text-sm font-semibold uppercase tracking-wider mb-4">
              Protein Chain Visualizer
            </h2>

            <div className="space-y-8">
              <div>
                <h3 className="text-emerald-400 text-xs font-medium mb-2">
                  Wild Type (Reference)
                </h3>
                <BubbleChain chainId="wt" chain={analysis.wtChain} />
              </div>

              <div>
                <h3 className="text-blue-400 text-xs font-medium mb-2">
                  Mutant (Current)
                </h3>
                <BubbleChain
                  chainId="mut"
                  chain={analysis.mutChain}
                  mutatedCodons={mutatedCodons}
                  truncatedCodonCount={analysis.truncatedCodonCount}
                />
              </div>
            </div>
          </div>

          <CoachCard
            analysis={analysis}
            status={status}
            goalReason={goalReason}
            isAnalyzing={isAnalyzing}
          />
        </div>
      </div>

      {/* Clinical Boundary Footer */}
      <footer className="text-xs text-slate-500 bg-slate-100 border border-slate-200 rounded-lg px-4 py-2.5 text-center">
        {scenario.clinicalBoundaryNote}
      </footer>
    </div>
  );
}

function StatusBadge({ status }: { status: EngineStatus }) {
  switch (status) {
    case 'VICTORY':
      return (
        <span className="bg-emerald-500 text-white px-3 py-1 rounded-full font-bold text-xs md:text-sm shadow-sm">
          Victory
        </span>
      );
    case 'FAIL_FRAMESHIFT':
      return (
        <span className="bg-rose-500 text-white px-3 py-1 rounded-full font-bold text-xs md:text-sm shadow-sm">
          Frameshift Detected
        </span>
      );
    case 'INVALID_INPUT':
      return (
        <span className="bg-amber-100 text-amber-800 border border-amber-200 px-3 py-1 rounded-full font-semibold text-xs md:text-sm">
          Invalid Input
        </span>
      );
    case 'TRY_AGAIN':
      return (
        <span className="bg-blue-100 text-blue-800 border border-blue-200 px-3 py-1 rounded-full font-semibold text-xs md:text-sm">
          Try Again
        </span>
      );
    case 'SANDBOX':
      return (
        <span className="bg-indigo-100 text-indigo-800 border border-indigo-200 px-3 py-1 rounded-full font-semibold text-xs md:text-sm">
          Sandbox
        </span>
      );
    case 'IDLE':
    default:
      return (
        <span className="bg-slate-200 text-slate-700 px-3 py-1 rounded-full font-medium text-xs md:text-sm">
          Ready
        </span>
      );
  }
}
