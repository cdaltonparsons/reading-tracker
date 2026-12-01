"use client";

import { useState, useTransition, type FormEvent } from "react";
import { setCurrentPageAction } from "@/app/actions/shelves";
import { MAX_CURRENT_PAGE } from "@/lib/book-limits";

export function CurrentPageForm({
  workId,
  title,
  currentPage,
}: {
  workId: string;
  title: string;
  currentPage: number | null;
}) {
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState("");
  const [failed, setFailed] = useState(false);

  // Uncontrolled input: the browser owns what the user typed, and we read it
  // on submit. This is an onSubmit handler (not <form action>) because React
  // resets uncontrolled fields after a form action finishes.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // aria-disabled (not disabled) keeps focus on the button, so guard here.
    if (pending) return;
    const form = event.currentTarget;
    // Native constraint validation: shows the browser's message and stops
    // out-of-range or decimal values before the action is called.
    if (!form.reportValidity()) return;

    const value = new FormData(form).get("page");
    const page = Number(value);

    // Clear first so two failures in a row each re-announce the alert.
    setFailed(false);
    setSaved("");
    startTransition(async () => {
      let ok = false;
      try {
        ok = (await setCurrentPageAction({ workId, page })).ok;
      } catch {
        // Network or server failure: treat like { ok: false }.
      }
      // On success the action's refresh() re-renders the page with the saved
      // page from the server; we only announce it.
      if (ok) setSaved(`Saved page ${page}`);
      else setFailed(true);
    });
  }

  return (
    <form onSubmit={submit}>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          name="page"
          min={1}
          max={MAX_CURRENT_PAGE}
          step={1}
          required
          defaultValue={currentPage ?? ""}
          aria-label={`Current page for ${title}`}
          className="w-28 rounded-lg border border-zinc-500 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2"
        />
        <button
          type="submit"
          aria-disabled={pending}
          className="rounded-lg border border-zinc-500 bg-white px-3 py-1.5 text-sm text-zinc-800 hover:bg-zinc-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 aria-disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      {currentPage === null && (
        <p className="mt-1 text-sm text-zinc-600">No page logged yet</p>
      )}
      <p role="status" className="sr-only">
        {saved}
      </p>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          Couldn&apos;t save your page. Please try again.
        </p>
      )}
    </form>
  );
}
