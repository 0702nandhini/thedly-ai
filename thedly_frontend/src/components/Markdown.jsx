import { Fragment, memo } from 'react';
import { Link } from 'react-router-dom';
import Rail from './Rail';
import { cx } from './ui';

/*
 * Small, safe Markdown renderer for AI answers (no HTML injection).
 * Supports headings, paragraphs, bold/italic, inline code, links, ordered/unordered lists
 * (one nesting level), tables, blockquotes, code fences and rules. Tolerates half-written
 * syntax, so it can render a reply while it is still streaming.
 */

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*)|(\[[^\]\n]+\]\([^)\s]+\))|(\*[^*\s][^*\n]*?\*)|(\b_[^_\s][^_\n]*?_\b)/g;

function inline(text, key = 'i') {
  const out = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [token] = m;
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<code key={k} className="rounded-md bg-peach/70 px-1.5 py-0.5 font-mono text-[0.85em] text-ember">{token.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k} className="font-semibold text-ink">{inline(token.slice(2, -2), k)}</strong>);
    else if (m[3]) {
      const [, label, href] = token.match(/^\[(.+)\]\((.+)\)$/);
      if (href.startsWith('/')) out.push(<Link key={k} to={href} className="font-medium text-coral underline decoration-coral/30 underline-offset-2 hover:decoration-coral">{label}</Link>);
      else if (/^https?:\/\//.test(href)) out.push(<a key={k} href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-coral underline decoration-coral/30 underline-offset-2 hover:decoration-coral">{label}</a>);
      else out.push(label);
    } else out.push(<em key={k}>{inline(token.slice(1, -1), k)}</em>);
    last = m.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const LIST_ITEM = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
const isNumbered = (m) => /\d/.test(m[2]);
const isTableRow = (l) => /^\s*\|.*\|\s*$/.test(l);
const isTableRule = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
/** A header row and the |---| line under it; the outer pipes are optional. */
const startsTable = (lines, i) => lines[i].includes('|') && lines[i + 1]?.includes('|') && isTableRule(lines[i + 1]);
const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

function parse(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    if (line.trim().startsWith('```')) {
      const body = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) body.push(lines[i]);
      i++;
      blocks.push({ type: 'code', text: body.join('\n') });
    } else if (/^#{1,6}\s/.test(line)) {
      const [, hashes, text] = line.match(/^(#{1,6})\s+(.*)$/);
      blocks.push({ type: 'heading', level: hashes.length, text });
      i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ type: 'rule' });
      i++;
    } else if (startsTable(lines, i)) {
      const head = cells(line);
      const rows = [];
      for (i += 2; i < lines.length && lines[i].includes('|'); i++) rows.push(cells(lines[i]));
      blocks.push({ type: 'table', head, rows });
    } else if (/^\s*>/.test(line)) {
      const body = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]); i++) body.push(lines[i].replace(/^\s*>\s?/, ''));
      blocks.push({ type: 'quote', text: body.join(' ') });
    } else if (LIST_ITEM.test(line)) {
      const first = line.match(LIST_ITEM);
      const ordered = isNumbered(first);
      const items = [];
      for (; i < lines.length; i++) {
        const m = lines[i].match(LIST_ITEM);
        if (!m) {
          // Continuation lines of the previous item (indented text), otherwise the list ends.
          if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) { items.at(-1).text += ` ${lines[i].trim()}`; continue; }
          if (!lines[i].trim() && LIST_ITEM.test(lines[i + 1] ?? '')) continue;
          break;
        }
        if (m[1].length >= 2 && items.length) items.at(-1).children.push(m[3]);
        else if (isNumbered(m) !== ordered) break; // bullets after numbers (or the reverse) are a new list
        else items.push({ text: m[3], children: [] });
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', items, start: ordered ? parseInt(first[2], 10) : 1 });
    } else {
      const body = [];
      for (; i < lines.length && lines[i].trim() && !LIST_ITEM.test(lines[i]) && !/^(#{1,6}\s|```|\s*>)/.test(lines[i]) && !isTableRow(lines[i]) && !startsTable(lines, i); i++) body.push(lines[i].trim());
      if (!body.length) { body.push(lines[i].trim()); i++; }
      blocks.push({ type: 'p', text: body.join(' ') });
    }
  }
  return blocks;
}

const HEADING = { 1: 'text-xl', 2: 'text-xl', 3: 'text-lg', 4: 'text-base', 5: 'text-base', 6: 'text-base' };

function Block({ block, k }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${Math.min(block.level + 1, 6)}`;
      return <Tag className={cx('font-display font-bold tracking-tight text-ink', HEADING[block.level])}>{inline(block.text, k)}</Tag>;
    }
    case 'code':
      return <pre className="whitespace-pre-wrap break-words rounded-2xl bg-ink p-4 font-mono text-[13px] leading-relaxed text-white/90"><code>{block.text}</code></pre>;
    case 'rule':
      return <hr className="border-line" />;
    case 'quote':
      return <blockquote className="rounded-r-2xl border-l-4 border-mint bg-sand px-4 py-2.5 text-ink/80">{inline(block.text, k)}</blockquote>;
    case 'table':
      return (
        <Rail className="overflow-hidden rounded-2xl border border-line bg-paper">
          <table className="w-full min-w-max shrink-0 text-left text-sm">
            <thead className="bg-sand text-[11px] font-bold uppercase tracking-wider text-muted">
              <tr>{block.head.map((h, j) => <th key={j} className="px-4 py-2.5">{inline(h, `${k}h${j}`)}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-t border-line">
                  {block.head.map((_, j) => <td key={j} className="px-4 py-2.5 align-top">{inline(row[j] ?? '', `${k}r${r}c${j}`)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Rail>
      );
    case 'ul':
    case 'ol': {
      const Tag = block.type;
      return (
        <Tag className="space-y-2">
          {block.items.map((item, j) => (
            <li key={j} className="flex gap-3">
              {block.type === 'ol'
                ? <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-peach font-mono text-[11px] font-bold text-ember">{block.start + j}</span>
                : <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-coral" />}
              <div className="min-w-0 flex-1">
                {inline(item.text, `${k}-${j}`)}
                {item.children.length > 0 && (
                  <ul className="mt-1.5 space-y-1.5">
                    {item.children.map((c, ci) => <li key={ci} className="flex gap-2.5 text-ink/75"><span className="mt-[0.6em] size-1 shrink-0 rounded-full bg-ink/40" />{inline(c, `${k}-${j}-${ci}`)}</li>)}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </Tag>
      );
    }
    default:
      return <p>{inline(block.text, k)}</p>;
  }
}

function Markdown({ text, streaming }) {
  const blocks = parse(text);
  return (
    <div className={cx('space-y-3.5 text-[15px] leading-7 text-ink/85', streaming && 'md-streaming')}>
      {blocks.map((b, i) => <Fragment key={i}><Block block={b} k={`b${i}`} /></Fragment>)}
    </div>
  );
}

export default memo(Markdown);

/** Plain text for copying (drops Markdown syntax). */
export const markdownToText = (md) => md
  .replace(/```[^\n]*\n?/g, '')
  .replace(/^\s*\|?\s*:?-{2,}.*$/gm, '')
  .replace(/\*\*([^*]+)\*\*/g, '$1')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/\n{3,}/g, '\n\n')
  .trim();
