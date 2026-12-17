# Architecture

## Shape

- **React 19 with Next.js (App Router).** Public pages are rendered on the server; the portal and photo pages are client screens that talk to the data layer.
- **One data interface, two backends** (`lib/data/types.ts`):
  - `LocalStore` keeps everything in the browser (IndexedDB) and syncs between tabs. It needs no account and is what runs until Supabase keys are set. It is not shared between people.
  - `SupabaseStore` is the shared backend: Postgres, private storage and Realtime. It has not been run against a live project yet.
- **Roles in one place** (`lib/permissions.ts`), mirrored by row-level rules in `supabase/migrations`. The screens hide what a role cannot do; the database refuses it.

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

Sign-in and invitations, albums and folders as data, the family tree editor, the slideshow builder, share links for guests, face boxes on photos, near-duplicate detection, server-made thumbnails for HEIC and TIFF, video transcoding, and email notices.
