# UI_SPEC: "My Cover" as a tab inside a fictional host app

Overrides the routes and UI layer of PRD.md and ARCHITECTURE.md. No change to the DB, session, AI layer, evals, events, rate limits, masking or API contracts. Hard rule 5 stands: no Urban Company logo, colours, fonts, imagery, service names (e.g. "Native", "InstaHelp"), prices or ratings.

## Concept
- Host shell "HomeServe (concept)": non-functional placeholders. Only "My Cover" works.
- Persistent, non-dismissible banner, 28px strip, 12px text: "Concept prototype · independent fellowship case study · not affiliated with Urban Company".

## Routes
| Route | Page |
|---|---|
| `/` | Landing; "Start" opens `/app/cover` |
| `/app` | Host Home placeholder |
| `/app/rewards`, `/app/products` | One card: "Part of the host app. Not built in this concept. Try My Cover →" |
| `/app/cover` | Your cover |
| `/app/cover/log` | Log a service |
| `/app/cover/services/[id]/edit` | Edit |
| `/app/cover/notes`, `/app/cover/notes/[applianceId]` | Home notes |
| `/app/cover/notes/[applianceId]/show` | Show-to-pro (full screen, no tab bar) |
| `/app/cover/help` | Something went wrong (agent) |
| `/app/cover/cases`, `/app/cover/cases/[id]` | Cases |
| `/app/cover/settings` | Settings |

Old paths `/app/log`, `/app/home`, `/app/help`, `/app/cases`, `/app/settings` get permanent redirects. The API routes (`/api/*`) are unchanged.

## Tokens (`tailwind` theme + `lib/design/tokens.ts`)
- ink #14213D, body #3B4558, muted #6B7380, border #E3E6EB, page #FFFFFF, surface #F6F7F9, card #FFFFFF
- primary #1F5FAE, primary-soft #E8F0FA, attention #A9461A, attention-soft #FBEFE8, host header gradient #22324F to #2E4A73
- Inter for all text; Space Grotesk only for big numbers. Sizes 28/34, 20/26, 16/24, 14/20, 12/16 (banner and captions only). Body never below 14px.
- Radius: card 16, tile 14, pill 999, tab bar 24. Cards: 1px border, no shadow. Tab bar: 0 8px 24px rgba(20,33,61,.12), white at 92% with backdrop blur.
- lucide-react icons, stroke 1.75, no emoji in chrome. Motion 150–200ms ease-out; reduced motion means fade only.

## Frame
- Column max 430px, centred; desktop backdrop #F6F7F9 with the note "Best on a phone. Open this link on mobile for the real feel."
- Floating tab bar, 72px, 4 tabs: Home, Rewards, Products, My Cover (NEW pill until first visit to `/app/cover`). Active: primary icon and label plus a 3px indicator. `nav aria-label="Main"`, `aria-current="page"`, targets at least 48px. Content padding-bottom 104px.

## Host Home (`/app`)
Navy header 168px ("In 30 mins" / "Your area"), search pill (toast "Search isn't part of this concept."), promo card "New: keep your cover and home history in one place" with "Open My Cover", 6 generic category tiles (toast "Booking isn't part of this concept."; no prices, ratings, time badges), "Recently done" (up to 3 mini cards, hidden when empty). No booking buttons.

## My Cover screens
Detailed behaviour for 6.1 to 6.7 (cover cards and status blocks, log form with Fill in / Paste tabs, notes timeline, show view with Wake Lock, help flow with streamed step progress, refusal card, error copy, cases, settings with typed "DELETE") is in the pasted UI/UX prompt of 2026-12-12; the key rules:
- Cover status always in words plus icon: Active shows days left, Ended shows the date, Unknown says "Cover unknown, check what your booking shows".
- Help result order: issue type and cover, do-this-now (urgent only), next steps, same professional, case summary with Copy, sources, AI note, feedback bar. Refusals use a neutral info card, not error styling.
- Confidence card (F6) is a dismissible card on the list, never a modal.
- Components live in `/components/ui` and `/components/cover`, with demo page `/dev/components` (non-production only).
- Never name the company in the UI chrome; never suggest a service. All strings in `lib/copy.ts`.

## Verify
Lint, typecheck, unit, e2e (tab nav and `aria-current`, NEW pill, host toast, sample to help to copy to feedback, Show has no tab bar), axe on `/app`, `/app/cover`, `/app/cover/help`, the show view, screenshots at 390x844 into `/docs/screenshots/`, a repo search for brand leakage (zero), Lighthouse mobile on `/app/cover`, then live check.
