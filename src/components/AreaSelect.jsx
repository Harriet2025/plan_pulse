import { Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { catIcon } from '../lib/constants';
import { cn } from '../lib/utils';

export const MAX_AREAS = 5;

/**
 * Which areas of life something belongs to (School, Work, Tech…): tap to choose one or several, tap again to take one
 * off. It then counts on each of those areas' dashboards.
 */
export default function AreaPicker({ value = [], onChange, className, label = 'Areas' }) {
  const { categories } = useApp();
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : value.length >= MAX_AREAS ? value : [...value, id]);
  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className="text-[11px] font-semibold text-muted">{label} <span className="font-normal">(choose one or more)</span></legend>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {categories.map((c) => {
          const on = value.includes(c.id);
          const Icon = catIcon(c.name);
          return (
            <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)} disabled={!on && value.length >= MAX_AREAS}
              className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-40',
                on ? 'text-white' : 'border-oat bg-soft text-charcoal hover:border-blush')}
              style={on ? { background: c.color, borderColor: c.color } : undefined}>
              {on ? <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /> : <Icon className="h-3 w-3" style={{ color: c.color }} aria-hidden="true" />}
              {c.name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
