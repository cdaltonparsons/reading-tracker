import { describe, expect, it } from "vitest";
import {
  DISPLAY_TIME_ZONE,
  formatDate,
  yearInDisplayZone,
  yearRangeInDisplayZone,
} from "./dates";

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

describe("yearInDisplayZone and yearRangeInDisplayZone", () => {
  const DAY = 24 * 60 * 60 * 1000;

  it("is still 2026 one millisecond before New York midnight", () => {
    expect(yearInDisplayZone(Date.UTC(2027, 0, 1, 4, 59, 59, 999))).toBe(2026);
  });

  it("is 2027 exactly at New York midnight", () => {
    expect(yearInDisplayZone(Date.UTC(2027, 0, 1, 5))).toBe(2027);
  });

  it("returns the same year for instants in the middle of the year", () => {
    expect(yearInDisplayZone(Date.UTC(2026, 6, 1, 12))).toBe(2026);
    expect(yearInDisplayZone(Date.UTC(2026, 5, 15, 0))).toBe(2026);
  });

  it("gives the exact range for 2026", () => {
    expect(yearRangeInDisplayZone(2026)).toEqual({
      start: Date.UTC(2026, 0, 1, 5),
      end: Date.UTC(2027, 0, 1, 5),
    });
  });

  it("treats end as exclusive", () => {
    const { start, end } = yearRangeInDisplayZone(2026);
    expect(yearInDisplayZone(start)).toBe(2026);
    expect(yearInDisplayZone(start - 1)).toBe(2025);
    expect(yearInDisplayZone(end - 1)).toBe(2026);
    expect(yearInDisplayZone(end)).toBe(2027);
  });

  it("spans 365 days in a non-leap year", () => {
    const { start, end } = yearRangeInDisplayZone(2026);
    expect(end - start).toBe(365 * DAY);
  });

  it("spans 366 days in a leap year", () => {
    const { start, end } = yearRangeInDisplayZone(2028);
    expect(end - start).toBe(366 * DAY);
  });

  it("makes each year's end equal the next year's start (1990 to 2099)", () => {
    for (let year = 1990; year <= 2099; year++) {
      const current = yearRangeInDisplayZone(year);
      const next = yearRangeInDisplayZone(year + 1);
      expect(current.end).toBe(next.start);
      expect(current.start).toBeLessThan(current.end);
      expect(yearInDisplayZone(current.start)).toBe(year);
      expect(yearInDisplayZone(current.end - 1)).toBe(year);
    }
  });

  it("counts a late-evening finish on 31 Dec in its own year", () => {
    const finished = Date.parse("2026-12-31T23:30:00-05:00");
    expect(finished).toBe(Date.UTC(2027, 0, 1, 4, 30));
    expect(yearInDisplayZone(finished)).toBe(2026);
    const { start, end } = yearRangeInDisplayZone(2026);
    expect(finished >= start && finished < end).toBe(true);
  });
});
