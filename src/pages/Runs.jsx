import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Play } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/useApi.js';
import { useAppState } from '../lib/state.jsx';
import { dateTimeLabel, int, monthLabel } from '../lib/format.js';
import { Badge, Card, DataTable, Empty, ErrorState, PageHeader, Spinner, typeLabel } from '../components/ui.jsx';

const KEY_STORE = 'mis-run-key';
const readKey = () => { try { return sessionStorage.getItem(KEY_STORE) ?? ''; } catch { return ''; } };
const saveKey = (k) => { try { sessionStorage.setItem(KEY_STORE, k); } catch { /* storage unavailable */ } };

function RerunCard({ onDone }) {
  const [state, setState] = useState({ busy: false, result: null, error: null });
  const auth = useApi(() => api.runAuth().catch(() => ({ key_required: false })), []);
  const [key, setKey] = useState(readKey);
  const [rules, setRules] = useState('zenalyst');
  const needsKey = auth.data?.key_required;
  const start = async () => {
    setState({ busy: true, result: null, error: null });
    try {
      const body = { input_dir: 'data', mode: 'replace' };
      // Rules files live in the backend: Zenalyst's sample in data/bonus/, ours in rules/.
      const RULES = {
        zenalyst: { rules: 'data/bonus/rules_sample.md' },
        'zenalyst-compiled': { compiled_rules: 'data/bonus/rules_sample.compiled.json' },
        ours: { rules: 'rules/rules_sample.md' },
      };
      Object.assign(body, RULES[rules] ?? {});
      const result = await api.startRun(body, key || undefined);
      if (key) saveKey(key);
      setState({ busy: false, result, error: null });
      onDone();
    } catch (error) {
      setState({ busy: false, result: null, error });
    }
  };
  const r = state.result;
  return (
    <Card title="Re-run import and reconciliation" subtitle="Reloads the CSVs in the backend's data/ folder, matches everything again and saves a new run. Unchanged rows are skipped, so nothing is duplicated.">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); start(); }}>
        {needsKey && (
          <div className="w-64">
            <label className="label" htmlFor="run-key">API key (RUN_API_KEY on the server)</label>
            <input id="run-key" type="password" autoComplete="off" className="input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste the key" />
          </div>
        )}
        <div className="w-80">
          <label className="label" htmlFor="run-rules">Rule engine (bonus)</label>
          <select id="run-rules" className="input" value={rules} onChange={(e) => setRules(e.target.value)}>
            <optgroup label="Zenalyst's sample rules (data/bonus)">
              <option value="zenalyst">rules_sample.md (LLM compiles once, then cached)</option>
              <option value="zenalyst-compiled">rules_sample.compiled.json (no LLM call)</option>
            </optgroup>
            <optgroup label="Our own test rules (rules/)">
              <option value="ours">rules_sample.md (a different rule set)</option>
            </optgroup>
            <option value="">Don't apply rules</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary" disabled={state.busy || (needsKey && !key)}>
          {state.busy ? <Spinner className="text-white" /> : <Play className="h-4 w-4" />}
          {state.busy ? (rules === 'zenalyst' || rules === 'ours' ? 'Running… (up to 2 min if the rules are new)' : 'Running… (about 10 s on Neon)') : 'Run now'}
        </button>
        {r && <span className="inline-flex items-center gap-1.5 text-sm text-brand-dark"><CheckCircle2 className="h-4 w-4" />Run #{r.run_id}: {int(r.links)} links, {int(r.exceptions)} exceptions, {(r.took_ms / 1000).toFixed(1)} s</span>}
      </form>
      {r?.rule_engine && (
        r.rule_engine.error
          ? <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Rule engine: {r.rule_engine.error} The reconciliation and the scored files were still saved.</p>
          : (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 text-sm text-brand-dark">
              <CheckCircle2 className="h-4 w-4" />
              Rules: {int(r.rule_engine.records)} standard records ({r.rule_engine.source}), {int(r.rule_engine.issuesToCheck)} issue(s) to check
              {r.rule_engine.db && ` · ${int(r.rule_engine.db.new)} new, ${int(r.rule_engine.db.changed)} changed, ${int(r.rule_engine.db.unchanged)} unchanged`}
              <Link className="font-medium text-sap hover:underline" to="/rules">Open the rule engine →</Link>
            </p>
          )
      )}
      {needsKey && <p className="mt-2 text-xs text-slate-500">Starting a run changes data, so the server asks for a key. It is kept only for this browser tab.</p>}
      {state.error && <div className="mt-3"><ErrorState error={state.error} /></div>}
      {r?.log?.length > 0 && <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-700">{r.log.join('\n')}</pre>}
    </Card>
  );
}

export default function Runs() {
  const { reloadMonths } = useAppState();
  const runs = useApi(() => api.runs(), []);
  const dq = useApi(() => api.dataQuality(), []);
  const parties = useApi(() => api.parties(), []);
  const [partyFilter, setPartyFilter] = useState('');
  const [issueFilter, setIssueFilter] = useState('');

  const refresh = () => { runs.reload(); dq.reload(); parties.reload(); reloadMonths(); };
  // The fuzzy passes repeat until nothing new is found; show one bar per pass with its total.
  const passes = useMemo(() => {
    const m = new Map();
    for (const p of dq.data?.engine_passes ?? []) m.set(p.pass, (m.get(p.pass) ?? 0) + p.links);
    return [...m].map(([pass, links]) => ({ pass, links }));
  }, [dq.data]);
  const maxPass = Math.max(1, ...passes.map((p) => p.links));
  const issues = useMemo(() => {
    const all = dq.data?.issues ?? [];
    const t = issueFilter.toLowerCase();
    return t ? all.filter((i) => `${i.source} ${i.id ?? ''} ${i.issue}`.toLowerCase().includes(t)) : all;
  }, [dq.data, issueFilter]);
  const partyRows = useMemo(() => {
    const t = partyFilter.toLowerCase();
    return (parties.data ?? []).filter((p) => !t || `${p.party_code} ${p.name} ${p.tally_ledgers.map((a) => a.alias).join(' ')}`.toLowerCase().includes(t));
  }, [parties.data, partyFilter]);

  return (
    <div className="space-y-4">
      <PageHeader title="Runs & data quality" subtitle="Each run imports the three files, reconciles them and stores the results. The dashboard always shows the latest successful run." />
      <RerunCard onDone={refresh} />

      <Card title="Run history" subtitle="The backend keeps the last 10 runs" bodyClass="p-0">
        <DataTable rows={runs.data} loading={runs.loading} error={runs.error} onRetry={runs.reload} rowKey={(r) => r.id}
          empty={<Empty title="No runs yet" hint='Run "npm run seed" in the backend or press Run now.' />}
          columns={[
            { key: 'id', header: 'Run', render: (r) => <span className="font-mono">#{r.id}</span> },
            { key: 'st', header: 'Status', render: (r) => <Badge type={r.status} /> },
            { key: 'start', header: 'Started', render: (r) => dateTimeLabel(r.started_at) },
            { key: 'dur', header: 'Took', num: true, render: (r) => (r.finished_at ? `${((new Date(r.finished_at) - new Date(r.started_at)) / 1000).toFixed(1)} s` : '—') },
            { key: 'months', header: 'Months', render: (r) => r.months.map((m) => monthLabel(m, 'short')).join(', ') },
            { key: 'links', header: 'Links', num: true, render: (r) => int(r.links) },
            { key: 'exc', header: 'Exceptions', num: true, render: (r) => int(r.exceptions) },
          ]} />
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Links made by each engine pass" subtitle="Latest run, in the order the passes ran (surest first). Fuzzy passes repeat until nothing new is found; totals shown.">
          {passes.length === 0 ? <Empty title="No pass statistics" /> : (
            <ul className="space-y-1.5">
              {passes.map((p, i) => (
                <li key={`${p.pass}-${i}`} className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)_3.5rem] items-center gap-2 text-sm">
                  <span className="truncate font-mono text-xs" title={p.pass}>{p.pass}</span>
                  <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand" style={{ width: `${(p.links / maxPass) * 100}%` }} /></div>
                  <span className="text-right tabular-nums">{int(p.links)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Latest imports" subtitle="Rows per file in the last load. Re-importing the same file shows 0 new, 0 changed. Removed = no longer in the file (kept, marked inactive)." bodyClass="p-0">
          <DataTable rows={dq.data?.latest_imports} loading={dq.loading} error={dq.error} onRetry={dq.reload} rowKey={(r) => r.source}
            columns={[
              { key: 's', header: 'Source', render: (r) => <span className="font-semibold uppercase">{r.source}</span> },
              { key: 'f', header: 'File', render: (r) => <span className="font-mono text-xs">{r.file_name}</span> },
              { key: 'rows', header: 'Rows', num: true, render: (r) => int(r.row_count) },
              { key: 'n', header: 'New', num: true, render: (r) => int(r.inserted) },
              { key: 'c', header: 'Changed', num: true, render: (r) => int(r.updated) },
              { key: 'u', header: 'Unchanged', num: true, render: (r) => int(r.unchanged) },
              { key: 'd', header: 'Removed', num: true, render: (r) => int(r.deactivated) },
            ]} />
        </Card>
      </div>

      <Card title={`Data issues found while reading the files (${dq.data?.issues?.length ?? 0})`} subtitle="Rows that were unusual or unparseable. They never stop a run." bodyClass="p-0"
        actions={<input className="input w-56" placeholder="Filter issues" value={issueFilter} onChange={(e) => setIssueFilter(e.target.value)} aria-label="Filter data issues" />}>
        <div className="max-h-80 overflow-y-auto">
          <DataTable rows={issues} loading={dq.loading} error={dq.error} rowKey={(r, i) => `${r.source}-${r.id ?? r.row}-${i}`}
            empty={<Empty title="No data issues" />}
            columns={[
              { key: 's', header: 'Source', render: (r) => <span className="font-semibold uppercase">{r.source}</span> },
              { key: 'id', header: 'Record', render: (r) => <span className="font-mono text-xs">{r.id ?? `row ${r.row}`}</span> },
              { key: 'i', header: 'Issue', render: (r) => r.issue },
              { key: 'sev', header: 'Severity', render: (r) => <span className="text-xs text-slate-500">{r.severity ?? 'warning'}</span> },
            ]} />
        </div>
        {dq.data?.ledgers_without_sap_party?.length > 0 && (
          <div className="border-t border-slate-100 p-4 text-sm">
            <b>Tally ledgers with no SAP party</b> (expected: salary, tax, rent, charges…):{' '}
            {dq.data.ledgers_without_sap_party.map((l) => `${l.alias} (${typeLabel(l.ledger_kind)})`).join(' · ')}
          </div>
        )}
      </Card>

      <Card title={`Parties (${parties.data?.length ?? 0})`} subtitle="SAP is the party master. The engine learned each party's Tally spelling and usual TDS rate." bodyClass="p-0"
        actions={<input className="input w-56" placeholder="Search party or ledger" value={partyFilter} onChange={(e) => setPartyFilter(e.target.value)} aria-label="Search parties" />}>
        <div className="max-h-[28rem] overflow-y-auto">
          <DataTable rows={partyRows} loading={parties.loading} error={parties.error} onRetry={parties.reload} rowKey={(r) => r.party_code}
            columns={[
              { key: 'c', header: 'Code', render: (r) => <span className="font-mono text-xs">{r.party_code}</span> },
              { key: 'n', header: 'SAP name', render: (r) => r.name },
              { key: 't', header: 'Type', render: (r) => <span className="capitalize">{r.party_type}</span> },
              { key: 'a', header: 'Tally ledger', render: (r) => r.tally_ledgers.map((a) => a.alias).join(', ') || '—' },
              { key: 'tds', header: 'TDS rate', num: true, render: (r) => (r.tds_rate_bp == null ? '—' : `${r.tds_rate_bp / 100}%`) },
              { key: 'i', header: 'Invoices', num: true, render: (r) => int(r.invoices) },
            ]} />
        </div>
      </Card>
    </div>
  );
}
