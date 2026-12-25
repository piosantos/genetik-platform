import Link from 'next/link';
import { ArrowLeft, Dna, FlaskConical } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 text-white">
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="p-4 bg-emerald-500/15 rounded-2xl border border-emerald-500/30 mb-6">
          <Dna className="w-10 h-10 text-emerald-400" />
        </div>

        <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
          404 &mdash; Scenario Not Found
        </h1>

        <p className="text-base md:text-lg text-slate-300 max-w-lg mb-10">
          The requested lab scenario or page does not exist. Choose one of the
          available genetics simulations to continue exploring.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-bold rounded-full transition-colors shadow-lg shadow-emerald-500/25"
          >
            <ArrowLeft className="w-4 h-4" />
            Browse All Scenarios
          </Link>

          <Link
            href="/lab/sickle-cell-hbb"
            className="inline-flex items-center gap-2 px-6 py-3 bg-slate-800/80 hover:bg-slate-700 text-white font-semibold rounded-full border border-slate-600 transition-colors"
          >
            <FlaskConical className="w-4 h-4 text-emerald-400" />
            Open Sickle Cell Lab
          </Link>
        </div>
      </main>
    </div>
  );
}
