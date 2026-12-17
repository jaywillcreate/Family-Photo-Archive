# Family Photo Archive (website)

Next.js (App Router, TypeScript) front end built from the Family Photo Archive design system.

## Run it

    npm install
    npm run dev      # http://localhost:3000
    npm test         # role rules
    npm run build

## What is here

- `app/(site)/`: the family site. Home `/`, album, photo, family tree `/tree`, slideshow builder, profile `/profile`.
- `app/portal/`: the content portal. Overview `/portal`, library, members and roles, activity log. Review queue and settings are placeholders.
- `components/`: `SiteNav`, `PortalShell`, `Icon` (the 69 icons).
- `styles/`: `tokens.css` and `components.css` come from the design system; edit them there and copy across.
- `lib/data/`: the data interface and its two backends. `lib/upload/`: the upload queue and file preparation. `components/archive/`: the live screens.
- `lib/permissions.ts`: the six roles and what each can do (`can`, `grant`, `canAssignRole`), with tests.
- `supabase/migrations/`: tables and row-level rules for members, photos, folders, albums, the tree, comments, slideshows and share links.
- `public/pictures/`: placeholder illustrations.

## Status

Working now, with no account, in one browser (see `docs/ARCHITECTURE.md`):

- **Library** `/portal/library`: drag-and-drop uploads with a queue, progress and cancel; duplicate detection; search, filters and sorting; select several to favourite, mark reviewed or delete.
- **Photo page** `/photos/<id>`: edit title, place, year and story; name the people in it; favourite; download the original; live comments.
- **Review queue** `/portal/review`: the photos still waiting for names and dates.
- **Members and roles** `/portal/members`: change a relative's role (only downward from your own), with the permissions table drawn from `lib/permissions.ts`.
- **Activity log** `/portal/activity`, for Owner and Admin.
- **Header**: search goes to the library, and the phone menu opens.
- **Roles**: the "View as" menu in the portal switches between the five sample relatives so you can try each role.
- **Live updates and presence** between open tabs.

Still static (designed, not wired): home, album, family tree, slideshow builder, profile and portal overview. Their links work; their buttons do nothing yet.

Not done: sign-in, and the shared Supabase backend has not been run against a live project.

## Deploy on Vercel

1. Commit and push this folder to a GitHub repository.
2. In Vercel, choose Add New, Project, and import that repository. `vercel.json` sets the framework, install and build commands; the build runs the role tests first and stops if they fail.
3. Leave the environment variables empty for a first preview. The site then runs in local mode: each visitor's uploads stay in their own browser.
4. When the Supabase project exists, add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_FAMILY_ID` under Settings, Environment Variables, for Production and Preview, then redeploy.

Photos never pass through Vercel's functions (they go from the browser to storage), so the function request-size limit does not affect uploads. Node 22.6 or newer is required.

## Next steps

1. Create a Supabase project, run both migrations, and set the three values in `.env.local` (see `.env.example`).
2. Add sign-in and invitations; replace "View as" with the signed-in member.
3. Albums and folders as data, then the tree editor, slideshow builder and guest share links.
