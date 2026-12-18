import { Check, Copy } from 'lucide-react';
import React, { useState } from 'react';

interface MessageContentProps {
  content: string;
  isUser?: boolean;
}

interface ContentSegment {
  type: 'text' | 'code';
  content: string;
  language?: string;
}

function splitCodeBlocks(raw: string): ContentSegment[] {
  const segments: ContentSegment[] = [];
  const regex = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: raw.slice(lastIndex, match.index),
      });
    }
    segments.push({
      type: 'code',
      language: match[1] || 'code',
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < raw.length) {
    segments.push({
      type: 'text',
      content: raw.slice(lastIndex),
    });
  }

  return segments;
}

function renderInlineFormatting(line: string, isUser: boolean): React.ReactNode[] {
  const tokens = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return (
        <code
          key={idx}
          className={`font-mono text-[0.875em] px-1.5 py-0.5 rounded ${
            isUser
              ? 'bg-white/15 text-white dark:bg-slate-200 dark:text-[#0A0B10]'
              : 'bg-slate-200/80 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100'
          }`}
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      return (
        <strong key={idx} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-900 dark:bg-zinc-950 text-slate-100">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800 bg-slate-950/60 text-xs text-slate-400">
        <span className="font-mono">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 min-h-[32px] px-2 rounded-md text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          aria-label="Copy code"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[13px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MessageContent({ content, isUser = false }: MessageContentProps) {
  const segments = splitCodeBlocks(content);

  return (
    <div className="space-y-2 text-[15px] leading-relaxed break-words">
      {segments.map((segment, segIdx) => {
        if (segment.type === 'code') {
          return (
            <CodeBlock
              key={segIdx}
              code={segment.content}
              language={segment.language || 'code'}
            />
          );
        }

        const lines = segment.content.split('\n');
        return (
          <div key={segIdx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              if (!line.trim()) {
                return <div key={lineIdx} className="h-1" />;
              }

              const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
              if (bulletMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="select-none opacity-60 mt-0.5">•</span>
                    <span className="flex-1">{renderInlineFormatting(bulletMatch[1], isUser)}</span>
                  </div>
                );
              }

              const numMatch = line.match(/^\s*(\d+\.)\s+(.*)$/);
              if (numMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="select-none font-mono text-xs opacity-70 mt-1 tabular-nums">
                      {numMatch[1]}
                    </span>
                    <span className="flex-1">{renderInlineFormatting(numMatch[2], isUser)}</span>
                  </div>
                );
              }

              return <p key={lineIdx}>{renderInlineFormatting(line, isUser)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
