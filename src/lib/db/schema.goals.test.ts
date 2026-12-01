// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { books, yearlyGoals, type NewBookRow } from "./schema";
import { createTestDb } from "./test-db";

let db: Awaited<ReturnType<typeof createTestDb>>["db"];
let close: () => void;

beforeEach(async () => {
  ({ db, close } = await createTestDb());
});
afterEach(() => close());

describe("yearlyGoals schema", () => {
  it("round-trips a row with numbers coming back as numbers", async () => {
    await db.insert(yearlyGoals).values({ year: 2026, target: 24 });
    const [got] = await db.select().from(yearlyGoals);
    expect(got).toEqual({ year: 2026, target: 24 });
    expect(typeof got.year).toBe("number");
    expect(typeof got.target).toBe("number");
  });

  it("rejects a second row for the same year", async () => {
    await db.insert(yearlyGoals).values({ year: 2026, target: 24 });
    await expect(
      db.insert(yearlyGoals).values({ year: 2026, target: 30 }),
    ).rejects.toThrow();
    const rows = await db.select().from(yearlyGoals);
    expect(rows).toEqual([{ year: 2026, target: 24 }]);
  });

  it("rejects a target of 0", async () => {
    await expect(
      db.insert(yearlyGoals).values({ year: 2026, target: 0 }),
    ).rejects.toThrow();
    expect(await db.select().from(yearlyGoals)).toHaveLength(0);
  });

  it("rejects a target of -1", async () => {
    await expect(
      db.insert(yearlyGoals).values({ year: 2026, target: -1 }),
    ).rejects.toThrow();
    expect(await db.select().from(yearlyGoals)).toHaveLength(0);
  });

  it("accepts a target of 1 (the boundary)", async () => {
    await db.insert(yearlyGoals).values({ year: 2026, target: 1 });
    const [got] = await db.select().from(yearlyGoals);
    expect(got.target).toBe(1);
  });

  it("deletes a row", async () => {
    await db.insert(yearlyGoals).values({ year: 2026, target: 24 });
    await db.delete(yearlyGoals).where(eq(yearlyGoals.year, 2026));
    expect(await db.select().from(yearlyGoals)).toHaveLength(0);
  });

  it("does not affect another year when inserting or deleting", async () => {
    await db.insert(yearlyGoals).values({ year: 2025, target: 12 });
    await db.insert(yearlyGoals).values({ year: 2026, target: 24 });
    const rows = await db.select().from(yearlyGoals).orderBy(yearlyGoals.year);
    expect(rows).toEqual([
      { year: 2025, target: 12 },
      { year: 2026, target: 24 },
    ]);

    await db.delete(yearlyGoals).where(eq(yearlyGoals.year, 2026));
    expect(await db.select().from(yearlyGoals)).toEqual([
      { year: 2025, target: 12 },
    ]);
  });

  it("rejects a missing target", async () => {
    await expect(
      // @ts-expect-error target is required
      db.insert(yearlyGoals).values({ year: 2026 }),
    ).rejects.toThrow();
  });
});

describe("books table is unchanged by the goals migration", () => {
  it("still inserts and reads back a book with a valid shelf", async () => {
    const book: NewBookRow = {
      workId: "/works/OL1W",
      title: "Dune",
      authors: ["A", "B"],
      year: 1965,
      coverId: 123,
      shelf: "finished",
      addedAt: 1,
      updatedAt: 2,
    };
    await db.insert(books).values(book);
    const [got] = await db.select().from(books);
    expect(got).toEqual({
      ...book,
      currentPage: null,
      startedAt: null,
      finishedAt: null,
    });
  });
});
