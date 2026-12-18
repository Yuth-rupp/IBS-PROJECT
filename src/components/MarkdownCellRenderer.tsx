import React from 'react';
import { sanitizeNotebookHtml, stripUnsafeHtmlToText } from '../lib/sanitizeHtml';

/**
 * Safe URL scheme validator — allows only http:, https:, mailto:, or relative # anchors.
 * Blocks javascript:, data:, vbscript:, etc.
 */
function sanitizeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed, 'https://pypath.local');
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeImageSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return trimmed;
  }
  return sanitizeHref(trimmed);
}

/**
 * Safely convert a DOMPurify-sanitized HTML fragment into React JSX nodes without dangerouslySetInnerHTML.
 */
function domNodeToReact(node: ChildNode, key: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const children = Array.from(el.childNodes).map((child, idx) =>
    domNodeToReact(child, `${key}-${idx}`)
  );

  switch (tag) {
    case 'br':
      return <br key={key} />;
    case 'hr':
      return <hr key={key} className="border-black/[0.08] dark:border-white/[0.1] my-2" />;
    case 'strong':
    case 'b':
      return (
        <strong key={key} className="font-bold text-black dark:text-white">
          {children}
        </strong>
      );
    case 'em':
    case 'i':
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case 'code':
      return (
        <code
          key={key}
          className="px-1.5 py-0.5 rounded-[6px] bg-black/[0.06] dark:bg-white/[0.1] font-mono text-[12px] text-[#B42318] dark:text-[#FF9F96]"
        >
          {children}
        </code>
      );
    case 'mark':
      return (
        <mark key={key} className="px-1 rounded bg-[#FFCC00]/35 text-black dark:text-white">
          {children}
        </mark>
      );
    case 'a': {
      const safeHref = sanitizeHref(el.getAttribute('href') || '');
      if (!safeHref) return <span key={key}>{children}</span>;
      return (
        <a
          key={key}
          href={safeHref}
          target={safeHref.startsWith('#') ? undefined : '_blank'}
          rel={safeHref.startsWith('#') ? undefined : 'noopener noreferrer'}
          className="text-[#007AFF] dark:text-[#64D2FF] underline underline-offset-2 font-medium break-words"
        >
          {children}
        </a>
      );
    }
    case 'img': {
      const safeSrc = sanitizeImageSrc(el.getAttribute('src') || '');
      if (!safeSrc) return null;
      return (
        <img
          key={key}
          src={safeSrc}
          alt={el.getAttribute('alt') || 'Notebook image'}
          className="max-w-full h-auto rounded-[12px] my-2 border border-black/10 dark:border-white/10"
        />
      );
    }
    case 'div': {
      const cls = (el.getAttribute('class') || '').toLowerCase();
      if (cls.includes('alert')) {
        const tone = cls.includes('danger') || cls.includes('error')
          ? 'bg-[#FF3B30]/10 border-[#FF3B30]/25 text-[#991B1B] dark:text-[#FF9494]'
          : cls.includes('warning')
          ? 'bg-[#FF9500]/12 border-[#FF9500]/30 text-[#9A5200] dark:text-[#FFD60A]'
          : cls.includes('success')
          ? 'bg-[#34C759]/12 border-[#34C759]/25 text-[#14532D] dark:text-[#A7F3D0]'
          : 'bg-[#007AFF]/10 border-[#007AFF]/25 text-[#004E9E] dark:text-[#99D6FF]';
        return (
          <div
            key={key}
            className={`rounded-[14px] px-3.5 py-2.5 border text-[13px] leading-relaxed khmer-text ${tone}`}
          >
            {children}
          </div>
        );
      }
      return (
        <div key={key} className="space-y-1.5 text-[13.5px] leading-relaxed khmer-text">
          {children}
        </div>
      );
    }
    case 'table':
      return (
        <div
          key={key}
          className="overflow-x-auto rounded-[12px] border border-black/[0.08] dark:border-white/[0.1]"
        >
          <table className="w-full text-left border-collapse text-[12px]">{children}</table>
        </div>
      );
    case 'thead':
      return (
        <thead key={key} className="bg-[#F2F2F7] dark:bg-[#2C2C2E] font-bold">
          {children}
        </thead>
      );
    case 'tbody':
      return <tbody key={key}>{children}</tbody>;
    case 'tr':
      return (
        <tr key={key} className="border-b border-black/[0.06] dark:border-white/[0.07]">
          {children}
        </tr>
      );
    case 'th':
      return (
        <th key={key} className="px-2.5 py-1.5 font-bold text-black dark:text-white">
          {children}
        </th>
      );
    case 'td':
      return (
        <td key={key} className="px-2.5 py-1.5 text-[#3A3A3C] dark:text-[#E5E5EA]">
          {children}
        </td>
      );
    case 'ul':
      return (
        <ul key={key} className="list-disc pl-5 space-y-1 text-[13.5px]">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className="list-decimal pl-5 space-y-1 text-[13.5px]">
          {children}
        </ol>
      );
    case 'li':
      return <li key={key}>{children}</li>;
    case 'p':
      return (
        <p key={key} className="text-[13.5px] leading-relaxed khmer-text">
          {children}
        </p>
      );
    case 'sub':
      return <sub key={key}>{children}</sub>;
    case 'sup':
      return <sup key={key}>{children}</sup>;
    default:
      return <span key={key}>{children}</span>;
  }
}

function renderSanitizedHtmlBlock(rawHtml: string, keyPrefix: string): React.ReactNode {
  const clean = sanitizeNotebookHtml(rawHtml);
  if (!clean.trim()) return null;
  if (typeof DOMParser === 'undefined') {
    return <p key={keyPrefix}>{stripUnsafeHtmlToText(clean)}</p>;
  }
  const doc = new DOMParser().parseFromString(clean, 'text/html');
  return (
    <div key={keyPrefix} className="space-y-1.5">
      {Array.from(doc.body.childNodes).map((n, idx) =>
        domNodeToReact(n, `${keyPrefix}-n-${idx}`)
      )}
    </div>
  );
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(!\[([^\]]*)\]\(([^)]+)\))|(\[([^\]]+)\]\(([^)]+)\))|(`([^`]+)`)|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      const alt = match[2] || 'Notebook image';
      const safeSrc = sanitizeImageSrc(match[3] || '');
      if (safeSrc) {
        nodes.push(
          <img
            key={key++}
            src={safeSrc}
            alt={alt}
            className="max-w-full h-auto rounded-[12px] my-2 border border-black/10 dark:border-white/10"
          />
        );
      } else {
        nodes.push(<span key={key++}>[{alt}]</span>);
      }
    } else if (match[4]) {
      const label = match[5];
      const safeHref = sanitizeHref(match[6] || '');
      if (safeHref) {
        nodes.push(
          <a
            key={key++}
            href={safeHref}
            target={safeHref.startsWith('#') ? undefined : '_blank'}
            rel={safeHref.startsWith('#') ? undefined : 'noopener noreferrer'}
            className="text-[#007AFF] dark:text-[#64D2FF] underline underline-offset-2 font-medium break-words"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(<span key={key++}>{label}</span>);
      }
    } else if (match[7]) {
      nodes.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded-[6px] bg-black/[0.06] dark:bg-white/[0.1] font-mono text-[12px] text-[#B42318] dark:text-[#FF9F96]"
        >
          {match[8]}
        </code>
      );
    } else if (match[9]) {
      nodes.push(
        <strong key={key++} className="font-bold text-black dark:text-white">
          {match[10]}
        </strong>
      );
    } else if (match[11]) {
      nodes.push(
        <em key={key++} className="italic">
          {match[12]}
        </em>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function renderMarkdownBlocks(markdown: string, keyPrefix = 'md'): React.ReactNode[] {
  const blocks: React.ReactNode[] = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Collapsible <details><summary>...</summary>...</details>
    if (/^<details[\s>]/i.test(trimmed)) {
      const innerLines: string[] = [];
      let summaryText = 'Details';
      i += 1;
      while (i < lines.length && !/^<\/details>/i.test(lines[i].trim())) {
        const current = lines[i].trim();
        const sumMatch = current.match(/^<summary>(.*?)<\/summary>$/i);
        if (sumMatch) {
          summaryText = stripUnsafeHtmlToText(sumMatch[1]) || 'Details';
        } else {
          innerLines.push(lines[i]);
        }
        i += 1;
      }
      if (i < lines.length) i += 1;

      blocks.push(
        <details
          key={`${keyPrefix}-det-${blockKey++}`}
          className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.08] px-3.5 py-2.5"
        >
          <summary className="cursor-pointer text-[13.5px] font-bold text-[#007AFF] dark:text-[#64D2FF] select-none">
            {summaryText}
          </summary>
          <div className="mt-2 space-y-2">
            {renderMarkdownBlocks(innerLines.join('\n'), `${keyPrefix}-detin-${blockKey}`)}
          </div>
        </details>
      );
      continue;
    }

    // HTML alert / table / rich HTML block — sanitized through DOMPurify before converting to React JSX
    if (/^<(div|table|p|blockquote|ul|ol|h[1-6]|img|a|span|strong|em|mark)\b/i.test(trimmed)) {
      const htmlLines: string[] = [line];
      const tagMatch = trimmed.match(/^<([a-z0-9]+)/i);
      const openTag = tagMatch ? tagMatch[1].toLowerCase() : '';
      const closeRegex = new RegExp(`</${openTag}>`, 'i');
      if (openTag && !closeRegex.test(trimmed) && openTag !== 'img') {
        i += 1;
        while (i < lines.length) {
          htmlLines.push(lines[i]);
          if (closeRegex.test(lines[i])) break;
          i += 1;
        }
      }
      i += 1;
      blocks.push(renderSanitizedHtmlBlock(htmlLines.join('\n'), `${keyPrefix}-html-${blockKey++}`));
      continue;
    }

    // Fenced code block ```
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre
          key={`${keyPrefix}-pre-${blockKey++}`}
          className="rounded-[14px] p-3 bg-[#111217] text-[#F2F2F7] font-mono text-[12px] leading-relaxed overflow-x-auto border border-white/[0.08]"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Headings H1-H4
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = stripUnsafeHtmlToText(headingMatch[2]);
      const headingClasses =
        level === 1
          ? 'text-[20px] font-extrabold tracking-tight text-black dark:text-white'
          : level === 2
          ? 'text-[16.5px] font-bold tracking-tight text-black dark:text-white pt-1'
          : level === 3
          ? 'text-[14.5px] font-bold text-black dark:text-white'
          : 'text-[13.5px] font-semibold text-[#3A3A3C] dark:text-[#E5E5EA]';
      blocks.push(
        <div key={`${keyPrefix}-h-${blockKey++}`} className={headingClasses}>
          {renderInlineMarkdown(text)}
        </div>
      );
      i += 1;
      continue;
    }

    // Blockquote >
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`${keyPrefix}-q-${blockKey++}`}
          className="pl-3.5 py-2 pr-3 rounded-r-[12px] border-l-[3px] border-[#007AFF] bg-[#007AFF]/[0.06] dark:bg-[#0A84FF]/10 text-[13px] text-[#3A3A3C] dark:text-[#E5E5EA] leading-relaxed khmer-text"
        >
          {renderInlineMarkdown(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul
          key={`${keyPrefix}-ul-${blockKey++}`}
          className="list-disc pl-5 space-y-1 text-[13.5px] text-[#3A3A3C] dark:text-[#E5E5EA] leading-relaxed"
        >
          {items.map((item, idx) => (
            <li key={idx} className="khmer-text">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol
          key={`${keyPrefix}-ol-${blockKey++}`}
          className="list-decimal pl-5 space-y-1 text-[13.5px] text-[#3A3A3C] dark:text-[#E5E5EA] leading-relaxed"
        >
          {items.map((item, idx) => (
            <li key={idx} className="khmer-text">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(
        <hr
          key={`${keyPrefix}-hr-${blockKey++}`}
          className="border-black/[0.08] dark:border-white/[0.1]"
        />
      );
      i += 1;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>|```|<details|<div|<table)/i.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    const rawPara = paraLines.join(' ');
    if (/<[a-z][\s\S]*>/i.test(rawPara)) {
      blocks.push(renderSanitizedHtmlBlock(rawPara, `${keyPrefix}-ip-${blockKey++}`));
    } else {
      blocks.push(
        <p
          key={`${keyPrefix}-p-${blockKey++}`}
          className="text-[13.5px] text-[#3A3A3C] dark:text-[#E5E5EA] leading-relaxed khmer-text"
        >
          {renderInlineMarkdown(rawPara)}
        </p>
      );
    }
  }

  return blocks;
}

export interface MarkdownHeading {
  cellId: string;
  level: number;
  text: string;
}

export function extractNotebookHeadings(
  cells: { id: string; cellType: string; source: string }[]
): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  for (const cell of cells) {
    if (cell.cellType !== 'markdown') continue;
    for (const line of cell.source.split('\n')) {
      const m = line.trim().match(/^(#{1,3})\s+(.+)$/);
      if (m) {
        headings.push({
          cellId: cell.id,
          level: m[1].length,
          text: stripUnsafeHtmlToText(m[2]).replace(/[`*_]/g, '').trim(),
        });
      }
    }
  }
  return headings;
}

interface MarkdownCellRendererProps {
  source: string;
}

export const MarkdownCellRenderer: React.FC<MarkdownCellRendererProps> = ({
  source,
}) => {
  if (!source.trim()) {
    return (
      <p className="text-[13px] italic text-[#8E8E93]">
        (Empty Markdown cell — tap Edit to write notes)
      </p>
    );
  }
  return <div className="space-y-2.5">{renderMarkdownBlocks(source)}</div>;
};
