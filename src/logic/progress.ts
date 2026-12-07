// XP, Level und Wolf werden immer aus den Haken berechnet, nie hochgezählt.
// Dadurch kann man durch An- und Abhaken nichts sammeln, und „Rückgängig“ stimmt immer.

import { addDays, type DayKey } from './date.ts';
import { doneByDay, dueHabits, activeDays } from './habits.ts';
import type { DoneMap, Habit } from './types.ts';

// Seit 0.25.0 (Wunsch der Nutzerin 1.12.2026): Punkte kommen hauptsächlich vom Dranbleiben, nicht von der Zahl der Gewohnheiten –
// wer 3 Gewohnheiten hat, kommt genauso schnell voran wie jemand mit 12.
export const XP_DAY_ACTIVE = 30; // heute mindestens ein Haken
export const XP_STREAK = 10; // gestern auch dabei
export const XP_DAY_BONUS = 20; // alles Fällige erledigt (egal wie viele)
export const XP_PER_DONE = 5; // kleiner Bonus je Haken …
export const XP_MAX_DONE_PER_DAY = 3; // … höchstens drei am Tag

export function xpForDay(habits: Habit[], done: DoneMap, day: DayKey, doneIds: string[], prevActive: boolean): number {
  if (!doneIds.length) return 0;
  const due = dueHabits(habits, day);
  const allDone = due.length > 0 && due.every((h) => doneIds.includes(h.id));
  return XP_DAY_ACTIVE + (prevActive ? XP_STREAK : 0) + (allDone ? XP_DAY_BONUS : 0) + Math.min(doneIds.length, XP_MAX_DONE_PER_DAY) * XP_PER_DONE;
}

export function totalXp(habits: Habit[], done: DoneMap): number {
  const m = doneByDay(habits, done);
  let xp = 0;
  for (const [day, ids] of m) xp += xpForDay(habits, done, day, ids, (m.get(addDays(day, -1)) || []).length > 0);
  return xp;
}

export function xpToday(habits: Habit[], done: DoneMap, today: DayKey): number {
  const m = doneByDay(habits, done);
  return xpForDay(habits, done, today, m.get(today) || [], (m.get(addDays(today, -1)) || []).length > 0);
}

/** Gesamt-XP, die Level n braucht (Level 1 = 0, Level n ≥ 2 = 50 · n · (n + 1)). */
export function xpForLevel(n: number): number {
  return n <= 1 ? 0 : 50 * n * (n + 1);
}

export function levelInfo(xp: number): { level: number; from: number; to: number } {
  let n = 1;
  while (xp >= xpForLevel(n + 1)) n++;
  return { level: n, from: xpForLevel(n), to: xpForLevel(n + 1) };
}

export const WOLF_STAGES = [
  // Seit 0.16.0 wächst er langsamer und bleibt länger ein Welpe (Wunsch der Nutzerin); neue Stufe „Großer Welpe“
  // nom = „ein …“, dat = „bis zum …“
  { key: 'pup', days: 0, name: 'Kleiner Welpe', nom: 'kleiner Welpe', dat: 'kleinen Welpen' },
  { key: 'bigpup', days: 45, name: 'Großer Welpe', nom: 'großer Welpe', dat: 'großen Welpen' },
  { key: 'young', days: 120, name: 'Jungwolf', nom: 'Jungwolf', dat: 'Jungwolf' },
  { key: 'adult', days: 300, name: 'Erwachsener Wolf', nom: 'erwachsener Wolf', dat: 'erwachsenen Wolf' },
  { key: 'legend', days: 500, name: 'Legendärer Wolf', nom: 'legendärer Wolf', dat: 'legendären Wolf' },
] as const;

/** Wolf-Stufe nach aktiven Tagen; `kept` = früher schon erreichte Stufe (nie zurück). */
export function wolfStage(habits: Habit[], done: DoneMap, kept = 0) {
  const days = activeDays(habits, done).length;
  let i = 0;
  WOLF_STAGES.forEach((s, j) => {
    if (days >= s.days) i = j;
  });
  i = Math.max(i, kept);
  const next = WOLF_STAGES[i + 1];
  return { index: i, stage: WOLF_STAGES[i], activeDays: days, toNext: next ? Math.max(0, next.days - days) : 0, next };
}
