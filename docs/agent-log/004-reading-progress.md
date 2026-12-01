# 004: Reading progress

**Request:** Log the current page for books on the Reading shelf. Record start and finish dates (Roadmap #4).

**Status:** Done. All 6 tasks passed review. The whole feature passed browser verification (16 flows). `docs/ROADMAP.md` marks #4 as "Done".

**Branch:** `feature/progress-log`

**How it was run:** Charlie committed and pushed after each task, so each task could be reviewed on its own. Each task stopped after review, before the next one started. The whole-feature browser check ran after the last commit.

## Plan

The `planner` split the feature into six tasks:

1. Add three nullable columns to `books` (`current_page`, `started_at`, `finished_at`) and generate the migration.
2. `setShelf` records the dates: the first start is kept, and the finish date is set when a book moves to Finished from another shelf.
3. Save the current page: a data function and a Server Action.
4. `getShelvedBooks` returns each book's progress.
5. `CurrentPageForm`, a client component that is not rendered yet.
6. Show dates and the form on `/shelves`. This goes to the browser verifier.

**Decisions:**

- **Three columns on `books`, not a new table.** The app tracks one read per book, and a separate table would only pay off for re-reads. The migration is plain `ALTER TABLE ADD`, so existing rows survive.
- **No page count.** Open Library's data doesn't include one reliably, so there's no percentage yet. Pages are validated as integers from 1 to 100,000. The page count is a #6 decision.
- **Dates are set automatically, and nothing is cleared.** Moving a book never erases progress or dates, so one mis-click can't destroy data.
- **Progress shows only on `/shelves`.** Search results are for finding books.
- **Saving a page doesn't change `updated_at`.** Otherwise the card being edited would jump to the top of its section.
- **Dates display in America/New_York.** Charlie chose this. The server runs in UTC on Vercel, so without a fixed zone, a book finished late in the evening could show the next day.
- **Removing a book still deletes its progress.** Removal is a hard delete, which is a #6 concern (stats), logged in the backlog.

## Task 1: Progress columns and migration

**Agents:** implementer → test-writer (fixed two existing tests) → reviewer (approved)

**Review rounds:** 1

**Result:**

- The migration was generated with `db:generate`. It contains only three `ALTER TABLE ADD` statements, and a second run reports no changes.
- The implementer checked that an existing row survives migration.

**What went wrong:** adding the columns broke two existing tests in `shelves.test.ts`, which compare whole rows. This was expected, and the test-writer added the new fields to the expected rows. The implementer had stopped at that point, because the task file list didn't include the test file.

## Task 2: `setShelf` records dates

**Agents:** implementer → test-writer (updated two existing tests, added 12 date tests) → reviewer (approved)

**Review rounds:** 1

**Result:**

- The upsert is a single statement. It uses `CASE` and `COALESCE` on the stored row, so the database decides the dates without a read first.
- A book that goes Reading → Want to read → Reading keeps its first start date.
- A book already on Finished keeps its finish date when it's shelved as Finished again.

**Most interesting catch (reviewer):** the reviewer printed the SQL Drizzle generates for each shelf, and then broke the logic on purpose to see which tests would fail. Each broken version failed at least one test.

## Task 3: Save the current page

**Agents:** implementer → test-writer → reviewer (approved)

**Review rounds:** 1

**Result:**

- `setCurrentPage` updates one row and only works on books on Reading. It changes nothing else.
- `setCurrentPageAction` validates the page as an integer from 1 to 100,000. Invalid input never reaches the database.

**What went wrong:** I put a criterion that belonged to Task 4 (`getShelvedBooks` showing the page) into the Task 3 brief. The test-writer's test failed, so I had it removed, and it was added back in Task 4.

**Most interesting catch (reviewer):** the local libSQL driver reports `rowsAffected` as 0 for any statement that returns rows. Using `.returning()` in this function would make every save look like "not on Reading". That's a backlog comment.

## Task 4: `getShelvedBooks` returns progress

**Agents:** implementer → test-writer (updated three existing tests, tightened the Task 3 integration test) → reviewer (approved)

**Review rounds:** 1

**Result:**

- `ShelvedBook` is `Book` plus `currentPage`, `startedAt` and `finishedAt`. `Book` and `bookSchema` are unchanged.
- The Task 3 integration test now checks the page directly, so it can actually fail.

## Task 5: `CurrentPageForm`

**Agents:** implementer → test-writer (29 tests) → reviewer (approved)

**Review rounds:** 1

**Result:**

- The form uses `onSubmit`, not a `<form action>` prop, so the browser doesn't clear the input after a save.
- The pending state uses `aria-disabled`, so focus stays on the Save button.
- Two failures in a row each announce the alert, because the alert is cleared and re-added.

**Most interesting catch (reviewer):** one test said the server's result was ignored, but it resolved with the same value the user typed, so it proved nothing. This is a backlog item.

## Task 6: Dates and the form on `/shelves`

**Agents:** implementer → test-writer → reviewer (approved) → verifier (whole feature, PASS)

**Review rounds:** 1

**Result:**

- `formatDate` uses America/New_York explicitly. The reviewer also checked the tests with the machine's zone set to UTC, Tokyo and Honolulu.
- The form is keyed on `workId`, so a save keeps the same input element and doesn't lose focus.

**Most interesting catch (reviewer):** `ShelfSection` takes a looser prop type (`ProgressBook`) than the rest of the app, which would let a caller drop progress data. The reviewer recommended tightening it to `ShelvedBook`. This is a backlog item.

**Note on the time zone tests:** on a machine in New York, the zone tests would pass even if the formatter's zone option were removed, because the local zone matches. The backlog has an item to pin the test zone to UTC.

## Whole-feature verification

**Agent:** verifier (PASS, 16 flows, production build against a throwaway database)

**What it covered:**

- Saving pages, validation, double submits, and the alert on failure.
- Focus and card position after a save.
- Moves between shelves, with the start and finish dates and the stored page kept through each move.
- Dates checked near midnight in New York time, and a 375px phone check.
- Loading and error states, search results with no progress, and removal.

**Limits:**

- The loading state was checked through the home page link with the data request delayed, not on a direct page load.
- The near-midnight dates were set by editing timestamps directly in the throwaway database.

## Backlog items from this feature

All are in `docs/BACKLOG.md`. None block the feature.

- Focus drops to `<body>` after a shelf move or removal (carried over from #3).
- Tighten the shelf section's prop type to `ShelvedBook`.
- Pin the test time zone to UTC.
- Page count needed before "pages read" (#6).
- Removing a Finished book drops it from the stats (#6).
- Editing dates by hand isn't supported.
- Several test and comment cleanups from the reviews.

## Commits

Charlie committed and pushed each task. Commit hashes are in the git history on `feature/progress-log`.
