import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));
vi.mock("@/app/actions/shelves", () => ({
  setCurrentPageAction: vi.fn(),
  setShelfAction: vi.fn(),
  removeFromShelfAction: vi.fn(),
}));

import { removeFromShelfAction } from "@/app/actions/shelves";
import type { Book } from "@/lib/open-library";
import type { ProgressBook } from "./book-progress";
import { SHELVES } from "@/lib/shelf";
import { ShelfSection } from "./shelf-section";

function makeBook(n: number, overrides: Partial<Book> = {}): Book {
  return {
    id: `/works/OL${n}W`,
    title: `Book ${n}`,
    authors: [`Author ${n}`],
    year: 2000 + n,
    coverId: null,
    ...overrides,
  };
}

describe("ShelfSection", () => {
  it.each([
    ["want_to_read", "Want to read"],
    ["reading", "Reading"],
    ["finished", "Finished"],
  ] as const)("renders a level-2 heading with label and count for %s", (shelf, label) => {
    render(<ShelfSection shelf={shelf} books={[makeBook(1), makeBook(2)]} />);
    const h = screen.getByRole("heading", { level: 2 });
    expect(h).toHaveTextContent(`${label} (2)`);
  });

  it("shows the empty message and a zero count when there are no books", () => {
    render(<ShelfSection shelf="reading" books={[]} />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Reading (0)");
    expect(screen.getByText("No books on this shelf yet.")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("does not show the empty message when it has books", () => {
    render(<ShelfSection shelf="reading" books={[makeBook(1)]} />);
    expect(screen.queryByText("No books on this shelf yet.")).not.toBeInTheDocument();
  });

  it("renders one BookCard per book, in the given order", () => {
    render(<ShelfSection shelf="finished" books={[makeBook(3), makeBook(1), makeBook(2)]} />);
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Book 3", "Book 1", "Book 2"]);
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });

  it.each(SHELVES)("passes the current shelf to each card so only %s is pressed", (shelf) => {
    render(<ShelfSection shelf={shelf} books={[makeBook(1), makeBook(2)]} />);
    for (const article of screen.getAllByRole("article")) {
      const pressed = within(article)
        .getAllByRole("button")
        .filter((b) => b.getAttribute("aria-pressed") === "true");
      expect(pressed).toHaveLength(1);
      expect(pressed[0]).toHaveTextContent(
        { want_to_read: "Want to read", reading: "Reading", finished: "Finished" }[shelf],
      );
    }
  });

  it("renders a Remove button on every card with an accessible name naming the title", () => {
    render(<ShelfSection shelf="reading" books={[makeBook(1), makeBook(2), makeBook(3)]} />);
    for (const article of screen.getAllByRole("article")) {
      const title = within(article).getByRole("heading", { level: 3 }).textContent;
      const remove = within(article).getByRole("button", {
        name: `Remove ${title} from your shelves`,
      });
      expect(remove.textContent).toBe("Remove");
    }
    expect(screen.getAllByRole("button", { name: /^Remove .* from your shelves$/ })).toHaveLength(3);
  });

  it("only the clicked card's Remove button calls the action, with that book's id", async () => {
    vi.mocked(removeFromShelfAction).mockReset();
    vi.mocked(removeFromShelfAction).mockResolvedValue({ ok: false });
    const user = userEvent.setup();
    render(<ShelfSection shelf="reading" books={[makeBook(1), makeBook(2), makeBook(3)]} />);

    await user.click(screen.getByRole("button", { name: "Remove Book 2 from your shelves" }));

    expect(removeFromShelfAction).toHaveBeenCalledTimes(1);
    expect(removeFromShelfAction).toHaveBeenCalledWith({ workId: "/works/OL2W" });
    // Failure leaves every card in place and shows the alert only in the clicked card.
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't remove. Please try again.");
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    const articles = screen.getAllByRole("article");
    expect(within(articles[1]).getByRole("alert")).toBeInTheDocument();
    expect(within(articles[0]).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(articles[2]).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(articles[0]).getByRole("button", { name: /^Remove/ })).toBeEnabled();
  });

  it("renders no Remove buttons when the shelf is empty", () => {
    render(<ShelfSection shelf="reading" books={[]} />);
    expect(screen.queryByRole("button", { name: /Remove/ })).not.toBeInTheDocument();
  });

  it("shows the progress form only on Reading cards, and Remove on every card", () => {
    const progress = (n: number): ProgressBook =>
      makeBook(n, {}) as ProgressBook;
    for (const shelf of SHELVES) {
      const { unmount } = render(
        <ShelfSection shelf={shelf} books={[progress(1), progress(2)]} />,
      );
      expect(screen.getAllByRole("button", { name: /^Remove .* from your shelves$/ })).toHaveLength(2);
      expect(screen.queryAllByLabelText(/^Current page for /)).toHaveLength(
        shelf === "reading" ? 2 : 0,
      );
      unmount();
    }
  });

  it("shows dates from progress fields in the card", () => {
    const book: ProgressBook = {
      ...makeBook(1),
      currentPage: 7,
      startedAt: Date.parse("2026-11-19T02:00:00Z"),
      finishedAt: null,
    };
    render(<ShelfSection shelf="reading" books={[book]} />);
    const article = screen.getByRole("article");
    expect(within(article).getByText("Started 18 Nov 2026")).toBeInTheDocument();
    expect(within(article).getByLabelText("Current page for Book 1")).toHaveValue(7);
  });
});
