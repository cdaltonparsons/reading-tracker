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
