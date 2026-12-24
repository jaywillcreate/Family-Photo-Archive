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

## One archive, every page

- Every page under `app/` is a thin wrapper around a client view in `components/archive/` that reads through `useLive`. `useLive` reloads whenever its tables change, in this tab or any other, so nothing on screen is a copy that can go stale.
- Things that are the same in two places are stored once or written together. A profile and its relative in the tree are linked by `Person.memberId`; saving either writes the shared fields (name, year of birth, where they live) to the other, and the tree shows the profile's picture. Photos name people by name, so a rename rewrites the names on photos.
- Albums hold photo ids, never copies. `addToAlbum` and `removeFromAlbum` change one album inside a single transaction, so several uploads finishing at once cannot overwrite each other. Deleting a photo takes it out of its albums in the same transaction; deleting an album leaves the photos.
- The upload queue takes an optional album: on an album page a finished upload (or an exact copy the library already had) is added to that album as well as the library.

## Family tree

- A relative is a `Person`: name, years, places, story, up to two parents, partners, and an optional link to a profile. `lib/data/tree.ts` holds every rule with no screen or storage in it: which row each person sits on (`generations`, `rows`), what a form may save (`validatePerson`), and which records one change touches (`savePerson`, `unlinkPerson`). A partnership is always written on both people.
- The stores only read and write whole records (`listPeople`, `putPeople`, `deletePerson`). Local mode keeps them in the `people` store (albums are in `albums`; the database is at version 4); Supabase maps them onto `people` and `relationships`.
- The tree is laid out by the browser as rows of cards; the connecting lines are then measured from the cards and redrawn when the size changes.

## Feedback and failure

- `components/ui/Feedback.tsx` gives every screen `toast`, `confirm` and `run`. `run` wraps a change and reports a failure; nothing that writes to the store is fired without it or a try/catch.
- Dialogs use the browser's `<dialog>`: focus stays inside, Escape closes, the opener gets focus back.
- The theme (light, dark, device) is set on `<html>` by a small script before first paint, so there is no flash.
- Local writes that belong together (a photo and its files; a photo, its files and its comments on delete) share one transaction.

## Uploads

1. Files go into a queue that sends three at a time (`lib/upload/queue.ts`).
2. Before anything is sent, the browser fingerprints the file (SHA-256 of the whole file up to 256 MB; above that, of its size and three 4 MB samples, so a multi-gigabyte file is never read into memory at once), reads its size and EXIF year, and draws a 640px WebP thumbnail (`lib/upload/prepare.ts`).
3. An exact copy already in the archive, or twice in one batch, is skipped.
4. The original goes straight from the browser to storage with the TUS resumable protocol in 6 MB chunks, using the direct storage hostname. A dropped connection resumes; the web server never carries photo bytes.
5. Grids load the thumbnail; the original loads only on the photo page or on download. Storage is private and read through short-lived signed URLs.

6. One file can be up to 5 GB. In local mode the store checks the browser's free space before writing and says how much is missing, and asks the browser to keep the archive (`navigator.storage.persist`) so it is not cleared when the disk runs low.

## Working together

- Every list reloads when its table changes anywhere (`useLive`), so uploads, edits, comments and deletions appear for everyone without a refresh.
- Presence shows who else is in the library or on the same photo (`usePresence`).
- Every upload, edit, comment and deletion is written to the activity log.

## Not built yet

Sign-in and invitations (profiles are switched by hand until then), saved slideshows with music, share links for guests, face boxes on photos, near-duplicate detection, server-made thumbnails for HEIC and TIFF, video transcoding, and email notices.

## Family Album from Google Drive

- The family's shared Drive folder is read on the server (`lib/drive/server.ts`). With `GOOGLE_DRIVE_API_KEY` set it uses the Drive API and follows subfolders three levels down, up to 2,000 pictures. Without a key it reads Google's public folder page, which is not a documented interface and can break; set the key for real use. The folder must be shared as "Anyone with the link".
- `/api/family-album` returns the list, remembered for ten minutes. `/api/family-album/img/<id>?w=640` returns one picture at a set width and is cached at the edge for a day. Only files in the listing are served, and the key never reaches the browser.
- Pictures are not copied. Each one becomes a photo record that points at the folder (`linkPhoto`, hash `drive:<file id>`), gathered in one album marked `source: "drive"`. So they behave like any other photo: comments, favourites, names, slideshows.
- The sync runs when someone whose role can upload opens the albums page or the Family Album, at most once a minute, and on "Check for new photos". It only adds: a picture removed from the folder keeps its record, tags and comments, though its image will stop loading.
- **That's me** (`tagSelf`) adds or removes the signed-in member's own name on a photo. Every role may do it, including a Viewer; the database function `tag_me` uses the caller's profile name, not one sent by the browser. Photos naming a member show on their profile under "Photos of me".

## Profile changes

A profile is edited in one place (`ProfileDialog`) and the change is carried to everything that shows it: the profile list every screen reads is reloaded on change, the name is replaced on the photos that name the person (`renameInPhotos`), and the linked relative in the family tree is updated. Activity log lines written after the change use the new name.
