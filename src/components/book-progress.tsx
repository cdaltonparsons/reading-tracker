import { CurrentPageForm } from "@/components/current-page-form";
import { formatDate } from "@/lib/dates";
import type { Book } from "@/lib/open-library";
import type { Shelf } from "@/lib/shelf";
import type { ShelvedBook } from "@/lib/shelves";

// A ShelvedBook fits this. The progress fields are optional so a plain Book
// (nothing logged) also works; a missing field is treated as null.
export type ProgressBook = Book & Partial<Omit<ShelvedBook, keyof Book>>;

// Progress and dates for one shelved book. Want to read shows nothing.
export function BookProgress({
  book,
  shelf,
}: {
  book: ProgressBook;
  shelf: Shelf;
}) {
  if (shelf === "want_to_read") return null;

  const { startedAt = null, finishedAt = null, currentPage = null } = book;
  const started =
    startedAt === null ? null : `Started ${formatDate(startedAt)}`;

  return (
    <div className="flex flex-col gap-2">
      {shelf === "reading" ? (
        <>
          <p className="text-sm text-zinc-600">
            {started ?? "Start date not recorded"}
          </p>
          {/* Keyed on workId only: keying on currentPage would remount the
              form after each save and lose focus. */}
          <CurrentPageForm
            key={book.id}
            workId={book.id}
            title={book.title}
            currentPage={currentPage}
          />
        </>
      ) : (
        <>
          {finishedAt !== null && (
            <p className="text-sm text-zinc-600">
              Finished {formatDate(finishedAt)}
            </p>
          )}
          {started && <p className="text-sm text-zinc-600">{started}</p>}
        </>
      )}
    </div>
  );
}
