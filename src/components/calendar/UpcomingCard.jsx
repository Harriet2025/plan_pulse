import { useState } from 'react';
import { ArrowRight, CalendarPlus, MapPin } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { clock, eventsOn } from '../../lib/calendar';
import { addDays, localDate } from '../../lib/utils';
import { cardShadow } from '../ui';
import EventForm from './EventForm';

// The Dashboard's way into the calendar: your events in the next 7 days (each event once, on its first day).
export default function UpcomingCard() {
  const { events, categories, now, setView, openCalendarDay } = useApp();
  const [adding, setAdding] = useState(false);
  const list = [];
  for (let n = 0; n < 7 && list.length < 5; n++) {
    const key = localDate(addDays(now, n));
    for (const o of eventsOn(events, key)) {
      if (!o.first && n > 0) continue;
      if (!o.allDay && n === 0 && o.last && new Date(`${key}T${o.ev.endTime ?? o.ev.startTime}`) < now) continue;   // already over today
      list.push({ key, n, o });
    }
  }
  const day = (n, key) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : new Date(`${key}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }));

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="upcomingH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="upcomingH" className="text-sm font-extrabold text-charcoal">Coming up</h2>
        <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-rust-dark hover:bg-rust/10">
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />Add event
        </button>
      </div>
      {!list.length ? (
        <p className="mt-2 text-sm text-muted">No events in the next 7 days. Add lectures, birthdays, services and trips to your calendar.</p>
      ) : (
        <ul className="-mx-2 mt-2 grid grid-cols-[minmax(0,1fr)]">
          {list.slice(0, 5).map(({ key, n, o }) => {
            const color = categories.find((c) => c.id === o.ev.categoryId)?.color ?? '#0E7C86';
            return (
              <li key={`${o.ev.id}@${key}`}>
                <button type="button" onClick={() => openCalendarDay(key)} className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-2 py-1 text-left hover:bg-panel">
                  <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-charcoal">{o.ev.title}</span>
                    <span className="flex items-center gap-1 truncate text-[11px] text-muted">
                      {day(n, key)} · {o.allDay ? (o.days > 1 ? `${o.days} days` : 'all day') : clock(o.ev.startTime)}
                      {o.ev.location && <><MapPin className="h-3 w-3 shrink-0" aria-hidden="true" /><span className="truncate">{o.ev.location}</span></>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" onClick={() => setView('calendar')} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-charcoal">
        Open calendar<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {adding && <EventForm at={{ date: localDate(now) }} onClose={() => setAdding(false)} />}
    </section>
  );
}
