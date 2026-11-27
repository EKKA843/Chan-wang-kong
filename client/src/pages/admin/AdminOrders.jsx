import { useSearchParams } from 'react-router';
import OrderTable from '../../components/admin/OrderTable.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { useFetch } from '../../lib/api.js';
import { ORDER_STATUS } from '../../lib/status.js';

const FILTERS = [{ id: '', label: 'ทั้งหมด' }, ...Object.entries(ORDER_STATUS).map(([id, s]) => ({ id, label: s.label }))];

export default function AdminOrders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const { data, loading, error } = useFetch(`/admin/orders${status ? `?status=${status}` : ''}`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setParams(f.id ? { status: f.id } : {})}
            className={`chip ${status === f.id ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-accent'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !data ? <PageLoader /> : data && <OrderTable orders={data} />}
    </div>
  );
}
