'use client';

import { cn } from '@/lib/utils';

interface DNAEditorProps {
    value: string;
    onChange: (value: string) => void;
    className?: string;
}

export function DNAEditor({ value, onChange, className }: DNAEditorProps) {
    return (
        <div className={cn("flex flex-col gap-2 h-full", className)}>
            <label className="text-sm font-semibold text-slate-500 uppercase tracking-wider">DNA Sequence Editor</label>
            <textarea
                value={value}
                onChange={(e) => {
                    // Sanitize Input: Only allow A, T, C, G and whitespace
                    const sanitized = e.target.value.toUpperCase().replace(/[^ATCG\s]/g, '');
                    onChange(sanitized);
                }}
                className="w-full h-full p-4 font-mono text-lg bg-slate-100 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none shadow-inner"
                spellCheck={false}
                placeholder="Enter DNA sequence (e.g. ATGC...)"
            />
        </div>
    );
}
