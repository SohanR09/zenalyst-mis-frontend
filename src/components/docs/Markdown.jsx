import { lazy, memo, Suspense } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import { Link2 } from 'lucide-react';

// Markdown -> React elements styled like the rest of the dashboard (no raw Markdown is ever shown).
// Fenced ```mermaid blocks become diagrams; the diagram code is its own lazy chunk.
const Mermaid = lazy(() => import('./Mermaid.jsx'));

function Heading({ as: Tag, id, children, className }) {
  return (
    <Tag id={id} className={`group scroll-mt-24 ${className}`}>
      {children}
      {id && (
        <a href={`#${id}`} className="ml-2 inline-flex align-middle text-slate-300 opacity-0 transition group-hover:opacity-100 hover:text-sap" aria-label="Link to this section">
          <Link2 className="h-4 w-4" aria-hidden="true" />
        </a>
      )}
    </Tag>
  );
}

const components = {
  h1: ({ node, ...p }) => <Heading as="h1" className="mb-4 font-display text-3xl font-bold tracking-tight" {...p} />,
  h2: ({ node, ...p }) => <Heading as="h2" className="mb-3 mt-10 border-b border-slate-200 pb-2 font-display text-xl font-bold" {...p} />,
  h3: ({ node, ...p }) => <Heading as="h3" className="mb-2 mt-7 text-base font-semibold" {...p} />,
  h4: ({ node, ...p }) => <Heading as="h4" className="mb-2 mt-5 text-sm font-semibold uppercase tracking-wide text-slate-500" {...p} />,
  p: ({ node, ...p }) => <p className="my-3 leading-7 text-slate-700" {...p} />,
  ul: ({ node, ...p }) => <ul className="my-3 list-disc space-y-1.5 pl-6 text-slate-700 marker:text-slate-400" {...p} />,
  ol: ({ node, ...p }) => <ol className="my-3 list-decimal space-y-1.5 pl-6 text-slate-700 marker:text-slate-400" {...p} />,
  li: ({ node, ...p }) => <li className="leading-7" {...p} />,
  strong: ({ node, ...p }) => <strong className="font-semibold text-ink" {...p} />,
  a: ({ node, href = '', ...p }) => (/^https?:/.test(href)
    ? <a href={href} target="_blank" rel="noreferrer" className="font-medium text-sap underline-offset-2 hover:underline" {...p} />
    : <a href={href} className="font-medium text-sap underline-offset-2 hover:underline" {...p} />),
  blockquote: ({ node, ...p }) => <blockquote className="my-4 border-l-4 border-brand/40 bg-brand-soft/40 px-4 py-2 text-slate-700" {...p} />,
  hr: () => <hr className="my-8 border-slate-200" />,
  table: ({ node, ...p }) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full border-collapse text-left text-sm" {...p} />
    </div>
  ),
  thead: ({ node, ...p }) => <thead className="bg-slate-50" {...p} />,
  th: ({ node, ...p }) => <th className="whitespace-nowrap border-b border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500" {...p} />,
  td: ({ node, ...p }) => <td className="border-t border-slate-100 px-3 py-2 align-top text-slate-700" {...p} />,
  // Inline code. Fenced blocks are handled by `pre` below.
  code: ({ node, className, children, ...p }) => (
    <code className={className ?? 'rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-ink'} {...p}>{children}</code>
  ),
  pre: ({ node, children }) => {
    const child = Array.isArray(children) ? children[0] : children;
    const cls = child?.props?.className ?? '';
    const lang = cls.replace('language-', '');
    const text = String(child?.props?.children ?? '').replace(/\n$/, '');
    if (lang === 'mermaid') {
      return (
        <Suspense fallback={<div className="my-5 h-48 animate-pulse rounded-xl bg-slate-50" />}>
          <Mermaid code={text} />
        </Suspense>
      );
    }
    return (
      <div className="my-4 overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
        {lang && <div className="border-b border-slate-800 px-4 py-1.5 font-mono text-[11px] uppercase tracking-wide text-slate-400">{lang}</div>}
        <pre className="max-h-[520px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-100"><code>{text}</code></pre>
      </div>
    );
  },
};

const remarkPlugins = [remarkGfm];
const rehypePlugins = [rehypeSlug];

/** Renders a Markdown document. Memoised: re-renders only when the text changes. */
function Markdown({ text }) {
  return (
    <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
      {text}
    </ReactMarkdown>
  );
}

export default memo(Markdown);
