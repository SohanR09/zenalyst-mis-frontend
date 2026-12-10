import { memo, useEffect, useId, useRef, useState } from 'react';

// The diagram library is large, so it is downloaded only when the first diagram scrolls into view,
// and only once for the whole app. Each diagram renders once (memo + cached SVG by source text).
let mermaidPromise = null;
const svgCache = new Map();

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then(({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        fontFamily: 'Inter, system-ui, sans-serif',
        themeVariables: {
          primaryColor: '#eafaf2', primaryBorderColor: '#00a862', primaryTextColor: '#0b0b10',
          lineColor: '#64748b', secondaryColor: '#eef1fd', tertiaryColor: '#f8fafc', fontSize: '14px',
        },
        flowchart: { curve: 'basis', htmlLabels: true },
      });
      return mermaid;
    });
  }
  return mermaidPromise;
}

function Mermaid({ code }) {
  const box = useRef(null);
  const id = `m${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [svg, setSvg] = useState(() => svgCache.get(code) ?? null);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(null);

  // Wait until the diagram is near the viewport.
  useEffect(() => {
    if (svg || !box.current) return undefined;
    if (!('IntersectionObserver' in window)) { setVisible(true); return undefined; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setVisible(true); io.disconnect(); }
    }, { rootMargin: '300px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, [svg]);

  useEffect(() => {
    if (!visible || svg) return undefined;
    let alive = true;
    loadMermaid()
      .then((m) => m.render(id, code))
      .then(({ svg: out }) => { svgCache.set(code, out); if (alive) setSvg(out); })
      .catch((e) => { if (alive) setError(e); });
    return () => { alive = false; };
  }, [visible, svg, code, id]);

  // Size every diagram from its drawn size (some diagram types ask for width 100%, which shrinks their
  // text until it is unreadable); the frame scrolls sideways when a diagram is still wider than the page.
  const holder = useRef(null);
  useEffect(() => {
    const el = holder.current?.querySelector('svg');
    const w = el?.viewBox?.baseVal?.width;
    if (!el || !w) return;
    // Fit the page when possible, but never below 70% of the drawn size (text stays readable).
    const room = (holder.current.parentElement?.clientWidth ?? w) - 34;
    el.style.width = `${Math.round(Math.max(Math.min(w, room), w * 0.7))}px`;
    el.style.maxWidth = 'none';
    el.removeAttribute('height');
  }, [svg]);

  if (error) {
    return (
      <div className="my-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        The diagram could not be drawn.
        <pre className="mt-2 overflow-x-auto font-mono">{code}</pre>
      </div>
    );
  }
  return (
    <figure ref={box} className="my-5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-4">
      {svg
        // eslint-disable-next-line react/no-danger -- SVG produced by mermaid with securityLevel 'strict'
        // Natural size (readable text); wide diagrams scroll sideways instead of shrinking.
        ? <div ref={holder} className="mermaid-svg flex min-w-fit justify-center [&_svg]:h-auto" dangerouslySetInnerHTML={{ __html: svg }} />
        : <div className="flex h-48 animate-pulse items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-400">Drawing the diagram…</div>}
    </figure>
  );
}

export default memo(Mermaid);
