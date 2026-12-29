import { useApp } from '../context/AppContext';
import { cn } from '../lib/utils';

/** Which area of life something belongs to (School, Health…), so it counts on that area's dashboard. */
export default function AreaSelect({ value, onChange, className, label = 'Area' }) {
  const { categories } = useApp();
  return (
    <label className={cn('block text-[11px] font-semibold text-muted', className)}>{label}
      <select className="field mt-1 !py-1.5" value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">No area</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}
