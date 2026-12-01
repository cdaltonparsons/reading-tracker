import { describe, expect, it } from "vitest";
import { DISPLAY_TIME_ZONE, formatDate } from "./dates";

describe("formatDate", () => {
  it("uses America/New_York as the display zone", () => {
    expect(DISPLAY_TIME_ZONE).toBe("America/New_York");
  });

  it("gives the New York date for a timestamp just after midnight UTC (EST)", () => {
    expect(formatDate(Date.parse("2026-11-19T02:00:00Z"))).toBe("18 Nov 2026");
  });

  it("uses EDT in summer and still gives the New York calendar date", () => {
    expect(formatDate(Date.parse("2026-07-05T03:30:00Z"))).toBe("4 Jul 2026");
  });

  it("has no leading zero on the day", () => {
    expect(formatDate(Date.parse("2026-09-05T15:00:00Z"))).toBe("5 Sep 2026");
  });

  it("spells September as Sep", () => {
    expect(formatDate(Date.parse("2026-09-20T15:00:00Z"))).toBe("20 Sep 2026");
  });

  it("rolls over the year at New York midnight, not UTC midnight", () => {
    expect(formatDate(Date.parse("2027-01-01T04:59:59Z"))).toBe("31 Dec 2026");
    expect(formatDate(Date.parse("2027-01-01T05:00:00Z"))).toBe("1 Jan 2027");
  });

  it("formats the epoch in New York time", () => {
    expect(formatDate(0)).toBe("31 Dec 1969");
  });
});
