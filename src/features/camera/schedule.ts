// Daily auto-capture times <-> the gateway's cron expressions ("M H * * *", Vietnam time).
// Same rules as the Web client (src/lib/camera/schedule.ts).

export const PRESET_TIMES = ["06:00", "08:00", "10:00", "12:00", "14:00", "16:00"] as const;
export const MAX_SCHEDULE_SLOTS = 12;
export const DAYLIGHT = { from: "06:00", to: "18:00" } as const;

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DAILY_CRON = /^(\d{1,2}) (\d{1,2}) \* \* \*$/;

export function normalizeTime(input: string): string | null {
  const match = /^(\d{1,2})[:h.](\d{2})$/.exec(input.trim());
  if (!match) return null;
  const time = `${match[1].padStart(2, "0")}:${match[2]}`;
  return TIME.test(time) ? time : null;
}

export function timeToCron(time: string): string | null {
  const match = TIME.exec(time.trim());
  return match ? `${Number(match[2])} ${Number(match[1])} * * *` : null;
}

export function cronToTime(cron: string): string | null {
  const match = DAILY_CRON.exec(cron.trim());
  if (!match) return null;
  const minute = Number(match[1]);
  const hour = Number(match[2]);
  if (minute > 59 || hour > 23) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function isDaylight(time: string) {
  return time >= DAYLIGHT.from && time <= DAYLIGHT.to;
}

export function slotTimes(extra: Iterable<string>): string[] {
  return [...new Set([...PRESET_TIMES, ...extra])].filter((time) => TIME.test(time)).sort();
}

export function schedulePayload(selected: Iterable<string>) {
  return [...new Set(selected)]
    .filter((time) => TIME.test(time))
    .sort()
    .map((time) => ({ cron_expression: timeToCron(time)!, label: time, enabled: true }));
}
