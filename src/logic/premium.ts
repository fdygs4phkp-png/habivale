// Premium über Codes (später Abo): der Server kennt „gültig bis“, die App leitet daraus premium an/aus ab.
import type { AppState } from './types.ts';

/** Premium-Stand vom Server übernehmen (nur wenn es eine Freischaltung gibt; ohne bleibt der alte Test-Schalter). */
export function applyPremiumUntil(st: AppState, untilIso: string | null, now = Date.now()): AppState {
  if (!untilIso) return st;
  const until = Date.parse(untilIso);
  if (!Number.isFinite(until)) return st;
  const on = until > now;
  if (st.premium === on && st.premiumUntil === until) return st;
  return { ...st, premium: on, premiumUntil: until, sMt: now };
}

