import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { LabWrapper } from '@/components/lab/LabWrapper';
import { SCENARIOS, getScenarioById } from '@/data/scenarios';
import { APP_VERSION } from '@/lib/version';

export function generateStaticParams() {
  return SCENARIOS.map((scenario) => ({ id: scenario.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const scenario = getScenarioById(id);
  if (!scenario) {
    return {
      title: 'Scenario Not Found | Genetik Platform',
      description: 'The requested genetics lab scenario could not be found.',
    };
  }

  return {
    title: `${scenario.title} | Genetik Platform`,
    description: scenario.description,
  };
}

export default async function LabPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const scenario = getScenarioById(id);
  if (!scenario) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-600 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              All Scenarios
            </Link>
            <div className="text-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
              Genetik Platform{' '}
              <span className="text-xs text-emerald-500 font-bold ml-1">
                {APP_VERSION}
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
            Gene: {scenario.geneSymbol}
          </div>
        </header>

        <LabWrapper key={scenario.id} scenario={scenario} />
      </div>
    </main>
  );
}
