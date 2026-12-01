import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SetCurrentPageResult } from "@/app/actions/shelves";
import { setCurrentPageAction } from "@/app/actions/shelves";
import { MAX_CURRENT_PAGE } from "@/lib/book-limits";
import { CurrentPageForm } from "./current-page-form";

vi.mock("@/app/actions/shelves", () => ({ setCurrentPageAction: vi.fn() }));

const mockAction = vi.mocked(setCurrentPageAction);
const ALERT_TEXT = "Couldn't save your page. Please try again.";

function deferred() {
  let resolve!: (r: SetCurrentPageResult) => void;
  const promise = new Promise<SetCurrentPageResult>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function renderForm(currentPage: number | null = null) {
  return render(<CurrentPageForm workId="/works/OL1W" title="Dune" currentPage={currentPage} />);
}

function input() {
  return screen.getByLabelText("Current page for Dune") as HTMLInputElement;
}

function saveButton(name: string | RegExp = "Save") {
  return screen.getByRole("button", { name });
}

beforeEach(() => {
  mockAction.mockReset();
});

describe("CurrentPageForm", () => {
  describe("rendering", () => {
    it("renders a labelled required number input with min, max and step plus a Save button", () => {
      renderForm(10);
      const el = screen.getByRole("spinbutton", { name: "Current page for Dune" });
      expect(el).toHaveAttribute("type", "number");
      expect(el).toHaveAttribute("min", "1");
      expect(el).toHaveAttribute("max", String(MAX_CURRENT_PAGE));
      expect(el).toHaveAttribute("step", "1");
      expect(el).toBeRequired();
      expect(saveButton()).toBeInTheDocument();
    });

    it("uses the title in the label", () => {
      render(<CurrentPageForm workId="/works/OL2W" title="Emma" currentPage={3} />);
      expect(screen.getByLabelText("Current page for Emma")).toBeInTheDocument();
    });

    it("starts at currentPage", () => {
      renderForm(42);
      expect(input().value).toBe("42");
      expect(screen.queryByText("No page logged yet")).not.toBeInTheDocument();
    });

    it("is empty and says 'No page logged yet' when currentPage is null", () => {
      renderForm(null);
      expect(input().value).toBe("");
      expect(screen.getByText("No page logged yet")).toBeInTheDocument();
    });

    it("renders an empty status region and no alert initially", () => {
      renderForm(5);
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  describe("submitting", () => {
    it("calls the action once with exactly { workId, page: Number(value) }", async () => {
      mockAction.mockResolvedValue({ ok: true, page: 120 });
      const user = userEvent.setup();
      renderForm(10);

      await user.clear(input());
      await user.type(input(), "120");
      await user.click(saveButton());

      expect(mockAction).toHaveBeenCalledTimes(1);
      expect(mockAction.mock.calls[0]).toEqual([{ workId: "/works/OL1W", page: 120 }]);
      expect(Object.keys(mockAction.mock.calls[0][0] as object).sort()).toEqual(["page", "workId"]);
      expect(typeof (mockAction.mock.calls[0][0] as { page: unknown }).page).toBe("number");
    });

    it("submits the initial value when the user does not change it", async () => {
      mockAction.mockResolvedValue({ ok: true, page: 42 });
      const user = userEvent.setup();
      renderForm(42);

      await user.click(saveButton());

      expect(mockAction).toHaveBeenCalledWith({ workId: "/works/OL1W", page: 42 });
    });

    it("submits when Enter is pressed in the input", async () => {
      mockAction.mockResolvedValue({ ok: true, page: 7 });
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "7{Enter}");

      expect(mockAction).toHaveBeenCalledWith({ workId: "/works/OL1W", page: 7 });
    });

    it("accepts the maximum value 100000", async () => {
      mockAction.mockResolvedValue({ ok: true, page: MAX_CURRENT_PAGE });
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), String(MAX_CURRENT_PAGE));
      expect(input()).toBeValid();
      await user.click(saveButton());

      expect(mockAction).toHaveBeenCalledWith({ workId: "/works/OL1W", page: 100000 });
    });

    it("accepts the minimum value 1", async () => {
      mockAction.mockResolvedValue({ ok: true, page: 1 });
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "1");
      await user.click(saveButton());

      expect(mockAction).toHaveBeenCalledWith({ workId: "/works/OL1W", page: 1 });
    });

    it("uses the form's onSubmit, not a form action prop", () => {
      const { container } = renderForm(1);
      const form = container.querySelector("form")!;
      // The onSubmit handler calls preventDefault on the submit event.
      const event = new Event("submit", { bubbles: true, cancelable: true });
      form.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expect(form).not.toHaveAttribute("action");
    });
  });

  describe("constraint validation", () => {
    it.each(["0", "-1", "1.5", String(MAX_CURRENT_PAGE + 1)])("blocks %s and does not call the action", async (typed) => {
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), typed);
      expect(input()).toBeInvalid();
      await user.click(saveButton());

      expect(mockAction).not.toHaveBeenCalled();
      expect(input().value).toBe(typed);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("blocks an empty value and does not call the action", async () => {
      const user = userEvent.setup();
      renderForm(null);

      expect(input()).toBeInvalid();
      await user.click(saveButton());

      expect(mockAction).not.toHaveBeenCalled();
    });

    it("blocks a cleared input that had an initial value", async () => {
      const user = userEvent.setup();
      renderForm(12);

      await user.clear(input());
      await user.click(saveButton());

      expect(mockAction).not.toHaveBeenCalled();
    });
  });

  describe("pending state", () => {
    it("reads 'Saving…', is aria-disabled but not disabled, and keeps the typed value", async () => {
      const d = deferred();
      mockAction.mockReturnValue(d.promise);
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "55");
      await user.click(saveButton());

      const b = saveButton(/Saving/);
      expect(b).toHaveTextContent("Saving…");
      expect(b).toHaveAttribute("aria-disabled", "true");
      expect(b).not.toHaveAttribute("disabled");
      expect(input().value).toBe("55");

      await act(async () => d.resolve({ ok: true, page: 55 }));
    });

    it("does not call the action a second time when clicked while pending", async () => {
      const d = deferred();
      mockAction.mockReturnValue(d.promise);
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "55");
      await user.click(saveButton());
      await user.click(saveButton(/Saving/));

      expect(mockAction).toHaveBeenCalledTimes(1);

      await act(async () => d.resolve({ ok: true, page: 55 }));
    });

    it("does not call the action a second time when Enter is pressed while pending", async () => {
      const d = deferred();
      mockAction.mockReturnValue(d.promise);
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "55{Enter}");
      await user.keyboard("{Enter}");

      expect(mockAction).toHaveBeenCalledTimes(1);

      await act(async () => d.resolve({ ok: true, page: 55 }));
    });

    it("returns to 'Save' and not aria-disabled after the action settles", async () => {
      const d = deferred();
      mockAction.mockReturnValue(d.promise);
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "55");
      await user.click(saveButton());
      await act(async () => d.resolve({ ok: true, page: 55 }));

      expect(saveButton()).toHaveAttribute("aria-disabled", "false");
      expect(saveButton()).toHaveTextContent("Save");
    });
  });

  describe("success", () => {
    it("announces 'Saved page n' in the status region and keeps the typed value", async () => {
      mockAction.mockResolvedValue({ ok: true, page: 88 });
      const user = userEvent.setup();
      renderForm(10);

      await user.clear(input());
      await user.type(input(), "88");
      await user.click(saveButton());

      expect(await screen.findByText("Saved page 88")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Saved page 88");
      expect(input().value).toBe("88");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("does not apply an optimistic update: the value stays what the user typed", async () => {
      const d = deferred();
      mockAction.mockReturnValue(d.promise);
      const user = userEvent.setup();
      renderForm(10);

      await user.clear(input());
      await user.type(input(), "20");
      await user.click(saveButton());
      expect(input().value).toBe("20");

      // The server reports a different page than the user typed; the input must
      // still show only what was typed.
      await act(async () => d.resolve({ ok: true, page: 20 }));
      expect(input().value).toBe("20");

      await user.clear(input());
      await user.type(input(), "30");
      expect(input().value).toBe("30");
    });

    it("keeps showing the typed value after a re-render with the old currentPage prop", async () => {
      mockAction.mockResolvedValue({ ok: true, page: 99 });
      const user = userEvent.setup();
      const { rerender } = renderForm(10);

      await user.clear(input());
      await user.type(input(), "99");
      await user.click(saveButton());
      await screen.findByText("Saved page 99");

      rerender(<CurrentPageForm workId="/works/OL1W" title="Dune" currentPage={10} />);
      expect(input().value).toBe("99");
    });

    it("replaces the success message with the latest saved page", async () => {
      mockAction.mockResolvedValueOnce({ ok: true, page: 5 });
      mockAction.mockResolvedValueOnce({ ok: true, page: 6 });
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "5");
      await user.click(saveButton());
      await screen.findByText("Saved page 5");

      await user.clear(input());
      await user.type(input(), "6");
      await user.click(saveButton());

      expect(await screen.findByText("Saved page 6")).toBeInTheDocument();
      expect(screen.queryByText("Saved page 5")).not.toBeInTheDocument();
    });

    it("clears the success message at the start of the next attempt", async () => {
      const d = deferred();
      mockAction.mockResolvedValueOnce({ ok: true, page: 5 });
      mockAction.mockReturnValueOnce(d.promise);
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "5");
      await user.click(saveButton());
      await screen.findByText("Saved page 5");

      await user.click(saveButton());
      expect(screen.getByRole("status")).toBeEmptyDOMElement();

      await act(async () => d.resolve({ ok: true, page: 5 }));
    });
  });

  describe("failure", () => {
    it.each([
      ["the action returns ok: false", () => mockAction.mockResolvedValue({ ok: false })],
      ["the action rejects", () => mockAction.mockRejectedValue(new Error("network down"))],
    ])("shows the alert when %s, keeps the typed value and re-enables Save", async (_l, setup) => {
      setup();
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "33");
      await user.click(saveButton());

      expect(await screen.findByRole("alert")).toHaveTextContent(ALERT_TEXT);
      expect(input().value).toBe("33");
      expect(saveButton()).toHaveAttribute("aria-disabled", "false");
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("clears the alert at the start of the next attempt", async () => {
      const d = deferred();
      mockAction.mockResolvedValueOnce({ ok: false });
      mockAction.mockReturnValueOnce(d.promise);
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "33");
      await user.click(saveButton());
      expect(await screen.findByRole("alert")).toBeInTheDocument();

      await user.click(saveButton());
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();

      await act(async () => d.resolve({ ok: true, page: 33 }));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Saved page 33");
    });

    it("shows the alert again, as a freshly inserted element, after two failures in a row", async () => {
      mockAction.mockResolvedValue({ ok: false });
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "33");
      await user.click(saveButton());
      const first = await screen.findByRole("alert");
      expect(first).toHaveTextContent(ALERT_TEXT);

      await user.click(saveButton());
      const second = await screen.findByRole("alert");
      expect(second).toHaveTextContent(ALERT_TEXT);
      expect(mockAction).toHaveBeenCalledTimes(2);

      // Re-insertion is what makes screen readers announce it again.
      expect(second).not.toBe(first);
      expect(first).not.toBeInTheDocument();
    });

    it("shows the alert again after a rejection followed by another rejection", async () => {
      mockAction.mockRejectedValue(new Error("boom"));
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "9");
      await user.click(saveButton());
      const first = await screen.findByRole("alert");
      await user.click(saveButton());
      const second = await screen.findByRole("alert");

      expect(second).toHaveTextContent(ALERT_TEXT);
      expect(second).not.toBe(first);
    });

    it("clears the alert and announces success after a failure then a success", async () => {
      mockAction.mockResolvedValueOnce({ ok: false });
      mockAction.mockResolvedValueOnce({ ok: true, page: 33 });
      const user = userEvent.setup();
      renderForm(null);

      await user.type(input(), "33");
      await user.click(saveButton());
      await screen.findByRole("alert");
      await user.click(saveButton());

      expect(await screen.findByText("Saved page 33")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });
});
