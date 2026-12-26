import { useEffect, useRef } from 'react';
import { Check, MapPin, Repeat } from 'lucide-react';
import { layoutTimed, minutesClock } from '../../lib/calendar';
import { cn, localDate } from '../../lib/utils';

// Week and day views: an all-day lane on top, then the hours, with timed items placed by their times. Items that
// overlap sit side by side. Clicking an empty slot starts a new event at that time.

const HOUR = 48;   // px per hour
const HOURS = Array.from({ length: 24 }, (_, h) => h);

export function ItemChip({ it, onOpen, compact }) {
  const multi = it.kind === 'event' && it.days > 1 ? ` (${it.first ? 'starts' : it.last ? 'ends' : 'continues'})` : '';
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(it); }} title={`${it.title}${multi}`}
      className={cn('block w-full min-w-0 truncate rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-[11px] font-semibold leading-snug hover:brightness-95',
        it.done ? 'text-muted line-through' : it.overdue && (it.kind === 'goal' || it.kind === 'task' || it.kind === 'content') ? 'text-danger' : 'text-charcoal', compact && 'py-px')}
      style={{ borderLeftColor: it.color, background: `${it.color}${it.kind === 'goal' || it.milestone ? '24' : '1a'}` }}>
      {it.kind === 'goal' && <span className="mr-1 font-bold">Due:</span>}{it.milestone && <span className="mr-1" aria-label="Milestone:">◆</span>}{it.title}{multi}
    </button>
  );
}

export default function TimeGrid({ days, itemsFor, todayKey, now, selected, onSelect, onOpen, onNew }) {
  const scroller = useRef(null);
  const cols = days.map((d) => { const key = localDate(d); const items = itemsFor(key); return { d, key, allDay: items.filter((i) => i.allDay), timed: layoutTimed(items) }; });
  const earliest = Math.min(...cols.flatMap((c) => c.timed.map((i) => i.from)), 7 * 60);

  // Open at 7 am, or earlier if something starts earlier, or near now on today
  useEffect(() => {
    const showsToday = cols.some((c) => c.key === todayKey);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const target = showsToday ? Math.min(earliest, Math.max(0, nowMin - 90)) : earliest;
    if (scroller.current) scroller.current.scrollTop = Math.max(0, (target / 60) * HOUR - 8);
  }, [days.map(localDate).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const slotClick = (key) => (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const min = Math.max(0, Math.min(23 * 60 + 30, Math.floor(((e.clientY - r.top) / HOUR) * 2) * 30));
    onNew({ date: key, time: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}` });
  };
  const nowTop = ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR;
  const grid = { gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-oat" role="grid" aria-label={days.length === 1 ? 'Day' : 'Week'}>
      {/* Day headings and the all-day lane */}
      <div className="grid border-b border-oat bg-ivory" style={grid}>
        <div className="border-r border-oat" />
        {cols.map((c) => (
          <div key={c.key} className="min-w-0 border-r border-oat p-1.5 last:border-r-0">
            <button type="button" onClick={() => onSelect(c.key)} aria-pressed={selected === c.key}
              className={cn('flex w-full items-baseline gap-1.5 rounded-lg px-1 py-0.5 text-left', selected === c.key && 'bg-rust/10')}>
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted">{c.d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <span className={cn('grid h-7 min-w-7 place-items-center rounded-full px-1 text-sm font-extrabold tabular-nums', c.key === todayKey ? 'bg-rust text-white' : 'text-charcoal')}>{c.d.getDate()}</span>
            </button>
            <div className="mt-1 grid min-h-[1.25rem] gap-0.5">
              {c.allDay.map((it) => <ItemChip key={it.id} it={it} onOpen={onOpen} compact />)}
            </div>
          </div>
        ))}
      </div>

      {/* Hours */}
      <div ref={scroller} className="max-h-[34rem] overflow-y-auto bg-soft">
        <div className="relative grid" style={{ ...grid, height: 24 * HOUR }}>
          <div className="relative border-r border-oat">
            {HOURS.slice(1).map((h) => (
              <span key={h} className="absolute right-1.5 -translate-y-1/2 text-[10px] font-semibold tabular-nums text-faint" style={{ top: h * HOUR }}>{minutesClock(h * 60).replace(':00', '')}</span>
            ))}
          </div>
          {cols.map((c) => (
            <div key={c.key} className="relative border-r border-oat last:border-r-0">
              {/* Empty slots: click to add an event there */}
              <div className="absolute inset-0 cursor-copy" onClick={slotClick(c.key)} aria-hidden="true"
                style={{ backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR - 1}px, rgb(var(--oat) / .7) ${HOUR - 1}px, rgb(var(--oat) / .7) ${HOUR}px)` }} />
              {c.timed.map((it) => {
                const top = (it.from / 60) * HOUR, height = Math.max(20, ((it.to - it.from) / 60) * HOUR - 2);
                return (
                  <button key={it.id} type="button" onClick={() => onOpen(it)}
                    aria-label={`${it.title}, ${minutesClock(it.from)} to ${minutesClock(it.to)}${it.done ? ', done' : ''}`}
                    className={cn('absolute overflow-hidden rounded-lg border-l-[3px] px-1.5 py-0.5 text-left text-[11px] leading-tight shadow-sm hover:z-10 hover:brightness-95', it.done && 'opacity-60')}
                    style={{ top, height, left: `calc(${(100 * it.col) / it.cols}% + 2px)`, width: `calc(${100 / it.cols}% - 4px)`, borderLeftColor: it.color, background: `color-mix(in srgb, ${it.color} 18%, rgb(var(--soft)))` }}>
                    <span className={cn('block truncate font-bold text-charcoal', it.done && 'line-through')}>
                      {it.done && <Check className="mr-0.5 inline h-3 w-3" aria-hidden="true" />}{it.title}
                    </span>
                    {height > 30 && (
                      <span className="block truncate text-muted">
                        {minutesClock(it.from)}{it.kind === 'event' && it.event.location && <> · <MapPin className="inline h-2.5 w-2.5" aria-hidden="true" />{it.event.location}</>}
                        {(it.repeats || it.event?.repeat && it.event.repeat !== 'NONE') && <Repeat className="ml-1 inline h-2.5 w-2.5" aria-label="repeats" />}
                      </span>
                    )}
                  </button>
                );
              })}
              {c.key === todayKey && (
                <div className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-danger" style={{ top: nowTop }} aria-hidden="true">
                  <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-danger" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
