# gigbarbar-dashboard

GigBarber admin web panel for the GigBarber team. Next.js 16 (App Router), TypeScript, plain CSS.
Frontend only for now: all data is mock data saved in the browser. The backend replaces it later.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

Log in with any email and password (demo only). "Reset demo data" in the side menu puts the sample data back.

## What is in it

| Screen | What admin can do |
| --- | --- |
| Overview | Fee income, shifts, users, open reports, what needs attention, recent activity |
| Approvals | Check each pro's photo ID, insurance and certificate. Approve or reject a document or the whole registration. Late ones (over the target hours) are marked |
| Users | All pros and shops. Search, filter, pause, remove, bring back, send a warning, give or remove a strike (3 strikes pauses a pro) |
| Shifts | All shifts with what the shop pays, what the pro takes home and GigBarber's fee. Cancel a shift |
| Payments | Money in and out. Release a held payment, refund all or part |
| Reports | Help reports from the apps (no-show, late, behaviour, payment, other). Read the shift chat, reply, refund, give a strike, pause, resolve |
| Data requests | People can ask for a copy of their data or to delete it (UK GDPR). Answer within one month. Mark as sent, delete their data, or decline with a reason |
| Settings | Service fee, "Pro has clients" fee, free first shift, cancellation amounts, strikes, ratings needed, check times, and the role, skill, report and distance lists |

## Rules it follows

- Colours are fixed by the client: `docs/COLORS.md`. They live in `src/app/globals.css` (CSS variables) and `src/lib/theme.ts`.
- The service fee is 19% and is charged to the shop, on top of the pro's price. Admin sees the fee; the apps never do. Amounts use `Math.floor`, the same as the mobile app.
- "Pro has clients" uses its own fee setting (19% for now, charged to the shop, never the pro). The feature is built in both apps: the shop lists it, the pro books it and pays the fee.
- A rating stays hidden until it has the set number of ratings (3). Until then it shows as "New".
- All amounts and lists are settings, so they can change without new code.

## Code map

- `src/lib/types.ts`: the data shapes. Match these when building the API.
- `src/lib/seed.ts`: the sample data and the default settings.
- `src/lib/store.ts`: the store and every admin action. Each action becomes an API call later.
- `src/app/(admin)/`: the screens. `src/components/`: the shell and shared pieces.
- `src/lib/auth.ts`: the demo login.

## Not built yet

- Real login, real uploads (documents show a placeholder), real payments and notifications. All need the backend.
- Real data export and real erasure (the Data requests screen is the admin process; the backend does the work).
- Analytics charts beyond the overview.
