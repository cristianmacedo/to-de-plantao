import {empty} from "../lib/calendar.types.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { shifts, evaluate } from "../lib/calendar.ts";
const db = {
  ...empty,
  rules: [
    {
      date: "2026-11-30",
      start: "19:00",
      end: "07:00",
      before: 120,
      after: 240,
    },
  ],
};
const hits = (s, e) => evaluate(db, s, e).map((h) => h.kind);
test("almoço livre e preparo flexível", () => {
  assert.deepEqual(hits("2026-11-30T12:00", "2026-11-30T14:00"), []);
  assert.deepEqual(hits("2026-11-30T17:30", "2026-11-30T18:00"), ["prep"]);
});
test("os limites são abertos no fim", () => {
  assert.deepEqual(hits("2026-11-30T18:00", "2026-11-30T19:00"), ["prep"]);
  assert.deepEqual(hits("2026-12-01T07:00", "2026-12-01T10:00"), ["rest"]);
});
test("consulta encontra plantão no mês anterior", () => {
  assert.equal(
    evaluate(db, "2026-12-01T06:00", "2026-12-01T08:00")[0].shift.key,
    "2026-11-30",
  );
});
test("viagem distingue o plantão com folga do plantão que precisa de folga", () => {
  const agenda = {
    ...db,
    leaves: ["2026-11-30"],
  };
  const affected = evaluate(agenda, "2026-11-30T18:00", "2026-12-03T08:00");
  assert.deepEqual(
    affected.map(h => h.kind),
    ["covered", "work"],
  );
  for (const [a, b] of [
    ["2026-11-30T17:00", "2026-11-30T19:00"],
    ["2026-12-01T07:00", "2026-12-01T10:00"],
  ])
    assert.deepEqual(evaluate(agenda, a, b), []);
});
test("troca mantém identidade, mesmo fora da janela original", () => {
  const agenda = {
    ...db,
    adjustments: [
      { key: "2026-11-30", date: "2026-12-01", start: "13:00", end: "18:00" },
    ],
  };
  assert.deepEqual(
    shifts(agenda, "2026-11-30", "2026-12-02").map((s) => s.date),
    ["2026-12-01", "2026-12-02"],
  );
  assert.equal(shifts(agenda, "2026-12-01", "2026-12-01")[0].key, "2026-11-30");
});
test("nova escala preserva os plantões antes da vigência", () => {
  const agenda = {
    ...db,
    rules: [...db.rules, { ...db.rules[0], date: "2026-12-03" }],
  };
  assert.deepEqual(
    shifts(agenda, "2026-11-30", "2026-12-05").map((s) => s.date),
    ["2026-11-30", "2026-12-02", "2026-12-03", "2026-12-05"],
  );
});
test("ciclos respeitam o primeiro dia de trabalho e repetem antes e depois dele",()=>{
  for(const [work,off] of [[1,1],[1,2],[1,3],[5,2],[6,1],[3,4]]){
    const rule={...db.rules[0],work,off};
    const agenda={...db,rules:[rule]};
    const dates=shifts(agenda,"2026-11-29","2026-12-07").map(s=>s.date);
    assert.ok(!dates.includes("2026-11-29"));
    assert.equal(dates[work],new Date(Date.parse(rule.date)+(work+off)*86400000).toISOString().slice(0,10));
  }
});
test("plantão de 24h termina na manhã seguinte e respeita os dois dias de descanso",()=>{
  const agenda={...db,rules:[{...db.rules[0],start:"07:00",end:"07:00",work:1,off:2}]};
  const [shift]=shifts(agenda,"2026-11-30","2026-11-30");
  assert.equal(shift.end-shift.start,1440);
  assert.equal(evaluate(agenda,"2026-12-01T06:00","2026-12-01T07:00")[0].kind,"work");
  assert.deepEqual(evaluate(agenda,"2026-12-02T12:00","2026-12-02T13:00"),[]);
});

test("folgas dos dias 28 e 30 liberam as manhãs seguintes sem marcar novas folgas", async () => {
  const { shiftsForDay, dailyRoutine } = await import("../lib/calendar.ts");
  const agenda = {...db, leaves: ["2026-11-28", "2026-11-30"]};
  const turns = shifts(agenda, "2026-11-27", "2026-12-02");
  for (const date of ["2026-11-28", "2026-11-30"]) {
    assert.deepEqual(shiftsForDay(agenda, date, turns).map(s => s.key), [date]);
  }
  for (const day of ["2026-11-29", "2026-12-01"]) {
    assert.deepEqual(shiftsForDay(agenda, day, turns), []);
    assert.deepEqual(dailyRoutine(agenda, day).map(p => [p.kind, p.end-p.start]), [["free",1440]]);
  }
  assert.equal(shiftsForDay(db, "2026-12-01", turns)[0].key, "2026-11-30");
});
