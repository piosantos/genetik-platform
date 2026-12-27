'use client';

import { ChangeEvent, useId, useMemo, useRef } from 'react';
import { RotateCcw, AlertTriangle } from 'lucide-react';
import { MAX_DNA_LENGTH, normalize, sanitizeDnaInput } from '@/core/genetik-engine';
import { cn } from '@/lib/utils';

interface DNAEditorProps {
  value: string;
  wildTypeDna: string;
  onChange: (value: string) => void;
  onReset: () => void;
  wasTruncated?: boolean;
  className?: string;
}

export function DNAEditor({
  value,
  wildTypeDna,
  onChange,
  onReset,
  wasTruncated = false,
  className,
}: DNAEditorProps) {
  const editorId = useId();
  const counterId = useId();
  const validationId = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const normalizedWildType = useMemo(() => normalize(wildTypeDna), [wildTypeDna]);
  const ntCount = value.length;
  const codonCount = Math.floor(ntCount / 3);
  const isWildType = value === normalizedWildType;
  const isSubCodon = ntCount < 3;

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const rawValue = e.target.value;
    const rawCaret = e.target.selectionStart ?? rawValue.length;
    const nextCaret = sanitizeDnaInput(rawValue.slice(0, rawCaret), {
      convertUtoT: false,
      maxLength: MAX_DNA_LENGTH,
    }).dna.length;

    onChange(rawValue);
    requestAnimationFrame(() => {
      textareaRef.current?.setSelectionRange(nextCaret, nextCaret);
    });
  };

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={editorId}
          className="text-sm font-semibold text-slate-600 uppercase tracking-wider"
        >
          DNA Sequence Editor
        </label>

        <div className="flex items-center gap-3">
          <span id={counterId} className="text-xs font-mono text-slate-500">
            {ntCount} nt · {codonCount} {codonCount === 1 ? 'codon' : 'codons'}
          </span>
          <button
            type="button"
            onClick={onReset}
            disabled={isWildType}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset DNA
          </button>
        </div>
      </div>

      {wasTruncated && (
        <div
          role="status"
          className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>Sequence truncated to 3,000 nucleotides</span>
        </div>
      )}

      {isSubCodon && (
        <p
          id={validationId}
          role="status"
          className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"
        >
          Enter at least 3 valid DNA nucleotides (A, T, C, G) to form 1 complete codon.
        </p>
      )}

      <textarea
        ref={textareaRef}
        id={editorId}
        value={value}
        onChange={handleChange}
        aria-invalid={isSubCodon}
        aria-describedby={isSubCodon ? `${counterId} ${validationId}` : counterId}
        className="w-full flex-1 min-h-[240px] p-4 font-mono text-base md:text-lg leading-relaxed bg-slate-100 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y shadow-inner break-all"
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        placeholder="Enter DNA sequence (e.g. ATGC...)"
      />
    </div>
  );
}
