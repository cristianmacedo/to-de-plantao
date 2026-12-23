import { createClient } from "@supabase/supabase-js";
import type { Agenda } from "./calendar.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const cloud =
  url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;
export type Role = "owner" | "editor" | "reader";
export type Snapshot = { agenda: Agenda; revision: number; role: Role };
export type Calendar = { id: string; name: string; owner_id: string };
export async function call<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await cloud!.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
export const hasData = (agenda: Agenda) =>
  Boolean(
    agenda.rules.length ||
    agenda.leaves.length ||
    agenda.adjustments.length ||
    agenda.events.length,
  );
export function mergeAgenda(existing: Agenda, local: Agenda): Agenda {
  function combine<T>(first: T[], second: T[], id: (x: T) => string) {
    return [
      ...new Map(
        [...first, ...second].map((item) => [id(item), item]),
      ).values(),
    ];
  }
  return {
    rules: combine(existing.rules, local.rules, (r) => r.date),
    adjustments: combine(existing.adjustments, local.adjustments, (a) => a.key),
    events: combine(existing.events, local.events, (e) => e.id),
    leaves: [...new Set([...existing.leaves, ...local.leaves])],
  };
}
