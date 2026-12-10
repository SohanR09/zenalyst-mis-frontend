import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CircleAlert, Info, RotateCw, WandSparkles } from 'lucide-react';
import { api, exportUrl } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/useApi.js';
import { useAppState, useQueryParam } from '../lib/state.jsx';
import { amount, dateLabel, dateTimeLabel, int, monthLabel } from '../lib/format.js';
import { ActiveFilter, Card, DataTable, DownloadButton, Empty, ErrorState, Hint, LoadingBlock, PageHeader, Pagination, RecordLink, Segmented, Select } from '../components/ui.jsx';

const LIMIT = 25;
const SECTIONS = [
  { value: 'category', label: 'Category' },
  { value: 'reference', label: 'Reference' },
  { value: 'flags', label: 'Flags' },
  { value: 'text', label: 'Rules file' },
];

// ---- readable rule text (same wording as rules_review.md) ----
function condText(c) {
  if (!c || c === true) return 'always';
  if (c.all) return c.all.map((x) => (x.any ? condText(x) : x.all ? `(${condText(x)})` : condText(x))).join(' AND ');
  if (c.any) return `(${c.any.map((x) => (x.all ? `(${condText(x)})` : condText(x))).join(' OR ')})`;
  if (c.not) return `NOT (${condText(c.not)})`;
  const v = c.value === undefined ? '' : ` ${Array.isArray(c.value) ? `[${c.value.join(', ')}]` : JSON.stringify(c.value)}`;
  return `${c.field} ${c.op.replace(/_/g, ' ')}${v}`;
}
function valueText(v) {
  if (v == null) return '—';
  if (typeof v !== 'object') return JSON.stringify(v);
  const t = v.transform?.length ? ` (${v.transform.join(', ')})` : '';
  if ('const' in v) return `"${v.const}"`;
  if (v.field) return `${v.field}${v.pick === 'join' ? ` (all, "${v.join ?? ';'}")` : v.pick === 'last' ? ' (last)' : ''}${t}`;
  if (v.extract) return `from ${v.extract.field}: /${v.extract.pattern}/${t}`;
  if (v.match_party_reference) return `party's bill with the number in ${v.match_party_reference.numbers_from ?? 'trailing_numbers'}${t}`;
  if (v.map) return `${v.map.field} → ${Object.entries(v.map.cases ?? {}).map(([k, x]) => `${k}: ${x}`).join(', ')}${v.map.default != null ? `, else ${valueText(v.map.default)}` : ''}`;
  if (v.template) return `"${v.template}"`;
  if (v.first_of) return v.first_of.map(valueText).join(', else ');
  return JSON.stringify(v);
}

const SEVERITY = {
  error: { icon: CircleAlert, cls: 'border-rose-200 bg-rose-50 text-rose-800', label: 'Not applied' },
  warning: { icon: AlertTriangle, cls: 'border-amber-200 bg-amber-50 text-amber-900', label: 'Check' },
  info: { icon: Info, cls: 'border-slate-200 bg-slate-50 text-slate-700', label: 'Note' },
};
const ISSUE_TITLE = {
  unclear_rule: 'Unclear or contradictory rule',
  unsupported_rule: 'Rule the engine cannot express',
  conflict: 'Two rules give different values',
  unresolved_value: 'Value could not be worked out',
  unused_rule: 'Rule matched nothing',
};

/** A small rule id chip; hovering shows the sentence it came from. */
function RuleChip({ id, text }) {
  if (!id) return null;
  return <span title={text || id} className="ml-1.5 inline-flex cursor-help items-center rounded border border-slate-200 bg-slate-50 px-1 font-mono text-[10px] font-semibold text-slate-500">{id}</span>;
}

function RulesTable({ section, rules }) {
  if (section === 'text') {
    return <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap p-4 font-mono text-xs leading-relaxed text-slate-700">{rules.rules_text || 'The rule set was loaded from a compiled file; no rules text was stored.'}</pre>;
  }
  const c = rules.compiled;
  const rows = section === 'flags'
    ? (c.flags ?? []).map((f) => ({ id: f.id, when: condText(f.when), gives: f.flag, text: f.text }))
    : [
      ...(c[section]?.rules ?? []).map((r) => ({ id: r.id, when: condText(r.when), gives: valueText(r.value), text: r.text, otherwise: r.otherwise })),
      ...(c[section]?.default ? [{ id: c[section].default.id ?? 'default', when: 'anything else', gives: valueText(c[section].default.value ?? c[section].default), text: c[section].default.text }] : []),
    ];
  return (
    <DataTable rows={rows} rowKey={(r) => r.id} empty={<Empty title="No rules in this section" />}
      columns={[
        { key: 'id', header: 'Rule', render: (r) => <span className="font-mono text-xs font-semibold">{r.id}</span> },
        { key: 'when', header: 'When', render: (r) => <span className="font-mono text-xs leading-relaxed text-slate-700">{r.otherwise && <span className="mr-1 rounded bg-slate-100 px-1 text-[10px] font-semibold uppercase text-slate-500">otherwise</span>}{r.when}</span> },
        { key: 'gives', header: section === 'flags' ? 'Adds flag' : 'Gives', render: (r) => <span className="font-medium">{r.gives}</span> },
        { key: 'text', header: 'From the rules', render: (r) => <span className="text-xs text-slate-500">{r.text}</span> },
      ]} />
  );
}

export default function Rules() {
  const { month } = useAppState();
  const rules = useApi(() => api.rules(), []);
  const summary = useApi(() => api.standardSummary().catch(() => null), []);
  const [section, setSection] = useState('category');
  const [source, setSource] = useQueryParam('source');
  const [category, setCategory] = useQueryParam('category');
  const [flag, setFlag] = useQueryParam('flag');
  const [period, setPeriod] = useQueryParam('period', 'all');
  const [page, setPage] = useQueryParam('page', '1');
  const [, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const recs = useApi(() => api.standardRecords({ source, category, flag, search: term, month: period === 'month' ? month : undefined, page, limit: LIMIT }),
    [source, category, flag, term, period, month, page]);

  const ruleText = useMemo(() => {
    const c = rules.data?.compiled;
    if (!c) return {};
    const all = [...(c.category?.rules ?? []), ...(c.reference?.rules ?? []), ...(c.flags ?? []), c.category?.default, c.reference?.default].filter(Boolean);
    return Object.fromEntries(all.map((r) => [r.id ?? 'default', r.text ?? '']));
  }, [rules.data]);

  const refresh = () => { rules.reload(); summary.reload(); recs.reload(); };
  const header = (
    <PageHeader title="Rule engine"
      subtitle="Bonus: the finance team's rules, written in plain English, are compiled once by an LLM into the rule set below and then applied in plain code to every SAP invoice, Tally voucher and bank line. Each value says which rule produced it."
      actions={<button type="button" className="btn" onClick={refresh}><RotateCw className="h-4 w-4" />Refresh</button>} />
  );

  if (rules.error?.status === 404) {
    return (
      <div>
        {header}
        <Empty title="No rules applied yet"
          hint={<>Start a run with rules from <Link className="text-sap hover:underline" to="/runs">Runs &amp; data quality</Link>, or run <code className="font-mono">run --input data --output output --rules data/bonus/rules_sample.md</code> in the backend.</>} />
      </div>
    );
  }
  if (rules.error && !rules.data) return <div>{header}<ErrorState error={rules.error} onRetry={rules.reload} /></div>;
  if (!rules.data) return <div>{header}<LoadingBlock className="h-80" label="Loading the rule set…" /></div>;

  const r = rules.data;
  const issues = r.issues ?? [];
  const toCheck = issues.filter((i) => i.severity !== 'info');
  const s = summary.data;
  const categories = Object.keys(s?.by_category ?? {});
  const flags = Object.keys(s?.by_flag ?? {});
  // One URL update: React Router does not queue several setSearchParams calls in the same click.
  const clearAll = () => setParams((prev) => {
    const p = new URLSearchParams(prev);
    for (const k of ['category', 'flag', 'source', 'page']) p.delete(k);
    return p;
  }, { replace: true });
  const activeLabel = [category && `Category: ${category}`, flag && `Flag: ${flag}`, source && `Source: ${source.toUpperCase()}`].filter(Boolean).join(' · ');

  return (
    <div className={rules.loading ? 'opacity-70 transition-opacity' : ''}>
      {header}

      <section aria-label="Rule set" className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500"><WandSparkles className="h-4 w-4 text-sap" aria-hidden="true" />Rules file</div>
          <div className="mt-1 truncate font-mono text-[15px] font-semibold" title={r.rules_file}>{r.rules_file ?? '—'}</div>
          <div className="mt-1 text-xs text-slate-500">Compiled by {r.model ?? '—'} · #{String(r.rules_hash).slice(0, 8)}</div>
        </div>
        <div className="card p-4">
          <div className="text-sm text-slate-500">Standard records</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums">{int(Object.values(s?.by_source ?? {}).reduce((a, b) => a + b, 0))}</div>
          <div className="mt-1 text-xs text-slate-500">{['sap', 'tally', 'bank'].map((k) => `${k.toUpperCase()} ${int(s?.by_source?.[k] ?? 0)}`).join(' · ')}</div>
        </div>
        <div className="card p-4">
          <div className="text-sm text-slate-500">Issues to check</div>
          <div className={`mt-1 font-display text-2xl font-bold tabular-nums ${toCheck.length ? 'text-amber-700' : 'text-brand-dark'}`}>{int(toCheck.length)}</div>
          <div className="mt-1 text-xs text-slate-500">{int(issues.length - toCheck.length)} more notes below</div>
        </div>
        <div className="card p-4">
          <div className="text-sm text-slate-500">Last applied</div>
          <div className="mt-1 text-[15px] font-semibold">{r.last_applied_at ? dateTimeLabel(r.last_applied_at) : '—'}</div>
          <div className="mt-1 text-xs text-slate-500">Compiled {r.created_at ? dateTimeLabel(r.created_at) : '—'}; reused until the rules file changes</div>
        </div>
      </section>

      {issues.length > 0 && (
        <Card title={`Flagged instead of guessed (${issues.length})`} subtitle="What the LLM found unclear, and what applying the rules to the data showed. Records always get the first matching rule; these are the cases a person should confirm." className="mb-4">
          <ul className="space-y-2">
            {issues.map((i, n) => {
              const sev = SEVERITY[i.severity] ?? SEVERITY.info;
              const Icon = sev.icon;
              return (
                <li key={n} className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${sev.cls}`}>
                  <Icon className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-medium">
                      {ISSUE_TITLE[i.type] ?? i.type}
                      {(i.rules ?? []).map((id) => <RuleChip key={id} id={id} text={ruleText[id]} />)}
                      {i.records ? <span className="ml-2 text-xs font-normal opacity-80">{int(i.records)} record{i.records === 1 ? '' : 's'}</span> : null}
                    </div>
                    <p className="mt-0.5 break-words">{i.message}</p>
                    {i.text && <p className="mt-1 text-xs italic opacity-80">Rule: “{i.text}”</p>}
                    {i.examples?.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        {i.examples.map((k) => { const [src, ...rest] = k.split(':'); return <RecordLink key={k} source={src} id={rest.join(':')} />; })}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card title="Compiled rule set" subtitle="Rules apply top to bottom: for category and reference the first match wins; every matching flag is added. This is what a person reviews before the rules are trusted."
        bodyClass="p-0" className="mb-4"
        actions={<Segmented label="Section" value={section} onChange={setSection} options={SECTIONS} />}>
        <RulesTable section={section} rules={r} />
      </Card>

      <Hint>Click a category or flag to filter. Hover a rule id (C2, R3…) to see the sentence it came from; click any ID to trace the record.</Hint>
      {s && (
        <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Filter by category or flag">
          {categories.map((c) => (
            <button key={c} type="button" onClick={() => setCategory(category === c ? '' : c)} aria-pressed={category === c}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${category === c ? 'border-ink bg-ink text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'}`}>
              {c} <span className="opacity-60">{int(s.by_category[c])}</span>
            </button>
          ))}
          {flags.map((f) => (
            <button key={f} type="button" onClick={() => setFlag(flag === f ? '' : f)} aria-pressed={flag === f}
              className={`rounded-full border px-3 py-1 font-mono text-xs transition ${flag === f ? 'border-amber-700 bg-amber-700 text-white' : 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-400'}`}>
              {f} <span className="opacity-60">{int(s.by_flag[f])}</span>
            </button>
          ))}
        </div>
      )}

      <Card bodyClass="p-0"
        title={<span className="flex flex-wrap items-center gap-2">{`${int(recs.data?.total ?? 0)} standard records`}{activeLabel && <ActiveFilter label={activeLabel} onClear={clearAll} />}</span>}
        subtitle="standard_records.csv: one row per SAP invoice, Tally voucher and bank line"
        actions={(
          <div className="flex flex-wrap items-end gap-2">
            <Segmented label="Period" value={period} onChange={setPeriod} options={[{ value: 'all', label: 'All months' }, { value: 'month', label: monthLabel(month, 'short') || 'This month' }]} />
            <Select id="std-source" value={source} onChange={setSource} options={[{ value: '', label: 'All sources' }, { value: 'sap', label: 'SAP' }, { value: 'tally', label: 'Tally' }, { value: 'bank', label: 'Bank' }]} />
            <input className="input w-52" placeholder="ID, reference or party" value={search} onChange={(e) => { setSearch(e.target.value); setPage('1'); }} aria-label="Search standard records" />
          </div>
        )}>
        <DataTable rows={recs.data?.items} loading={recs.loading} error={recs.error} onRetry={recs.reload} rowKey={(x) => `${x.source}:${x.source_id}`}
          empty={<Empty title="No records match" hint="Clear a filter to see more." />}
          columns={[
            { key: 'id', header: 'Record', render: (x) => <RecordLink source={x.source} id={x.source_id} /> },
            { key: 'date', header: 'Date', render: (x) => <span className="whitespace-nowrap">{dateLabel(x.txn_date)}</span> },
            { key: 'party', header: 'Party', render: (x) => <span className="font-mono text-xs">{x.party_id ?? <span className="text-slate-400">—</span>}</span> },
            { key: 'dir', header: 'Dir', render: (x) => <span className={`text-xs font-medium ${x.direction === 'in' ? 'text-brand-dark' : 'text-rose-700'}`}>{x.direction}</span> },
            { key: 'amt', header: 'Amount', num: true, render: (x) => amount(x.amount) },
            { key: 'cat', header: 'Category', render: (x) => <span className="whitespace-nowrap">{x.category ?? <span className="text-slate-400">—</span>}<RuleChip id={x.rule_trace?.category} text={ruleText[x.rule_trace?.category]} /></span> },
            { key: 'ref', header: 'Reference', render: (x) => (
              <span className="whitespace-nowrap font-mono text-xs">
                {x.reference ?? <span className="text-slate-400" title={x.rule_trace?.reference_note ?? ''}>{x.rule_trace?.reference_note ? 'blank ⓘ' : '—'}</span>}
                <RuleChip id={x.rule_trace?.reference} text={ruleText[x.rule_trace?.reference]} />
              </span>
            ) },
            { key: 'flags', header: 'Flags', render: (x) => (
              <span className="flex flex-wrap gap-1">
                {(x.flags ? x.flags.split(';') : []).map((f) => (
                  <span key={f} title={ruleText[x.rule_trace?.flags?.[f]] ?? ''} className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] text-amber-800">{f}</span>
                ))}
              </span>
            ) },
          ]} />
        {recs.data && <Pagination page={Number(page)} limit={LIMIT} total={recs.data.total} onPage={(p) => setPage(String(p))} />}
      </Card>

      <section aria-labelledby="rules-dl" className="card mt-4 p-4">
        <h2 id="rules-dl" className="mb-1 text-base font-semibold">Download the rule engine output</h2>
        <p className="mb-3 text-xs text-slate-500">Click a file to save it. Built from the database, so it matches this page exactly.</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <DownloadButton file="standard_records.csv" href={exportUrl('standard_records.csv')} caption="Every record in the standard format" />
          <DownloadButton file="rules_review.md" href={exportUrl('rules_review.md')} caption="The rules as a readable table, with issues" />
          <DownloadButton file="rules_compiled.json" href={exportUrl('rules_compiled.json')} caption="The rule set exactly as applied" />
        </div>
      </section>
    </div>
  );
}
