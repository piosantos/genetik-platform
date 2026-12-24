import { LabWrapper } from '@/components/lab/LabWrapper';

// Local scenario catalog - expand this with additional scenarios as needed
async function getScenario(id: string) {
    return {
        id,
        title: 'Case Study: Sickle Cell Anemia',
        wildTypeDna: 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGG',
        goalType: 'Missense',
        popups: {},
        description: 'Investigate the HBB gene. Introduce a single point mutation to simulate the sickle cell phenotype.'
    };
}

export default async function LabPage({ params }: { params: { id: string } }) {
    const scenario = await getScenario(params.id);

    return (
        <main className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
            <div className="max-w-7xl mx-auto">
                <header className="mb-8 flex items-center justify-between">
                    <div className="text-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
                        Genetik Platform <span className="text-xs text-emerald-400 font-bold ml-1">v2.4 Diamond</span>
                    </div>
                    <div className="text-sm text-slate-500">
                        Session ID: {params.id.slice(0, 8)}...
                    </div>
                </header>

                <LabWrapper scenario={scenario} />
            </div>
        </main>
    );
}
