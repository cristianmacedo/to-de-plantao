// Civil minutes in the agenda's São Paulo wall clock. Device timezone never enters interval math.
const DAY = 1440;
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
export const minute = (iso: string) =>
  Date.parse(iso.length === 10 ? iso + "T00:00Z" : iso + "Z") / 60000;
export const dateAt = (m: number) =>
  new Date(m * 60000).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) =>
  dateAt(minute(day) + n * DAY);
export const pretty = (
  day: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) =>
  new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" }).format(
    new Date(day + "T12:00Z"),
  );
export const hour = (m: number) =>
  new Date(m * 60000).toISOString().slice(11, 16);
export const presets = [
  { id: "12x36", label: "12×36 · 12h de plantão, 36h de descanso", work: 1, off: 1, hours: 12 },
  { id: "24x48", label: "24×48 · 24h de plantão, 48h de descanso", work: 1, off: 2, hours: 24 },
  { id: "24x72", label: "24×72 · 24h de plantão, 72h de descanso", work: 1, off: 3, hours: 24 },
  { id: "5x2", label: "5×2 · 5 dias de trabalho, 2 de descanso", work: 5, off: 2, hours: 0 },
  { id: "6x1", label: "6×1 · 6 dias de trabalho, 1 de descanso", work: 6, off: 1, hours: 0 },
];
export function endAfter(start: string, hours: number) {
  if (!start) return "";
  return hour(minute("2000-01-01T" + start) + hours * 60);
}
export function matchingPreset(rule: Rule) {
  return presets.find(p => p.work === (rule.work ?? 1) && p.off === (rule.off ?? 1)
    && (!p.hours || endAfter(rule.start, p.hours) === rule.end));
}
export interface Rule {
  work?: number;
  off?: number;
  date: string;
  start: string;
  end: string;
  before: number;
  after: number;
}
export interface Adjustment {
  key: string;
  date: string;
  start: string;
  end: string;
}
export interface Event {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
}
export interface Agenda {
  rules: Rule[];
  adjustments: Adjustment[];
  events: Event[];
  leaves: string[];
}
export const empty: Agenda = {
  rules: [],
  adjustments: [],
  events: [],
  leaves: [],
};
export interface Shift {
  key: string;
  date: string;
  start: number;
  end: number;
  before: number;
  after: number;
}
function make(
  key: string,
  date: string,
  start: string,
  end: string,
  r: Rule,
): Shift {
  const a = minute(date + "T" + start),
    b = minute(date + "T" + end);
  return {
    key,
    date,
    start: a,
    end: b + (b <= a ? DAY : 0),
    before: r.before,
    after: r.after,
  };
}
export function shifts(db: Agenda, from: string, to: string): Shift[] {
  const rules = [...db.rules].sort((a, b) => a.date.localeCompare(b.date));
  const ruleFor = (d: string) =>
    rules.filter((r) => r.date <= d).at(-1) ?? rules[0];
  if (!rules.length) return [];
  const result: Shift[] = [];
  const exceptions = new Set(db.adjustments.map((a) => a.key));
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const rule = ruleFor(d);
    const work = rule.work ?? 1;
    const cycle = work + (rule.off ?? 1);
    const elapsed = (minute(d) - minute(rule.date)) / DAY;
    const position = ((elapsed % cycle) + cycle) % cycle;
    if (position < work && !exceptions.has(d))
      result.push(make(d, d, rule.start, rule.end, rule));
  }
  for (const a of db.adjustments)
    if (a.date >= from && a.date <= to)
      result.push(make(a.key, a.date, a.start, a.end, ruleFor(a.date)));
  return result.sort((a, b) => a.start - b.start);
}
export const overlaps = (a: number, b: number, c: number, d: number) =>
  a < d && c < b;
// A waived overnight shift frees the following morning, but only its start date is a leave day.
export function shiftsForDay(db: Agenda, day: string, turns: Shift[]) {
  const start = minute(day);
  return turns.filter(shift =>
    overlaps(start, start + DAY, shift.start, shift.end) &&
    (shift.date === day || !db.leaves.includes(shift.key))
  );
}

export function evaluate(db: Agenda, start: string, end: string) {
  const a = minute(start),
    b = minute(end);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b) return [];
  return shifts(db, addDays(dateAt(a), -2), addDays(dateAt(b), 1)).flatMap(
    (s) => {
      const active = overlaps(a, b, s.start, s.end);
      const onLeave = db.leaves.includes(s.key);
      const kind = active
        ? onLeave
          ? "covered"
          : "work"
        : onLeave
          ? null
          : s.before > 0 && overlaps(a, b, s.start - s.before, s.start)
            ? "prep"
            : s.after > 0 && overlaps(a, b, s.end, s.end + s.after)
              ? "rest"
              : null;
      return kind ? [{ shift: s, kind }] : [];
    },
  );
}

export type PeriodKind = "work" | "prep" | "rest" | "event" | "free";
export interface Period {
  start: number;
  end: number;
  kind: PeriodKind;
  label: string;
}

function occupiedPeriods(db: Agenda, turns: Shift[], day: string): Period[] {
  const occupied: Period[] = [];
  function add(start: number, end: number, kind: PeriodKind, label: string) {
    if (start < end) occupied.push({start, end, kind, label});
  }
  for (const s of turns) {
    if (db.leaves.includes(s.key)) continue;
    add(s.start,s.end,"work",s.date < day ? "Plantão do dia anterior" : "Plantão");
    add(s.start-s.before,s.start,"prep","Preparo");
    add(s.end,s.end+s.after,"rest","Descanso");
  }
  for (const event of db.events) add(minute(event.start),minute(event.end),"event",event.title);
  return occupied;
}

export function currentPeriod(db: Agenda, now: number, turns: Shift[], until: number) {
  const occupied = occupiedPeriods(db, turns, dateAt(now));
  const active = occupied.filter(p => p.start <= now && now < p.end);
  let end: number | undefined;
  for (const p of occupied) {
    const change = p.start > now ? p.start : p.end;
    if (change > now && change < until && (end === undefined || change < end)) end = change;
  }
  return {label: active.map(p => p.label).join(" + ") || "Tempo livre", end};
}

export function dailyRoutine(db: Agenda, day: string): Period[] {
  if (!db.rules.length) return [];
  const start = minute(day), end = start + DAY;
  const turns = shifts(db, addDays(day,-2), addDays(day,1));
  const occupied = occupiedPeriods(db, turns, day)
    .filter(p => overlaps(p.start,p.end,start,end))
    .map(p => ({...p,start:Math.max(p.start,start),end:Math.min(p.end,end)}));
  const bounds = [...new Set([start,end,...occupied.flatMap(p=>[p.start,p.end])])].sort((a,b)=>a-b);
  const routine: Period[] = [];
  for (let i=1; i<bounds.length; i++) {
    const a=bounds[i-1], b=bounds[i];
    const active=occupied.filter(p=>p.start<=a && p.end>=b);
    routine.push({start:a,end:b,kind:active[0]?.kind ?? "free",
      label:active.map(p=>p.label).join(" + ") || "Tempo livre"});
  }
  return routine;
}
export function freeWindows(db: Agenda, from: number, until: number, weekend: boolean) {
  const windows: {start:number;end:number}[] = [];
  for (let day=dateAt(from); minute(day)<until; day=addDays(day,1)) {
    const weekday=new Date(day+"T12:00Z").getUTCDay();
    if (weekend && weekday!==0 && weekday!==6) continue;
    for (const p of dailyRoutine(db,day)) {
      const start=Math.max(from,p.start),end=Math.min(until,p.end);
      if (p.kind!=="free" || end<=start) continue;
      const last=windows.at(-1);
      if (last?.end===start) last.end=end;
      else windows.push({start,end});
    }
  }
  return windows;
}
