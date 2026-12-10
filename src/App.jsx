import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { AppStateProvider } from './lib/state.jsx';
import { pages } from './routes.js';

// Lazy page components (see routes.js): each loads the first time its route is opened.
const Dashboard = pages['/'];
const Exceptions = pages['/exceptions'];
const Matches = pages['/matches'];
const Invoices = pages['/invoices'];
const Vouchers = pages['/vouchers'];
const Bank = pages['/bank'];
const BankReconciliation = pages['/bank-reconciliation'];
const Rules = pages['/rules'];
const Runs = pages['/runs'];
const Docs = pages['/docs'];
const Trace = pages.trace;
const NotFound = pages.notFound;

export default function App() {
  return (
    <AppStateProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="exceptions" element={<Exceptions />} />
          <Route path="matches" element={<Matches />} />
          <Route path="invoices" element={<Invoices />} />
          <Route path="vouchers" element={<Vouchers />} />
          <Route path="bank" element={<Bank />} />
          <Route path="bank-reconciliation" element={<BankReconciliation />} />
          <Route path="rules" element={<Rules />} />
          <Route path="runs" element={<Runs />} />
          <Route path="docs" element={<Docs />} />
          <Route path="docs/:slug" element={<Docs />} />
          <Route path="trace/:source/:id" element={<Trace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AppStateProvider>
  );
}
