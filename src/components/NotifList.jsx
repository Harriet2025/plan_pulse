import { BellRing, CalendarClock, CalendarDays, Clock, Calendar } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { daysLabel, localDate } from '../lib/utils';

function Row({ icon: Icon, tone, title, sub, onClick }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-oat/60">
        <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-charcoal">{title}</span>
          <span className="block truncate text-xs text-muted">{sub}</span>
        </span>
      </button>
    </li>
  );
}
const Head = ({ children }) => <li className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">{children}</li>;

export const useNotifCount = () => { const { notif } = useApp(); return notif.due.length + notif.urgent.length; };

const dayWord = (key) => {
  const today = new Date();
  if (key === localDate(today)) return 'Today';
  if (key === localDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1))) return 'Tomorrow';
  return new Date(`${key}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long' });
};

/** Plans that have started, timed plans coming up, and goals ending soon. Renders `empty` when there is nothing to show. */
export default function NotifList({ onPick, empty, className }) {
  const { notif: { due, soon, urgent, later, events = [] }, openGoal, openDay, openCalendarDay } = useApp();
  if (!(due.length || soon.length || urgent.length || later.length || events.length)) return empty;
  const goCal = (key) => { onPick?.(); openCalendarDay(key); };
  const goGoal = (id) => { onPick?.(); openGoal(id); };
  const goDay = (key) => { onPick?.(); openDay(key); };
  const amber = 'bg-warning/15 text-warning';
  const calm = 'bg-oat text-charcoal';

  return (
    <ul className={className}>
      {(due.length > 0 || urgent.length > 0) && <Head>Needs attention</Head>}
      {due.map((r) => <Row key={`d${r.id}`} icon={BellRing} tone={amber} title={r.title} sub={`Started · ${r.span}`} onClick={() => goDay(r.key)} />)}
      {urgent.map((d) => <Row key={`u${d.goal_id}`} icon={CalendarClock} tone={d.days_left < 0 ? 'bg-danger/15 text-danger' : amber} title={d.title} sub={daysLabel(d.days_left)} onClick={() => goGoal(d.goal_id)} />)}
      {(soon.length > 0 || later.length > 0 || events.length > 0) && <Head>Coming up</Head>}
      {events.map((e) => <Row key={e.id} icon={CalendarDays} tone="bg-[#0E7C86]/15 text-[#0E7C86]" title={e.title} sub={`${dayWord(e.key)}${e.time ? ` · ${new Date(`2000-01-01T${e.time}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : ' · all day'}${e.location ? ` · ${e.location}` : ''}`} onClick={() => goCal(e.key)} />)}
      {soon.map((r) => <Row key={`s${r.id}`} icon={Clock} tone={calm} title={r.title} sub={`${dayWord(r.key)} · ${r.span}`} onClick={() => goDay(r.key)} />)}
      {later.map((d) => <Row key={`l${d.goal_id}`} icon={Calendar} tone={calm} title={d.title} sub={daysLabel(d.days_left)} onClick={() => goGoal(d.goal_id)} />)}
    </ul>
  );
}
