'use client';

import { AminoAcid } from '@/core/genetik-engine';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export function BubbleChain({ chain }: { chain: AminoAcid[] }) {
    const visible = chain.slice(0, 60); // Perf Cap

    return (
        <div className="flex flex-wrap gap-2 p-4 bg-slate-900/50 rounded-xl min-h-[100px]">
            <AnimatePresence mode="popLayout">
                {visible.map((aa) => (
                    <motion.div
                        key={`${aa.index}-${aa.codon}`} // Stable Identity
                        layout // <--- CRITICAL: Enables "slide to fill gap" physics
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                        className={cn(
                            'flex items-center justify-center w-10 h-10 font-bold text-white shadow-lg select-none',
                            aa.code === 'M' ? 'bg-emerald-500 rounded-full' :
                                aa.code === '_' ? 'bg-rose-500 rounded-md' : // Stop = Square
                                    aa.code === 'GAP' ? 'border-2 border-dashed border-slate-600 rounded-full' :
                                        'bg-slate-700 rounded-full'
                        )}
                        title={`Codon: ${aa.codon} | Amino: ${aa.name}`}
                    >
                        {aa.code}
                    </motion.div>
                ))}
            </AnimatePresence>
            {chain.length > 60 && <div className="text-xs text-slate-400 w-full text-center mt-2">...and {chain.length - 60} more</div>}
        </div>
    );
}
