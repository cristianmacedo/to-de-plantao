"use client";
import { useEffect, useState, useRef } from "react";
import { Availability, Routine } from "./availability";
import { Accounts, type Source } from "./accounts";
import {
  CalendarDays,
  Sun,
  Sunrise,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Moon,
  Plus,
  X,
  SlidersHorizontal,
  Check,
  NotebookPen,
} from "lucide-react";
import {
  dailyRoutine,
  presets,
  endAfter,
  matchingPreset,
  today,
  minute,
  dateAt,
  addDays,
  pretty,
  hour,
  shifts,
  shiftsForDay,
  evaluate,
  overlaps,
} from "../lib/calendar";

import {
  type Agenda,
  type Event as CalEvent,
  type Shift,
} from "../lib/calendar.types";

const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const monthName = (d: string) => pretty(d, { month: "long", year: "numeric" });
function monthGrid(d: string) {
  const first = d.slice(0, 7) + "-01",
    start = addDays(first, -new Date(first + "T12:00Z").getUTCDay());
  const last = new Date(first + "T12:00Z");
  last.setUTCMonth(last.getUTCMonth() + 1);
  last.setUTCDate(0);
  const count =
    Math.ceil(
      ((minute(last.toISOString().slice(0, 10)) - minute(start)) / 1440 + 1) /
        7,
    ) * 7;
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}
function Brand() {
  return (
    <div className="brand">
      <img className="mark" alt="" src="/marca.svg" width="38" height="38" />
      Tô de Plantão<span className="branddot">.</span>
    </div>
  );
}
const labelDate = (s: Shift) =>
  pretty(s.date, { weekday: "short", day: "numeric", month: "short" }) +
  " · " +
  hour(s.start) +
  "–" +
  hour(s.end);
const dayIcons = { open: Sun, partial: Sunrise, busy: Moon };
const dayNames = {
  open: "Sem plantão",
  partial: "Pós-plantão",
  busy: "Plantão",
};
function monthDay(db: Agenda, day: string, turns: Shift[]) {
  const onDay = shiftsForDay(db, day, turns);
  const active = onDay.filter((s) => !db.leaves.includes(s.key));
  const entry = active.find((s) => s.date === day);
  const exit = active.find((s) => s.date < day);
  const onLeave = onDay.length > 0 && active.length === 0;
  const state = entry ? "busy" : exit ? "partial" : "open";
  const name = onLeave
    ? "Folga"
    : state === "open"
      ? "Descanso"
      : dayNames[state];
  const clock = (m: number) => hour(m).replace(/^0/, "").replace(":00", "h");
  let label = name;
  if (entry)
    label =
      (entry.key.startsWith("extra-") ? "Extra " : "Entra ") +
      clock(entry.start);
  else if (exit) label = "Sai " + clock(exit.end);
  return { state, name, label };
}
export default function Page() {
  return (
    <Accounts brand={<Brand />}>{(source) => <Planner {...source} />}</Accounts>
  );
}
function Planner({ snapshot, guest, save: commit }: Source) {
  const db = snapshot.agenda;
  const writable = snapshot.role !== "reader";
  const editorVersion = useRef(snapshot.revision);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const update = () => {
      const clock = new Intl.DateTimeFormat("en-GB", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date());
      setNow(minute(today() + "T" + clock));
    };
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, []);

  const [err, error] = useState("");

  const [day, select] = useState(today),
    [form, open] = useState<"" | "event" | "rule" | "shift">(""),
    [editing, edit] = useState<CalEvent>(),
    [selectedShift, pick] = useState<Shift>();
  async function save(next: Agenda) {
    if (!writable) return;
    error("");
    try {
      await commit(next, form ? editorVersion.current : snapshot.revision);
      open("");
    } catch (e) {
      error((e as Error).message);
    }
  }
  const dates = monthGrid(day),
    turns = shifts(db, addDays(dates[0], -1), dates.at(-1)!),
    a = minute(day),
    b = a + 1440;
  const dayShifts = shiftsForDay(db, day, turns),
    events = db.events.filter((e) =>
      overlaps(a, b, minute(e.start), minute(e.end)),
    );
  const selectedState = monthDay(db, day, turns);
  const SelectedIcon = dayIcons[selectedState.state];
  function changeMonth(n: number) {
    const d = new Date(day.slice(0, 7) + "-01T12:00Z");
    d.setUTCMonth(d.getUTCMonth() + n);
    select(d.toISOString().slice(0, 10));
  }
  function toggleLeave(shift: Shift) {
    const leaves = db.leaves.includes(shift.key)
      ? db.leaves.filter((key) => key !== shift.key)
      : [...db.leaves, shift.key];
    void save({ ...db, leaves });
  }
  const launch = (f: typeof form) => {
    error("");
    editorVersion.current = snapshot.revision;
    edit(undefined);
    pick(undefined);
    open(f);
  };
  return (
    <main className="wrap">
      <div className="heading">
        <div>
          <span className="kicker">
            <i /> NO NOSSO RITMO
          </span>
          <h1>
            Nosso calendário<span>.</span>
          </h1>
          {guest ? (
            <p>
              Escala e folgas ficam neste navegador. Compromissos e trocas duram
              até recarregar.
            </p>
          ) : !writable ? (
            <p>Somente leitura</p>
          ) : null}
        </div>
        {writable && (
          <div className="actions">
            <button onClick={() => launch("rule")}>
              <SlidersHorizontal size={16} /> Escala
            </button>
            <button
              className="primary"
              disabled={!db.rules.length}
              onClick={() => launch("event")}
            >
              <Plus size={17} /> Compromisso
            </button>
          </div>
        )}
      </div>
      {err && !form && <p role="alert">{err}</p>}
      {!db.rules.length && writable && (
        <section className="setup card">
          <Moon />
          <div>
            <h3>Como funciona sua escala?</h3>
            <p>Escolha o ciclo de trabalho e informe quando ele começa.</p>
          </div>
          <button onClick={() => launch("rule")}>Configurar escala</button>
        </section>
      )}
      {db.rules.length > 0 && now > 0 && (
        <Availability db={db} now={now} select={select} />
      )}
      <div className="board">
        <section className="calendar card">
          <div className="calhead">
            <h2>{monthName(day)}</h2>
            <div className="actions">
              <button
                className="arrow"
                aria-label="Mês anterior"
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft />
              </button>
              <button onClick={() => select(today())}>Hoje</button>
              <button
                className="arrow"
                aria-label="Próximo mês"
                onClick={() => changeMonth(1)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="grid">
            {weekdays.map((w) => (
              <strong key={w}>{w}</strong>
            ))}
            {dates.map((d) => {
              const configured = db.rules.length > 0;
              const { state, name, label } = monthDay(db, d, turns);
              const Icon = dayIcons[state];
              return (
                <button
                  key={d}
                  aria-current={dateAt(now) === d ? "date" : undefined}
                  aria-pressed={day === d}
                  title={pretty(d, { dateStyle: "full" })}
                  aria-label={[
                    pretty(d, { dateStyle: "full" }),
                    ...(configured
                      ? [name, ...(label === name ? [] : [label])]
                      : []),
                  ].join(", ")}
                  onClick={() => select(d)}
                  className={
                    "cell " +
                    (configured ? "day-" + state + " " : "") +
                    (day === d ? "selected " : "") +
                    (d.slice(0, 7) !== day.slice(0, 7) ? "muted" : "")
                  }
                >
                  <b>{Number(d.slice(-2))}</b>
                  {configured && (
                    <>
                      <Icon className="day-icon" size={18} aria-hidden="true" />
                      <span className="cell-title">{label}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
          {db.rules.length > 0 && (
            <div className="legend month-key">
              {(["busy", "partial", "open"] as const).map((state) => {
                const Icon = dayIcons[state];
                return (
                  <span key={state} className={"day-" + state}>
                    <Icon size={14} aria-hidden="true" />
                    {dayNames[state]}
                  </span>
                );
              })}
            </div>
          )}
        </section>
        <aside className="card detail">
          {db.rules.length ? (
            <span className={"day-state day-" + selectedState.state}>
              <SelectedIcon size={16} />
              {selectedState.name}
            </span>
          ) : (
            <CalendarDays className="accent" />
          )}
          <h2>{pretty(day, { day: "numeric", month: "long" })}</h2>
          <p className="weekday">{pretty(day, { weekday: "long" })}</p>
          {db.rules.length > 0 && <Routine parts={dailyRoutine(db, day)} />}
          {!db.rules.length && <p className="chip">Escala a configurar</p>}
          {dayShifts.map((s) => (
            <div className="item" key={s.key}>
              <b>
                <Moon size={15} />{" "}
                {db.leaves.includes(s.key) ? "Folga" : "Plantão"}
              </b>
              <p>{labelDate(s)}</p>
              {writable && (
                <button
                  onClick={() => {
                    launch("shift");
                    pick(s);
                  }}
                >
                  Ajustar plantão
                </button>
              )}
              {writable && s.date === day && (
                <button onClick={() => toggleLeave(s)}>
                  {db.leaves.includes(s.key)
                    ? "Desmarcar folga"
                    : "Marcar folga"}
                </button>
              )}
            </div>
          ))}
          {writable && db.rules.length > 0 && (
            <button className="link" onClick={() => launch("shift")}>
              <Plus size={15} /> Plantão extra
            </button>
          )}
          <h3 className="sub">
            <NotebookPen size={16} /> Compromissos
          </h3>
          {!events.length && <p>Nenhum compromisso neste dia.</p>}
          {events.map((e) =>
            !writable ? (
              <p key={e.id}>
                {e.title} ·{" "}
                {e.allDay
                  ? "Dia inteiro"
                  : e.start.replace("T", " ") + " – " + e.end.replace("T", " ")}
              </p>
            ) : (
              <button
                className="eventrow"
                key={e.id}
                onClick={() => {
                  launch("event");
                  edit(e);
                }}
              >
                {e.title}
                <ChevronRight size={15} />
              </button>
            ),
          )}
        </aside>
      </div>
      {form && (
        <Editor
          key={form + (editing?.id || "") + (selectedShift?.key || "")}
          mode={form}
          day={day}
          db={db}
          event={editing}
          shift={selectedShift}
          save={save}
          close={() => open("")}
          err={err}
        />
      )}
    </main>
  );
}
type EditorProps = {
  mode: "rule" | "event" | "shift";
  day: string;
  db: Agenda;
  event?: CalEvent;
  shift?: Shift;
  save: (db: Agenda) => Promise<void>;
  close: () => void;
  err: string;
};
function Editor({
  mode,
  day,
  db,
  event,
  shift,
  save,
  close,
  err,
}: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const current =
    [...db.rules]
      .sort((a, b) => b.date.localeCompare(a.date))
      .find((r) => r.date <= day) ?? db.rules[0];
  const [model, setModel] = useState(
    current ? (matchingPreset(current)?.id ?? "custom") : "",
  );
  const preset = presets.find((p) => p.id === model);
  const [work, setWork] = useState(current?.work ?? 1);
  const [off, setOff] = useState(current?.off ?? 1);
  const [date, setDate] = useState(
      shift?.date ??
        event?.start.slice(0, 10) ??
        (mode === "rule" && !current ? "" : day),
    ),
    [last, setLast] = useState(
      event?.allDay
        ? addDays(event.end.slice(0, 10), -1)
        : (event?.end.slice(0, 10) ?? day),
    );
  const [start, from] = useState(
    event?.start.slice(11) ??
      (shift
        ? hour(shift.start)
        : mode === "event"
          ? "12:00"
          : (current?.start ?? "19:00")),
  );
  const [end, to] = useState(
    event?.end.slice(11) ??
      (shift
        ? hour(shift.end)
        : mode === "event"
          ? "13:00"
          : (current?.end ?? "07:00")),
  );
  const ruleEnd = preset?.hours ? endAfter(start, preset.hours) : end;
  function chooseModel(id: string) {
    const choice = presets.find((p) => p.id === id);
    if (preset?.hours) to(ruleEnd);
    if (choice) {
      setWork(choice.work);
      setOff(choice.off);
    }
    setModel(id);
  }
  const [allDay, all] = useState(event?.allDay ?? false),
    [title, name] = useState(event?.title ?? ""),
    [before, prep] = useState(current?.before ?? 120),
    [after, rest] = useState<string | number>(current?.after ?? ""),
    [msg, notify] = useState("");
  const begin = date + "T" + (allDay ? "00:00" : start),
    finish = allDay && last ? addDays(last, 1) + "T00:00" : last + "T" + end;
  const valid =
    Number.isFinite(minute(begin)) &&
    Number.isFinite(minute(finish)) &&
    minute(begin) < minute(finish);
  const hits = mode === "event" && valid ? evaluate(db, begin, finish) : [];
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    notify("");
    if (mode === "event") {
      if (!valid || !title.trim()) {
        notify("Informe o título e um fim posterior ao início.");
        return;
      }
      const next = {
        id: event?.id ?? crypto.randomUUID(),
        title: title.trim(),
        start: begin,
        end: finish,
        allDay,
      };
      await save({
        ...db,
        events: [...db.events.filter((x) => x.id !== next.id), next],
      });
      return;
    }
    if (mode === "rule") {
      await save({
        ...db,
        rules: [
          ...db.rules.filter((r) => r.date !== date),
          {
            date,
            start,
            end: ruleEnd,
            before,
            after: Number(after),
            work,
            off,
          },
        ],
      });
      return;
    }
    const id = shift?.key ?? "extra-" + crypto.randomUUID();
    const adj = { key: id, date, start, end };
    const next = {
      ...db,
      adjustments: [...db.adjustments.filter((a) => a.key !== id), adj],
    };
    const nearby = shifts(next, addDays(date, -1), addDays(date, 1));
    const moved = nearby.find((s) => s.key === id)!;
    if (
      nearby.some(
        (s) => s.key !== id && overlaps(s.start, s.end, moved.start, moved.end),
      )
    ) {
      notify(
        "Já existe um plantão nesse intervalo. Ajuste o horário ou a data.",
      );
      return;
    }
    await save(next);
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialoghead">
        <span className="iconbox">
          {mode === "event" ? <NotebookPen /> : <Moon />}
        </span>
        <button type="button" onClick={close} aria-label="Fechar">
          <X size={18} />
        </button>
      </div>
      <h2>
        {mode === "event"
          ? event
            ? "Editar compromisso"
            : "Novo compromisso"
          : mode === "rule"
            ? db.rules.length
              ? "Alterar escala"
              : "Configurar escala"
            : shift
              ? "Ajustar plantão"
              : "Plantão extra"}
      </h2>
      <form onSubmit={submit}>
        {mode === "event" && (
          <>
            <label>
              Título
              <input
                autoFocus
                required
                value={title}
                onChange={(e) => name(e.target.value)}
                placeholder="Ex.: Viagem de fim de semana"
              />
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => all(e.target.checked)}
              />
              Dia inteiro
            </label>
          </>
        )}
        {mode === "rule" && (
          <>
            <label>
              Modelo de escala
              <select
                required
                value={model}
                onChange={(e) => chooseModel(e.target.value)}
              >
                <option value="" disabled>
                  Selecione um modelo
                </option>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Personalizada</option>
              </select>
            </label>
            {model === "custom" && (
              <div className="fields">
                <label>
                  Dias de trabalho seguidos
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={work || ""}
                    onChange={(e) => setWork(Number(e.target.value))}
                  />
                </label>
                <label>
                  Dias de descanso seguidos
                  <input
                    type="number"
                    required
                    min={1}
                    max={365}
                    value={off || ""}
                    onChange={(e) => setOff(Number(e.target.value))}
                  />
                </label>
              </div>
            )}
          </>
        )}
        {mode === "rule" && (
          <p>
            {db.rules.length
              ? "A nova sequência vale a partir do plantão informado."
              : "Informe o primeiro dia de trabalho de um ciclo."}
          </p>
        )}
        <div className="fields">
          <label>
            {mode === "rule"
              ? "Primeiro plantão do ciclo"
              : mode === "event"
                ? "Primeiro dia"
                : "Data de entrada"}
            <input
              required
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (last < e.target.value) setLast(e.target.value);
              }}
            />
          </label>
          {mode === "event" && (
            <label>
              Último dia
              <input
                required
                type="date"
                min={date}
                value={last}
                onChange={(e) => setLast(e.target.value)}
              />
            </label>
          )}
        </div>
        {!allDay && (
          <div className="fields">
            <label>
              {mode === "event" ? "Início" : "Entrada"}
              <input
                required
                type="time"
                value={start}
                onChange={(e) => from(e.target.value)}
              />
            </label>
            <label>
              {mode === "event" ? "Fim" : "Saída"}
              <input
                required
                type="time"
                value={mode === "rule" ? ruleEnd : end}
                readOnly={mode === "rule" && Boolean(preset?.hours)}
                onChange={(e) => to(e.target.value)}
              />
            </label>
          </div>
        )}
        {mode !== "event" &&
          start &&
          (mode === "rule" ? ruleEnd : end) <= start && (
            <p>A saída é no dia seguinte.</p>
          )}
        {mode === "rule" && (
          <div className="fields">
            <label>
              Preparo antes (min)
              <input
                type="number"
                required
                min="0"
                max="1440"
                value={before}
                onChange={(e) => prep(Number(e.target.value))}
              />
            </label>
            <label>
              Descanso depois (min)
              <input
                type="number"
                required
                min="0"
                max="1440"
                placeholder="Ex.: 240"
                value={after}
                onChange={(e) => rest(e.target.value)}
              />
            </label>
          </div>
        )}
        {mode === "event" && (
          <section className="result" aria-live="polite">
            <h3>
              <Clock3 size={16} /> Disponibilidade
            </h3>
            {!valid ? (
              <p>Confira as datas e horários.</p>
            ) : !hits.length ? (
              <p>
                <Check size={15} /> Horário livre na escala.
              </p>
            ) : (
              hits.map((h) => (
                <div key={h.shift.key}>
                  <b>
                    {h.kind === "work"
                      ? "Precisa de folga"
                      : h.kind === "covered"
                        ? "Folga marcada"
                        : h.kind === "prep"
                          ? "Coincide com o preparo"
                          : "Coincide com o descanso"}
                  </b>
                  <p>Plantão de {labelDate(h.shift)}</p>
                </div>
              ))
            )}
          </section>
        )}
        {(msg || err) && <p role="alert">{msg || err}</p>}
        <button className="primary">
          {"Salvar " +
            (mode === "rule"
              ? "escala"
              : mode === "event"
                ? "compromisso"
                : "plantão")}
          <Check size={16} />
        </button>
        {event && (
          <button
            type="button"
            className="link danger"
            onClick={() => {
              if (confirm("Excluir este compromisso?"))
                void save({
                  ...db,
                  events: db.events.filter((e) => e.id !== event.id),
                });
            }}
          >
            Excluir compromisso
          </button>
        )}
      </form>
    </dialog>
  );
}
