// Dates are stored as UTC milliseconds but shown in one fixed zone, so the
// output doesn't depend on the server's own time zone. Eastern is EST in
// winter and EDT in summer.
export const DISPLAY_TIME_ZONE = "America/New_York";

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: DISPLAY_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

// For example "18 Nov 2026". The parts are put together by hand because the
// en-GB locale spells September "Sept", while en-US always gives "Sep".
export function formatDate(ms: number): string {
  const parts = formatter.formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("year")}`;
}

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: DISPLAY_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

// The wall-clock fields of an instant in the display zone, as numbers.
function zonedFields(ms: number) {
  const parts = partsFormatter.formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

// How far the display zone is ahead of UTC at this instant, in milliseconds
// (negative for New York). Read the wall clock as if it were UTC, then
// subtract the real instant (whole seconds, as the wall clock has no ms).
function offsetAt(ms: number): number {
  const f = zonedFields(ms);
  const wallAsUtc = Date.UTC(
    f.year,
    f.month - 1,
    f.day,
    f.hour,
    f.minute,
    f.second,
  );
  return wallAsUtc - Math.floor(ms / 1000) * 1000;
}

// The calendar year of an instant in the display zone. For example
// 2027-01-01T04:59:59.999Z is still 2026 in New York.
export function yearInDisplayZone(ms: number): number {
  return zonedFields(ms).year;
}

// The UTC instant when the display zone's wall clock reads midnight on 1 Jan.
// Guess using the offset at the UTC midnight, then re-check the offset at the
// guess, so the result stays right if the offset differs between the two.
function startOfYear(year: number): number {
  const wall = Date.UTC(year, 0, 1);
  const guess = wall - offsetAt(wall);
  return wall - offsetAt(guess);
}

// start is inclusive and end is exclusive (midnight starting the next year).
// For 2026 in New York: start = 2026-01-01T05:00Z, end = 2027-01-01T05:00Z.
export function yearRangeInDisplayZone(year: number): {
  start: number;
  end: number;
} {
  return { start: startOfYear(year), end: startOfYear(year + 1) };
}
