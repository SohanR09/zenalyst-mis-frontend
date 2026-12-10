// Every page is its own chunk, loaded the first time it is opened. The sidebar calls prefetch() when
// a link is hovered or focused, so the chunk is usually ready by the time the click lands.
import { lazy } from 'react';

const loaders = {
  '/': () => import('./pages/Dashboard.jsx'),
  '/exceptions': () => import('./pages/Exceptions.jsx'),
  '/matches': () => import('./pages/Matches.jsx'),
  '/invoices': () => import('./pages/Invoices.jsx'),
  '/vouchers': () => import('./pages/Vouchers.jsx'),
  '/bank': () => import('./pages/Bank.jsx'),
  '/bank-reconciliation': () => import('./pages/BankReconciliation.jsx'),
  '/rules': () => import('./pages/Rules.jsx'),
  '/runs': () => import('./pages/Runs.jsx'),
  '/docs': () => import('./pages/Docs.jsx'),
  trace: () => import('./pages/Trace.jsx'),
  notFound: () => import('./pages/NotFound.jsx'),
};

const started = new Set();
export function prefetch(path) {
  if (!loaders[path] || started.has(path)) return;
  started.add(path);
  loaders[path]().catch(() => started.delete(path));
}

export const pages = Object.fromEntries(Object.entries(loaders).map(([k, load]) => [k, lazy(load)]));
