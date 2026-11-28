"use client";
import { useMemo, useState } from "react";
import {
  addDays,
  dateAt,
  currentPeriod,
  dailyRoutine,
  freeWindows,
  hour,
  minute,
  pretty,
  shifts,
  Period,
} from "../lib/calendar";
import { Agenda } from "../lib/calendar.types";

const compact = (m: number) => hour(m).replace(/^0/, "").replace(":00", "h");
const dated = (m: number) =>
  pretty(dateAt(m), { weekday: "short", day: "numeric", month: "short" }) +
  " às " +
  compact(m);
const lengthText = (minutes: number) =>
  [
    minutes >= 60 ? Math.floor(minutes / 60) + "h" : "",
    minutes % 60 ? (minutes % 60) + "min" : "",
  ]
    .filter(Boolean)
    .join(" ") || "0h";
export function freeLabel(parts: Period[]) {
  const free = parts.filter((p) => p.kind === "free");
  if (!free.length) return "Sem janela livre";
  if (free.length > 1) return free.length + " janelas livres";
  const p = free[0];
  if (p.end - p.start === 1440) return "Dia livre";
  if (p.start % 1440 === 0) return "Livre até " + compact(p.end);
  if (p.end % 1440 === 0) return "Livre após " + compact(p.start);
  return "Livre " + compact(p.start) + "–" + compact(p.end);
}
export function DayBar({ parts }: { parts: Period[] }) {
  return (
    <span className="daybar" aria-hidden="true">
      {parts.map((p) => (
        <i
          key={p.start}
          className={"tone-" + p.kind}
          style={{ flex: p.end - p.start }}
        />
      ))}
    </span>
  );
}
export function Routine({ parts }: { parts: Period[] }) {
  const total = parts.reduce(
    (sum, p) => sum + (p.kind === "free" ? p.end - p.start : 0),
    0,
  );
  return (
    <section className="routine">
      <h3>{lengthText(total)} livres no dia</h3>
      <DayBar parts={parts} />
      <ol>
        {parts.map((p) => (
          <li key={p.start}>
            <i className={"tone-" + p.kind} />
            <time>
              {hour(p.start)}–{p.end % 1440 === 0 ? "24:00" : hour(p.end)}
            </time>
            <span>{p.label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
export function Availability({
  db,
  now,
  select,
}: {
  db: Agenda;
  now: number;
  select: (day: string) => void;
}) {
  const [hours, setHours] = useState(2),
    [weekend, setWeekend] = useState(false);
  const day = dateAt(now);
  const horizon = minute(addDays(day, 90));
  const windows = useMemo(
    () => freeWindows(db, now, horizon, weekend),
    [db, now, horizon, weekend],
  );
  const results = windows
    .filter((w) => w.end - w.start >= hours * 60)
    .slice(0, 5);
  const limit = addDays(day, 366);
  const turns = useMemo(
    () => shifts(db, addDays(day, -2), addDays(limit, 1)),
    [db, day, limit],
  );
  const active = currentPeriod(db, now, turns, minute(limit));
  const endDay = active.end === undefined ? undefined : dateAt(active.end);
  let untilText = "Sem mudança prevista";
  if (active.end !== undefined) {
    if (endDay === day) untilText = "Até " + compact(active.end);
    else if (endDay === addDays(day, 1))
      untilText = "Até amanhã às " + compact(active.end);
    else untilText = "Até " + dated(active.end);
  }
  const next = turns.find(
    (s) => s.start >= now && s.date <= limit && !db.leaves.includes(s.key),
  );
  const weekday = new Date(day + "T12:00Z").getUTCDay();
  const saturday = addDays(day, (6 - weekday + 7) % 7);
  return (
    <section className="overview">
      <div className="metrics">
        <div>
          <small>Agora</small>
          <strong>{active.label}</strong>
          <span>{untilText}</span>
        </div>
        <div>
          <small>Próximo plantão</small>
          <strong>{next ? dated(next.start) : "Sem plantão previsto"}</strong>
          {next && <span>Saída {dated(next.end)}</span>}
        </div>
        <div>
          <small>{saturday === day ? "Neste sábado" : "Próximo sábado"}</small>
          <strong>{freeLabel(dailyRoutine(db, saturday))}</strong>
          <span>{pretty(saturday, { day: "numeric", month: "long" })}</span>
        </div>
      </div>
      <details className="finder">
        <summary>Quando podemos?</summary>
        <div className="searchbody">
          <div className="fields">
            <label>
              Tempo juntos
              <select
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              >
                {[2, 4, 12, 24, 48].map((h) => (
                  <option key={h} value={h}>
                    {h} horas
                  </option>
                ))}
              </select>
            </label>
            <label>
              Preferência
              <select
                value={weekend ? "weekend" : "all"}
                onChange={(e) => setWeekend(e.target.value === "weekend")}
              >
                <option value="all">Qualquer dia</option>
                <option value="weekend">Só sábado e domingo</option>
              </select>
            </label>
          </div>
          <p>
            Janelas contínuas nos próximos 90 dias. Selecione uma para ver o
            dia.
          </p>
          <div aria-live="polite">
            {results.length ? (
              results.map((w) => (
                <button key={w.start} onClick={() => select(dateAt(w.start))}>
                  {dated(w.start)} até {dated(w.end)}
                </button>
              ))
            ) : (
              <p>Nenhuma janela com essa duração no período.</p>
            )}
          </div>
        </div>
      </details>
    </section>
  );
}
