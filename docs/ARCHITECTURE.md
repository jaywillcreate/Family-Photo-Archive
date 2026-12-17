# Architecture

## Shape

- **React 19 with Next.js (App Router).** Public pages are rendered on the server; the portal and photo pages are client screens that talk to the data layer.
- **One data interface, two backends** (`lib/data/types.ts`):
  - `LocalStore` keeps everything in the browser (IndexedDB) and syncs between tabs. It needs no account and is what runs until Supabase keys are set. It is not shared between people.
  - `SupabaseStore` is the shared backend: Postgres, private storage and Realtime. It has not been run against a live project yet.
- **One archive for the whole site.** `ArchiveProvider` sits in the root layout and opens the backend once. Screens that need it are wrapped in `ArchiveGate`, which shows a loading state, or the reason and a retry if the backend cannot open. The static pages render on the server as before; only the header waits for the archive.
- **Roles in one place** (`lib/permissions.ts`), mirrored by row-level rules in `supabase/migrations`. The screens hide what a role cannot do; the database refuses it.

## Profiles

- A profile is a row in `members`: name, role, branch, where they live, year of birth, a few words, a colour and a small square picture (cropped and shrunk in the browser to about 256px, kept with the row).
- `lib/data/profile.ts` holds the form's rules (required name, no duplicate names or emails, sane year, length limits). The dialog checks before saving; the stores never see an unchecked draft.
- Who may do what is `canEditProfile`, `canRemoveProfile` and `rolesToOffer` in `lib/permissions.ts`, mirrored by `0003_profiles.sql` (own-row policies, and a trigger that keeps one Owner).
- In local mode profiles live in IndexedDB (`members` store) beside the photos. The database moved from version 1 to 2 for this; role changes saved by the earlier build are carried over.
- Removing a profile never deletes photos or comments. Their author shows as a former member.

## Feedback and failure

- `components/ui/Feedback.tsx` gives every screen `toast`, `confirm` and `run`. `run` wraps a change and reports a failure; nothing that writes to the store is fired without it or a try/catch.
- Dialogs use the browser's `<dialog>`: focus stays inside, Escape closes, the opener gets focus back.
- The theme (light, dark, device) is set on `<html>` by a small script before first paint, so there is no flash.
- Local writes that belong together (a photo and its files; a photo, its files and its comments on delete) share one transaction.

## Uploads

1. Files go into a queue that sends three at a time (`lib/upload/queue.ts`).
2. Before anything is sent, the browser fingerprints the file (SHA-256), reads its size and EXIF year, and draws a 640px WebP thumbnail (`lib/upload/prepare.ts`).
3. An exact copy already in the archive, or twice in one batch, is skipped.
4. The original goes straight from the browser to storage with the TUS resumable protocol in 6 MB chunks, using the direct storage hostname. A dropped connection resumes; the web server never carries photo bytes.
5. Grids load the thumbnail; the original loads only on the photo page or on download. Storage is private and read through short-lived signed URLs.

## Working together

- Every list reloads when its table changes anywhere (`useLive`), so uploads, edits, comments and deletions appear for everyone without a refresh.
- Presence shows who else is in the library or on the same photo (`usePresence`).
- Every upload, edit, comment and deletion is written to the activity log.

## Not built yet

Sign-in and invitations (profiles are switched by hand until then), albums and folders as data, the family tree editor, the slideshow builder, share links for guests, face boxes on photos, near-duplicate detection, server-made thumbnails for HEIC and TIFF, video transcoding, and email notices.
