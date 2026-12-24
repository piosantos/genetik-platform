import Link from 'next/link';
import { ArrowRight, Dna, FlaskConical, Sparkles } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 text-white">
      {/* Hero Section */}
      <div className="flex flex-col items-center justify-center min-h-screen px-6 text-center">
        {/* Logo */}
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 bg-emerald-500/20 rounded-2xl border border-emerald-500/30">
            <Dna className="w-10 h-10 text-emerald-400" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Genetik <span className="text-emerald-400">Platform</span>
          </h1>
        </div>

        <p className="text-lg md:text-xl text-slate-300 max-w-2xl mb-4">
          Explore the building blocks of life. Simulate DNA mutations,
          translate sequences into proteins, and visualize the impact of genetic changes in real-time.
        </p>

        <p className="text-sm text-slate-500 mb-12">
          Antigravity Edition v2.3
        </p>

        {/* CTA Button */}
        <Link
          href="/lab/sickle-cell-demo"
          className="group flex items-center gap-3 px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-bold text-lg rounded-full transition-all duration-300 shadow-lg shadow-emerald-500/30 hover:shadow-emerald-400/40 hover:scale-105"
        >
          <FlaskConical className="w-5 h-5" />
          Enter the Lab
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
        </Link>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20 max-w-4xl">
          <FeatureCard
            icon={<Dna className="w-6 h-6 text-emerald-400" />}
            title="DNA Translation"
            description="Convert nucleotide sequences into amino acid chains using the universal codon table."
          />
          <FeatureCard
            icon={<Sparkles className="w-6 h-6 text-yellow-400" />}
            title="Mutation Analysis"
            description="Detect Silent, Missense, Nonsense, and Frameshift mutations instantly."
          />
          <FeatureCard
            icon={<FlaskConical className="w-6 h-6 text-blue-400" />}
            title="Interactive Visualizer"
            description="Watch proteins change in real-time as you edit the DNA sequence."
          />
        </div>
      </div>

      {/* Footer */}
      <footer className="absolute bottom-0 w-full py-4 text-center text-slate-500 text-sm">
        Built with Next.js, Tailwind CSS, and Framer Motion
      </footer>
    </main>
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
