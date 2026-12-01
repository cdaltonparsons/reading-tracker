import { BookCard } from "@/components/book-card";
import { BookProgress, type ProgressBook } from "@/components/book-progress";
import { RemoveFromShelfButton } from "@/components/remove-from-shelf-button";
import { SHELF_LABELS, type Shelf } from "@/lib/shelf";

export function ShelfSection({
  shelf,
  books,
}: {
  shelf: Shelf;
  books: ProgressBook[];
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">
        {SHELF_LABELS[shelf]} ({books.length})
      </h2>
      {books.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">
          No books on this shelf yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {books.map((book) => (
            <li key={book.id}>
              <BookCard book={book} shelf={shelf}>
                <div className="flex flex-col gap-3">
                  <BookProgress book={book} shelf={shelf} />
                  <RemoveFromShelfButton workId={book.id} title={book.title} />
                </div>
              </BookCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
