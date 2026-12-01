import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/app/actions/shelves", () => ({ setCurrentPageAction: vi.fn() }));

import { formatDate } from "@/lib/dates";
import { BookProgress, type ProgressBook } from "./book-progress";

const STARTED = Date.parse("2026-11-19T02:00:00Z"); // 18 Nov 2026 in New York
const FINISHED = Date.parse("2026-07-05T03:30:00Z"); // 4 Jul 2026 in New York

function makeBook(overrides: Partial<ProgressBook> = {}): ProgressBook {
  return {
    id: "/works/OL1W",
    title: "Dune",
    authors: ["Frank Herbert"],
    year: 1965,
    coverId: null,
    ...overrides,
  };
}

const pageInput = () => screen.queryByLabelText("Current page for Dune") as HTMLInputElement | null;

describe("BookProgress", () => {
  describe("reading", () => {
    it("shows the start date, the form with the page, and no Finished text", () => {
      render(
        <BookProgress
          shelf="reading"
          book={makeBook({ startedAt: STARTED, finishedAt: null, currentPage: 42 })}
        />,
      );
      expect(screen.getByText("Started 18 Nov 2026")).toBeInTheDocument();
      expect(pageInput()).toHaveValue(42);
      expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
      expect(screen.queryByText(/Finished/)).not.toBeInTheDocument();
      expect(screen.queryByText("No page logged yet")).not.toBeInTheDocument();
    });

    it("says the start date is not recorded when startedAt is null", () => {
      render(
        <BookProgress
          shelf="reading"
          book={makeBook({ startedAt: null, finishedAt: null, currentPage: 5 })}
        />,
      );
      expect(screen.getByText("Start date not recorded")).toBeInTheDocument();
      expect(screen.queryByText(/^Started/)).not.toBeInTheDocument();
      expect(pageInput()).toBeInTheDocument();
    });

    it("shows an empty form and 'No page logged yet' when there is no progress", () => {
      render(<BookProgress shelf="reading" book={makeBook()} />);
      expect(pageInput()).toHaveValue(null);
      expect(screen.getByText("No page logged yet")).toBeInTheDocument();
      expect(screen.getByText("Start date not recorded")).toBeInTheDocument();
    });

    it("keeps the same input element when currentPage changes for the same workId", () => {
      const { rerender } = render(
        <BookProgress shelf="reading" book={makeBook({ currentPage: 10 })} />,
      );
      const before = pageInput();
      rerender(<BookProgress shelf="reading" book={makeBook({ currentPage: 20 })} />);
      expect(pageInput()).toBe(before);
    });

    it("remounts the form for a different workId", () => {
      const { rerender } = render(
        <BookProgress shelf="reading" book={makeBook({ currentPage: 10 })} />,
      );
      const before = pageInput();
      rerender(
        <BookProgress
          shelf="reading"
          book={makeBook({ id: "/works/OL2W", currentPage: 10 })}
        />,
      );
      expect(pageInput()).not.toBe(before);
    });
  });

  describe("finished", () => {
    it("shows both dates and no form when startedAt is set", () => {
      render(
        <BookProgress
          shelf="finished"
          book={makeBook({ startedAt: STARTED, finishedAt: FINISHED, currentPage: 300 })}
        />,
      );
      expect(screen.getByText("Finished 4 Jul 2026")).toBeInTheDocument();
      expect(screen.getByText("Started 18 Nov 2026")).toBeInTheDocument();
      expect(pageInput()).not.toBeInTheDocument();
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      expect(screen.queryByText("Start date not recorded")).not.toBeInTheDocument();
    });

    it("omits the Started line when startedAt is null", () => {
      render(
        <BookProgress
          shelf="finished"
          book={makeBook({ startedAt: null, finishedAt: FINISHED })}
        />,
      );
      expect(screen.getByText(`Finished ${formatDate(FINISHED)}`)).toBeInTheDocument();
      expect(screen.queryByText(/Started/)).not.toBeInTheDocument();
      expect(screen.queryByText("Start date not recorded")).not.toBeInTheDocument();
      expect(pageInput()).not.toBeInTheDocument();
    });

    it("renders no date text when neither date is known", () => {
      const { container } = render(<BookProgress shelf="finished" book={makeBook()} />);
      expect(screen.queryByText(/Started|Finished/)).not.toBeInTheDocument();
      expect(container.textContent).toBe("");
    });
  });

  describe("want to read", () => {
    it("renders nothing, even when progress fields are set", () => {
      const { container } = render(
        <BookProgress
          shelf="want_to_read"
          book={makeBook({ startedAt: STARTED, finishedAt: FINISHED, currentPage: 3 })}
        />,
      );
      expect(container).toBeEmptyDOMElement();
      expect(screen.queryByText(/Started|Finished/)).not.toBeInTheDocument();
      expect(pageInput()).not.toBeInTheDocument();
    });
  });

  it("treats a hostile title as plain text, not HTML", () => {
    const title = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
    const { container } = render(
      <BookProgress shelf="reading" book={makeBook({ title, startedAt: STARTED })} />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByLabelText(`Current page for ${title}`)).toBeInTheDocument();
    expect(screen.getByText("Started 18 Nov 2026")).toBeInTheDocument();
  });
});
