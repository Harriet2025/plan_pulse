import { useApp } from '../../context/AppContext';
import { wheelOfLife } from '../../lib/vision';
import { InfoTip } from '../ui';

// The wheel of life: how each area of life is doing this year, from 0 to 10. It is never set by hand; it moves as the
// year's weekly, monthly and yearly goals in each area get done (src/lib/vision.js).

const R = 92, C = 130;   // radius and centre of the drawing (260 x 260)
const point = (i, n, v) => {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
  return [C + Math.cos(a) * R * v, C + Math.sin(a) * R * v];
};

export default function Wheel({ year }) {
  const { goals, categories } = useApp();
  const areas = wheelOfLife({ goals, categories }, year).slice(0, 10);
  const n = areas.length;
  const any = areas.some((a) => a.goals > 0);
  const shape = areas.map((a, i) => point(i, n, Math.max(a.score, 0.15) / 10).join(',')).join(' ');

  return (
    <section className="min-w-0 rounded-3xl border border-oat bg-soft p-5" aria-labelledby="wheelH">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 id="wheelH" className="font-serif text-xl font-semibold text-charcoal">Wheel of life</h3>
          <p className="text-xs text-muted">How each area is doing in {year}</p>
        </div>
        <InfoTip text="You never set this by hand. It moves as you reach your weekly, monthly and yearly goals in each area during the year: each goal counts by how many of its steps are done." label="How the wheel of life works" align="right" />
      </div>
      {n >= 3 && (
        <svg viewBox="0 0 260 260" className="mx-auto mt-2 w-full max-w-[19rem] overflow-visible" role="img"
          aria-label={`Wheel of life ${year}: ${areas.map((a) => `${a.name} ${a.score} of 10`).join(', ')}`}>
          {[0.2, 0.4, 0.6, 0.8, 1].map((r) => (
            <polygon key={r} points={areas.map((_, i) => point(i, n, r).join(',')).join(' ')} fill="none" stroke="rgb(var(--oat))" strokeWidth={r === 1 ? 1.4 : 1} />
          ))}
          {areas.map((_, i) => { const [x, y] = point(i, n, 1); return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="rgb(var(--oat))" />; })}
          <polygon points={shape} fill="rgb(var(--rust) / 0.22)" stroke="rgb(var(--rust))" strokeWidth="2" strokeLinejoin="round" className="transition-all duration-700" />
          {areas.map((a, i) => { const [x, y] = point(i, n, Math.max(a.score, 0.15) / 10); return <circle key={a.id} cx={x} cy={y} r="3.5" fill="rgb(var(--soft))" stroke="rgb(var(--rust))" strokeWidth="2" />; })}
          {areas.map((a, i) => {
            const [x, y] = point(i, n, 1.2);
            const anchor = Math.abs(x - C) < 8 ? 'middle' : x > C ? 'start' : 'end';
            return (
              <text key={a.id} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" className="fill-charcoal text-[10px] font-semibold">
                {a.name}<tspan x={x} dy="12" className="fill-[rgb(var(--rust-dark))] text-[9px] font-bold">{a.score}/10</tspan>
              </text>
            );
          })}
        </svg>
      )}
      {!any && <p className="mt-1 text-center text-xs text-muted">It fills in as you reach goals in {year}.</p>}
      <ul className="mt-4 grid gap-2">
        {areas.map((a) => (
          <li key={a.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-xs">
            <span className="truncate font-semibold text-charcoal">{a.name}</span>
            <span className="h-2 overflow-hidden rounded-full bg-oat"><span className="block h-full rounded-full transition-all duration-700" style={{ width: `${a.score * 10}%`, background: 'rgb(var(--rust))' }} /></span>
            <span className="text-right font-bold tabular-nums text-charcoal">{a.score}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
