import { memo, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import GithubSlugger from 'github-slugger';
import { ChevronRight, NotebookText } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/useApi.js';
import { dateTimeLabel } from '../lib/format.js';
import { Empty, ErrorState, LoadingBlock } from '../components/ui.jsx';
import Markdown from '../components/docs/Markdown.jsx';

// Documents rarely change, so the list and each page are fetched once per visit and kept in memory:
// moving between documents is instant after the first view.
const cache = new Map();
const cached = (key, load) => {
  if (!cache.has(key)) cache.set(key, load().catch((e) => { cache.delete(key); throw e; }));
  return cache.get(key);
};

/** The h2 / h3 headings of a Markdown text, with the same ids rehype-slug gives them. */
function outline(markdown) {
  const slugger = new GithubSlugger();
  const out = [];
  let fence = false;
  for (const line of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    const m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (!m) continue;
    const text = m[2].replace(/`([^`]*)`/g, '$1').replace(/\*\*|__|\*|_/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
    const id = slugger.slug(text);
    if (m[1].length === 2 || m[1].length === 3) out.push({ id, text, level: m[1].length });
  }
  return out;
}

/** Highlights the heading currently at the top of the screen. */
function useActiveHeading(ids) {
  const [active, setActive] = useState(null);
  useEffect(() => {
    if (!ids.length || !('IntersectionObserver' in window)) return undefined;
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setActive(top.target.id);
    }, { rootMargin: '-80px 0px -70% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return active;
}

const Outline = memo(({ items, active }) => (
  <nav aria-label="On this page" className="text-sm">
    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">On this page</div>
    <ul className="space-y-1 border-l border-slate-200">
      {items.map((h) => (
        <li key={h.id}>
          <a href={`#${h.id}`}
            className={`-ml-px block border-l py-0.5 ${h.level === 3 ? 'pl-6 text-[13px]' : 'pl-3'} ${active === h.id ? 'border-brand font-medium text-ink' : 'border-transparent text-slate-500 hover:border-slate-400 hover:text-ink'}`}>
            {h.text}
          </a>
        </li>
      ))}
    </ul>
  </nav>
));

export default function Docs() {
  const { slug } = useParams();
  const { hash } = useLocation();
  const list = useApi(() => cached('list', () => api.docs()), []);
  const doc = useApi(() => (slug ? cached(`doc:${slug}`, () => api.doc(slug)) : Promise.resolve(null)), [slug]);
  const items = useMemo(() => (doc.data?.markdown ? outline(doc.data.markdown) : []), [doc.data]);
  const ids = useMemo(() => items.map((i) => i.id), [items]);
  const active = useActiveHeading(ids);

  // Open the section in the URL (#…) once the document is on screen; otherwise start at the top.
  useEffect(() => {
    if (!doc.data) return;
    const el = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (el) el.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [doc.data, hash]);

  if (!slug && list.data?.length) return <Navigate to={`/docs/${list.data[0].slug}`} replace />;
  if (list.error && !list.data) return <ErrorState error={list.error} onRetry={list.reload} />;
  if (list.data && !list.data.length) return <Empty title="No documentation yet" hint="Add Markdown files to the backend's docs/ folder and list them in docs/index.json." />;

  const docs = list.data ?? [];
  const current = docs.find((d) => d.slug === slug);

  return (
    <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)] 2xl:grid-cols-[200px_minmax(0,1fr)_220px]">
      <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400"><NotebookText className="h-4 w-4" aria-hidden="true" />Documentation</div>
        <nav aria-label="Documents" className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {docs.map((d) => (
            <Link key={d.slug} to={`/docs/${d.slug}`} title={d.description}
              className={`flex flex-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium ${d.slug === slug ? 'bg-ink text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'}`}>
              <span className="whitespace-nowrap">{d.title}</span>
              <ChevronRight className={`hidden h-4 w-4 flex-none lg:block ${d.slug === slug ? 'opacity-70' : 'opacity-0'}`} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </aside>

      <article className="card min-w-0 px-5 py-6 sm:px-8 sm:py-8">
        {doc.error && !doc.data ? <ErrorState error={doc.error} onRetry={doc.reload} />
          : !doc.data ? <LoadingBlock className="h-96" label="Loading the document…" />
            : (
              <div className={doc.loading ? 'opacity-60 transition-opacity' : ''}>
                {current?.description && <p className="mb-1 text-sm text-slate-500">{current.description}</p>}
                <Markdown text={doc.data.markdown} />
                {doc.data.updated && <p className="mt-10 border-t border-slate-100 pt-4 text-xs text-slate-400">Last updated {dateTimeLabel(doc.data.updated)} · served from the backend's docs/{doc.data.slug}.md</p>}
              </div>
            )}
      </article>

      {items.length > 2 && (
        <aside className="hidden 2xl:sticky 2xl:top-20 2xl:block 2xl:max-h-[calc(100vh-6rem)] 2xl:self-start 2xl:overflow-y-auto">
          <Outline items={items} active={active} />
        </aside>
      )}
    </div>
  );
}
