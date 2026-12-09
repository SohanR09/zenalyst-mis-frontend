import { useParams, Link } from 'react-router-dom';
import { TraceContent } from '../components/TraceDrawer.jsx';
import { PageHeader, SourceTag } from '../components/ui.jsx';

/** Full-page version of the trace panel: /trace/sap/9000045129 */
export default function Trace() {
  const { source, id } = useParams();
  return (
    <div>
      <PageHeader title={<span className="flex items-center gap-2"><SourceTag source={source} /> {id}</span>} subtitle="Invoice → voucher → bank line, with the rule and reason behind each link." actions={<Link className="btn" to="/">Back to dashboard</Link>} />
      <div className="card p-5"><TraceContent source={source} id={id} /></div>
    </div>
  );
}
