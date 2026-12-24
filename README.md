# Family Photo Archive (website)

Next.js (App Router, TypeScript) front end built from the Family Photo Archive design system.

## Run it

    npm install
    npm run dev      # http://localhost:3000
    npm test         # role, profile and family tree rules
    npm run build

## What is here

- `app/(site)/`: the family site. Home `/`, albums `/albums` and `/albums/<id>`, photo, family tree `/tree`, slideshows `/slideshows`, your profile `/profile` and a relative's `/profile/<id>`.
- `app/portal/`: the content portal. Overview `/portal`, library, review queue, members and roles, activity log, settings.
- `app/error.tsx`, `app/not-found.tsx`: what shows when a page crashes or does not exist.
- `components/`: `SiteNav`, `PortalShell`, `Icon` (the 69 icons). `components/archive/`: the live screens, the profile dialog and the account menu. `components/ui/Feedback.tsx`: dialogs, confirmations, toasts and the theme.
- `styles/`: `tokens.css` and `components.css` come from the design system; edit them there and copy across. `app.css` holds the pieces the live screens added (dialog, toasts, account menu, profile form). Fold it into the design system when that is next revised.
- `lib/data/`: the data interface and its two backends, plus `profile.ts` and `tree.ts` (the profile form's and the family tree's rules, with tests). `lib/upload/`: the upload queue and file preparation.
- `lib/permissions.ts`: the six roles and what each can do (`can`, `grant`, `canAssignRole`, `canEditProfile`, `canRemoveProfile`), with tests.
- `supabase/migrations/`: tables and row-level rules for members, photos, folders, albums, the tree, comments, slideshows and share links. `0003_profiles.sql` adds the profile fields and rules; `0004_tree_and_limits.sql` the tree's constraints, album photo rules and the 5 GB upload limit; `0005_rename_in_photos.sql` lets a renamed person's name follow them onto photos.
- `public/pictures/`: placeholder illustrations.

## Status

Working now, with no account, in one browser (see `docs/ARCHITECTURE.md`):

- **Everything is live.** Every page reads the same archive, so an upload, a profile change or a new relative shows up on the home page, the albums, the tree, the portal and in other open tabs without a reload. No page is a mock-up any more.
- **Home** `/`: newest photos, live counts, a timeline by year that opens a decade in the library, the albums, and the family by generation.
- **Albums** `/albums`, `/albums/<id>`: start, rename and delete albums; add photos from the library, by upload on the album page, or from a selection in the library; take photos out, choose the cover, filter by person, favourites or nobody named. A photo can be in several albums, and deleting an album never deletes photos. Editors and up change any album; a Contributor only their own.
- **Slideshows** `/slideshows`: plays an album, your favourites or every photo, with captions, order, timing, full screen and keyboard control.
- **Portal overview** `/portal`: what is waiting for review, recent activity (or your own uploads), live figures, a short getting-started list for each person, and the archive by year.
- **Profiles**: add a profile, edit it (name, picture, branch, where you live, year of birth, a few words, colour, email) and remove it. Open the avatar in the header for your own; `/portal/members` lists everyone.
  - Everyone edits their own profile. An Owner or Admin also edits the profiles of roles below their own.
  - An Owner or Admin picks the role of a profile they add. Anyone else can add a profile too while there is no sign-in; it starts as a Viewer.
  - Anyone can remove their own profile, and an Owner or Admin can remove roles below theirs. The last Owner can never be removed.
  - A profile and the same person in the family tree stay in step: name, year of birth, where they live and picture. A new profile links itself to a relative of the same name.
  - A removed person's photos and comments stay, shown as from a former member. Renaming a profile renames them on the photos they are named in.
- **Family tree** `/tree`: drawn from data, with lines measured from the cards so it holds at any width. Owners, Admins and Editors add a relative (or a child, partner or parent of the selected one), edit and remove them; everyone else can read it. The form refuses loops, a parent younger than their child, and a third parent. Tree and list views, search, each relative's story, kin and photos, and a link to their profile.
- **Profile page** `/profile`, `/profile/<id>`: live counts, photos of the person, their uploads, their favourites, and what their role can do.
- **Library** `/portal/library`: drag-and-drop, chosen or pasted uploads up to 5 GB each, with a queue, overall progress, cancel and retry; free space shown and checked before a file is stored; duplicate detection; search, filters (including nobody named, and a range of years) and sorting; select several (or all) to favourite, mark reviewed, add to an album or delete.
- **Photo page** `/photos/<id>`: step to the next and previous photo (arrow keys work); edit title, place, year and story; see and choose its albums; name the people in it (everyone in the family tree and everyone with a profile); favourite; download the original; delete; live comments, which their author or a manager can delete.
- **Review queue** `/portal/review`: the photos still waiting for names and dates. The sidebar badge is the live count.
- **Members and roles** `/portal/members`: find, add, edit and remove profiles; change a relative's role (only downward from your own), with the permissions table drawn from `lib/permissions.ts`.
- **Activity log** `/portal/activity`, for Owner and Admin, including profile changes.
- **Settings** `/portal/settings`: light, dark or device theme; storage used and free; in local mode, ask the browser to protect the archive from automatic clearing, download a backup and reset to the samples.
- **Headers**: search in both headers goes to the library; the avatar opens the account menu (your profile, switch profile, add a profile, theme).
- **Live updates and presence** between open tabs.
- **When things go wrong**: a failed save says so instead of failing silently, anything that cannot be undone asks first, a crashed page offers a retry, and blocked browser storage is explained.

Not done: sign-in, guest share links, voice recordings, and face boxes on photos. The shared Supabase backend has not been run against a live project. Until sign-in exists, "Switch profile" in the account menu stands in for it, so the role rules guide the screens but do not stop a determined person in local mode.

## Deploy on Vercel

1. Commit and push this folder to a GitHub repository.
2. In Vercel, choose Add New, Project, and import that repository. `vercel.json` sets the framework, install and build commands; the build runs the role tests first and stops if they fail.
3. Leave the environment variables empty for a first preview. The site then runs in local mode: each visitor's uploads stay in their own browser.
4. When the Supabase project exists, add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_FAMILY_ID` under Settings, Environment Variables, for Production and Preview, then redeploy.

Upload size: one file can be up to 5 GB (`MAX_BYTES` in `lib/upload/prepare.ts`, and the bucket limit in `0004`). In local mode the real ceiling is the room the browser gives the site, shown under the upload box and in Settings. With Supabase, the project's own upload size setting and plan cap must be at least as high.

Photos never pass through Vercel's functions (they go from the browser to storage), so the function request-size limit does not affect uploads. Node 22.6 or newer is required.

## Next steps

1. Create a Supabase project, run the five migrations in order, and set the three values in `.env.local` (see `.env.example`).
2. Add sign-in and invitations; replace "Switch profile" with the signed-in member, and link `members.user_id` so the profile rules in `0003_profiles.sql` apply.
3. Guest share links for albums and slideshows, saved slideshows with music, and face boxes on photos.

## Family Album from Google Drive

`/albums/family-album` shows the pictures in the family's shared Drive folder, and anyone can choose **That's me** on a photo to add it to their profile.

1. In Google Drive, share the folder as **Anyone with the link** (Viewer).
2. In Google Cloud, create an API key with the **Google Drive API** enabled.
3. In Vercel, add `GOOGLE_DRIVE_API_KEY` under Settings, Environment Variables (Production and Preview), then redeploy. Add `GOOGLE_DRIVE_FOLDER_ID` only to use a different folder.

Without the key the site tries Google's public folder page instead, which may stop working without notice. Details are in `docs/ARCHITECTURE.md`.
