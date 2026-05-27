'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface CodeBlockProps {
  code: string;
  language?: string;
  title?: string;
  className?: string;
  maxHeight?: string;
  showCopy?: boolean;
}

export function CodeBlock({
  code,
  language = 'json',
  title,
  className,
  maxHeight = '320px',
  showCopy = true,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={cn(
        'relative bg-[#0D0D0D] border border-white/10 rounded-xl overflow-hidden',
        className
      )}
    >
      {/* Header */}
      {(title || showCopy) && (
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/8 bg-[#111]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
            {title && (
              <span className="ml-2 text-xs text-[#666] font-mono">{title}</span>
            )}
          </div>
          {showCopy && (
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 text-xs text-[#666] hover:text-[#B0B0B0] transition-colors px-2 py-1 rounded hover:bg-white/5"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-[#00B894]" />
                  <span className="text-[#00B894]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Code */}
      <div
        className="overflow-auto"
        style={{ maxHeight }}
      >
        <pre className="p-4 text-sm font-mono leading-relaxed text-[#E6E6E6] whitespace-pre">
          <code className={`language-${language}`}>{code}</code>
        </pre>
      </div>
    </div>
  );
}

/** Inline monospace value with optional copy */
export function InlineCode({ children, className }: { children: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(children);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <span
      onClick={handleCopy}
      className={cn(
        'inline-flex items-center gap-1.5 font-mono text-xs bg-[#1A1A1A] border border-white/10 rounded px-2 py-0.5 text-[#A78BFA] cursor-pointer hover:bg-[#232323] transition-colors select-all',
        className
      )}
      title="Click to copy"
    >
      {children}
      {copied ? <Check className="w-3 h-3 text-[#00B894]" /> : <Copy className="w-3 h-3 opacity-40" />}
    </span>
  );
}
