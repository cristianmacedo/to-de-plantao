import type { Rule } from "./calendar.types";

const key = "todeplantao.escala.v1";
const legacyKey = "todeplantao.agenda.v1";

function readRules(raw: string | null): Rule[] {
  if (!raw) return [];
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data?.rules)) return [];
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  const duration = (v: number) => Number.isInteger(v) && v >= 0 && v <= 1440;
  return data.rules.flatMap((rule: Rule) => {
    if (!rule) return [];
    const { date, start, end, before, after } = rule;
    const hasCycle = rule.work !== undefined || rule.off !== undefined;
    if (
      hasCycle &&
      ![rule.work, rule.off].every(
        (v) => Number.isInteger(v) && v >= 1 && v <= 365,
      )
    )
      return [];
    const day = new Date(date + "T00:00:00Z");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(day.getTime()) ||
      day.toISOString().slice(0, 10) !== date ||
      !time.test(start) ||
      !time.test(end) ||
      (!hasCycle && start === end) ||
      !duration(before) ||
      !duration(after)
    )
      return [];
    return [
      {
        date,
        start,
        end,
        before,
        after,
        ...(hasCycle ? { work: rule.work, off: rule.off } : {}),
      },
    ];
  });
}

export function readLeaves(raw: string | null): string[] {
  if (!raw) return [];
  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    return [];
  }
  if (!Array.isArray(data?.leaves)) return [];
  return [
    ...new Set<string>(
      data.leaves.filter((v: unknown) => typeof v === "string"),
    ),
  ];
}

export function saveRules(storage: Storage, rules: Rule[]) {
  storage.setItem(key, JSON.stringify({ rules, leaves: loadLeaves(storage) }));
}

export function saveLeaves(storage: Storage, leaves: string[]) {
  storage.setItem(key, JSON.stringify({ rules: loadRules(storage), leaves }));
}

export function loadRules(storage: Storage): Rule[] {
  const current = storage.getItem(key);
  if (current !== null) return readRules(current);
  const legacy = storage.getItem(legacyKey);
  const rules = readRules(legacy);
  if (legacy !== null) {
    if (rules.length) storage.setItem(key, JSON.stringify({ rules }));
    storage.removeItem(legacyKey);
  }
  return rules;
}

export function loadLeaves(storage: Storage): string[] {
  return readLeaves(storage.getItem(key));
}
