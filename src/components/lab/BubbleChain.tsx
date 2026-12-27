'use client';

import { useState } from 'react';
import { AminoAcid } from '@/core/genetik-engine';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface BubbleChainProps {
  chain: AminoAcid[];
  chainId?: string;
  mutatedCodons?: Set<number>;
  truncatedCodonCount?: number;
}

export function BubbleChain({
  chain,
  chainId = 'chain',
  mutatedCodons,
  truncatedCodonCount = 0,
}: BubbleChainProps) {
  const visible = chain.slice(0, 60); // Perf Cap
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const selectedAA =
    selectedIndex !== null && selectedIndex < visible.length
      ? visible[selectedIndex]
      : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 p-4 bg-slate-900/50 rounded-xl min-h-[100px]">
        <AnimatePresence mode="popLayout">
          {visible.map((aa, idx) => {
            const isMutated = mutatedCodons?.has(aa.codonIndex1Based) ?? false;
            const isSelected = selectedIndex === idx;

            return (
              <motion.button
                key={aa.codonIndex1Based}
                id={`bubbleChain-${chainId}-codon-${aa.codonIndex1Based}`}
                type="button"
                layout
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                onClick={() => setSelectedIndex(idx)}
                onFocus={() => setSelectedIndex(idx)}
                onMouseEnter={() => setSelectedIndex(idx)}
                aria-pressed={isSelected}
                aria-label={`Codon ${aa.codonIndex1Based}: DNA ${aa.codon}, mRNA ${aa.mrnaCodon}, ${aa.name} (${aa.code3}), ${aa.chemicalClass}${isMutated ? ', mutated' : ''}`}
                className={cn(
                  'relative flex items-center justify-center w-10 h-10 font-bold text-white shadow-lg select-none transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900',
                  aa.code === 'M'
                    ? 'bg-emerald-500 rounded-full'
                    : aa.code === '_'
                      ? 'bg-rose-500 rounded-md'
                      : 'bg-slate-700 rounded-full',
                  isMutated && 'ring-2 ring-amber-400 ring-offset-2 ring-offset-slate-900',
                  isSelected && 'scale-110'
                )}
              >
                <span>{aa.code}</span>
                {isMutated && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-slate-950 shadow"
                  >
                    *
                  </span>
                )}
              </motion.button>
            );
          })}
        </AnimatePresence>

        {chain.length === 0 && (
          <div className="text-xs text-slate-400 self-center">
            No complete codons translated yet.
          </div>
        )}

        {chain.length > 60 && (
          <div className="text-xs text-slate-400 w-full text-center mt-2">
            ...and {chain.length - 60} more
          </div>
        )}
      </div>

      {selectedAA && (
        <div
          aria-live="polite"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 rounded-lg bg-slate-900/80 border border-slate-700 text-xs text-slate-200 font-mono"
        >
          <span className="font-semibold text-emerald-300">
            Codon {selectedAA.codonIndex1Based}
          </span>
          <span className="text-slate-500">·</span>
          <span>
            {selectedAA.codon} &rarr; {selectedAA.mrnaCodon}
          </span>
          <span className="text-slate-500">·</span>
          <span className="font-sans font-medium text-white">
            {selectedAA.name} ({selectedAA.code3})
          </span>
          <span className="text-slate-500">·</span>
          <span className="font-sans capitalize text-slate-300">
            {selectedAA.chemicalClass}
          </span>
        </div>
      )}

      {truncatedCodonCount > 0 && (
        <div
          role="status"
          className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200"
        >
          Translation halted at stop codon — {truncatedCodonCount} downstream{' '}
          {truncatedCodonCount === 1 ? 'codon' : 'codons'} untranslated
        </div>
      )}
    </div>
  );
}
