import { DAY } from "./dates.js";

export const RANGES = ["7d", "30d", "90d", "12m"] as const;
export type Range = (typeof RANGES)[number];
export type Metric = { current: number; previous: number; series: { t: string; v: number }[] };
export type Attention = { count: number; title: string; text: string; href: string; tone?: "urgent" | "normal" };
export type Activity = { type: string; at: Date; text: string; by: string | null; href: string };

export const parseRange = (value: unknown): Range => (RANGES.includes(value as Range) ? (value as Range) : "30d");

type Window = { start: number; previous: number; end: number; buckets: { t: string; from: number; to: number }[] };

export function windowOf(range: Range, now = Date.now()): Window {
  if (range === "12m") {
    const today = new Date(now);
    const months = Array.from({ length: 12 }, (_, i) => Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11 + i, 1));
    const first = new Date(months[0]);
    return {
      start: months[0],
      previous: Date.UTC(first.getUTCFullYear() - 1, first.getUTCMonth(), 1),
      end: now,
      buckets: months.map((from, i) => ({ t: new Date(from).toISOString().slice(0, 7), from, to: months[i + 1] ?? now + 1 })),
    };
  }
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 91;
  const size = range === "90d" ? 7 : 1;
  const start = now - days * DAY;
  return {
    start,
    previous: start - days * DAY,
    end: now,
    buckets: Array.from({ length: days / size }, (_, i) => {
      const from = start + i * size * DAY;
      return { t: new Date(from).toISOString().slice(0, 10), from, to: Math.min(from + size * DAY, now + 1) };
    }),
  };
}

export function metricOf(rows: { at: Date; v: number }[], window: Window): Metric {
  let current = 0;
  let previous = 0;
  const series = window.buckets.map((bucket) => ({ t: bucket.t, v: 0 }));
  for (const row of rows) {
    const time = row.at.getTime();
    if (time >= window.start && time <= window.end) {
      current += row.v;
      const index = window.buckets.findIndex((bucket) => time >= bucket.from && time < bucket.to);
      if (index >= 0) series[index].v += row.v;
    } else if (time >= window.previous && time < window.start) {
      previous += row.v;
    }
  }
  return { current, previous, series };
}

export const since = (window: Window) => new Date(window.previous);

export function newestFirst(events: Activity[], limit = 14) {
  return events.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
}
