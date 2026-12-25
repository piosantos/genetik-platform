import Link from 'next/link';
import { ArrowRight, Dna, FlaskConical, Sparkles } from 'lucide-react';
import { SCENARIOS } from '@/data/scenarios';
import { APP_VERSION } from '@/lib/version';

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 text-white">
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
        {/* Logo */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-emerald-500/20 rounded-2xl border border-emerald-500/30">
            <Dna className="w-10 h-10 text-emerald-400" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Genetik <span className="text-emerald-400">Platform</span>
          </h1>
        </div>

        <p className="text-lg md:text-xl text-slate-300 max-w-2xl mb-3">
          Explore the building blocks of life. Simulate DNA mutations,
          translate sequences into proteins, and visualize the impact of genetic changes in real-time.
        </p>

        <p className="text-sm font-mono text-slate-400 mb-10">
          {APP_VERSION}
        </p>

        {/* Primary CTA Button */}
        <Link
          href="/lab/sickle-cell-hbb"
          className="group inline-flex items-center gap-3 px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-bold text-lg rounded-full transition-all duration-300 shadow-lg shadow-emerald-500/30 hover:shadow-emerald-400/40 hover:scale-105"
        >
          <FlaskConical className="w-5 h-5" />
          Enter the Lab
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
        </Link>

        {/* Lab Scenarios Catalog */}
        <section className="w-full max-w-5xl mt-16 text-left">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl md:text-2xl font-bold text-white">
              Lab Scenarios
            </h2>
            <span className="text-xs font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full">
              {SCENARIOS.length} Interactive Modules
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SCENARIOS.map((scenario) => (
              <Link
                key={scenario.id}
                href={`/lab/${scenario.id}`}
                className="group flex flex-col justify-between p-5 bg-slate-800/60 border border-slate-700/70 rounded-2xl backdrop-blur-sm hover:border-emerald-400/60 hover:bg-slate-800/90 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-mono font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                      {scenario.geneSymbol}
                    </span>
                    <span className="text-xs font-medium text-slate-300 bg-slate-700/80 px-2.5 py-0.5 rounded-full">
                      {scenario.goal.type}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white group-hover:text-emerald-300 transition-colors mb-2">
                    {scenario.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {scenario.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-700/60 flex items-center justify-between text-xs font-semibold text-emerald-400">
                  <span>Open Lab</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16 max-w-5xl w-full">
          <FeatureCard
            icon={<Dna className="w-6 h-6 text-emerald-400" />}
            title="DNA Translation"
            description="Convert nucleotide sequences into amino acid chains using the universal codon table with stop-codon termination."
          />
          <FeatureCard
            icon={<Sparkles className="w-6 h-6 text-yellow-400" />}
            title="Alignment-Aware Analysis"
            description="Detect Silent, Missense, Nonsense, Nonstop, In-Frame Indel, and Frameshift mutations accurately."
          />
          <FeatureCard
            icon={<FlaskConical className="w-6 h-6 text-blue-400" />}
            title="Interactive Visualizer"
            description="Inspect codons, mRNA triplets, amino acid polarity shifts, and polypeptide truncation in real time."
          />
        </div>
      </main>

      {/* Normal-flow Footer */}
      <footer className="w-full py-6 px-6 border-t border-slate-800/80 text-center text-slate-400 text-xs space-y-1">
        <p>Built with Next.js, Tailwind CSS, and Framer Motion</p>
        <p className="text-slate-500">
          Educational simulator only. Not intended for clinical genetic counseling, medical diagnosis, or treatment decisions.
        </p>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="p-6 bg-slate-800/50 border border-slate-700/50 rounded-2xl backdrop-blur-sm text-left hover:border-emerald-500/30 transition-colors">
      <div className="mb-3">{icon}</div>
      <h3 className="font-semibold text-white mb-1">{title}</h3>
      <p className="text-sm text-slate-400">{description}</p>
    </div>
  );
}
