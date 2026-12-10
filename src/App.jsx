import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { AppStateProvider } from './lib/state.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Exceptions from './pages/Exceptions.jsx';
import Matches from './pages/Matches.jsx';
import Invoices from './pages/Invoices.jsx';
import Vouchers from './pages/Vouchers.jsx';
import Bank from './pages/Bank.jsx';
import BankReconciliation from './pages/BankReconciliation.jsx';
import Rules from './pages/Rules.jsx';
import Runs from './pages/Runs.jsx';
import Trace from './pages/Trace.jsx';
import NotFound from './pages/NotFound.jsx';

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
          <Route path="trace/:source/:id" element={<Trace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AppStateProvider>
  );
}
