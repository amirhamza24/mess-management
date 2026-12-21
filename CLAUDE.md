@AGENTS.md

# MessHisab

Bangladesh-focused, multi-tenant mess management & monthly accounting SaaS (meals, bazar, house rent, other expenses, payments, settlement). Next.js 16 (App Router) + PostgreSQL via Prisma 7 (`@prisma/adapter-pg`) + own JWT cookie auth (jose + bcryptjs) + TanStack Query + shadcn/ui (Base UI flavour) + Tailwind v4.

## Commands

```bash
npm run dev            # dev server (needs .env.local: DATABASE_URL, JWT_SECRET)
npm run build          # prisma generate + next build (also type-checks)
npm run lint           # eslint (react-hooks v7 rules are strict; prefer useWatch over form.watch)
npm test               # accounting unit tests (node --test, no DB needed)
npx tsc --noEmit       # type-check only
npm run db:migrate     # prisma migrate deploy (prisma/migrations)
npm run db:seed        # super admin + demo mess (prisma/seed.ts, idempotent)
npx next typegen       # regenerate PageProps/RouteContext types after adding routes
```

`prisma.config.ts` loads `.env.local` then `.env`. On Supabase, migrations need the **session pooler (:5432)** URL. Schema changes: edit `schema.prisma`, then add a migration (`npx prisma migrate dev --create-only`, or `prisma migrate diff` + hand-written SQL when existing data must be transformed, like `20261004000000_multi_mess`). Databases created earlier with `db push` were baselined with `prisma migrate resolve --applied 0_init`.

## Architecture

- **Tenancy**: every `Mess` is isolated. `Member` (the mess membership, `@@map("members")`) has `mess_id` + `role` (`manager` | `member`); a user belongs to at most one mess (`user_id` unique). Monthly data hangs off `MonthlyCycle.mess_id`. **Never accept a mess id from the client** — `src/server/context.ts` derives it: `requireMess()` = approved user → membership → mess → status must be `active` (else `NO_MESS` / `MESS_PENDING` / `MESS_INACTIVE` / `MESS_REJECTED`); `requireMessManager()` adds the role check. Any client-sent cycle/member/record id is verified to belong to that mess (`cycleOfMess`, `openCycle(cycleId, messId)`, `memberOfMess`) and answers `NOT_FOUND` otherwise (no leaks).
- **Platform roles**: `User.platform_role` is `super_admin` | `user`. Super admins never belong to a mess; they use `/admin` (`requireSuperAdmin()`), and mess-scoped queries reject them. The first account on an empty database becomes super admin.
- **Mess lifecycle**: `createMess` (any approved user without a mess) creates mess `pending` + the creator's manager membership in one transaction. Super admin: pending → `active` (approve) or `rejected` (with reason); rejected → active; active ⇄ `inactive`. Every change writes a `MessActivity` row (`logActivity`). Mess names are unique case-insensitively via `name_key` (lower-cased, whitespace-collapsed) with a unique index → `MESS_NAME_TAKEN`.
- **Accounts & joining**: registering with intent "create" gives an approved account that lands on `/welcome`; intent "join" picks an active mess (`searchMesses`, public) and waits as `pending` with `requested_mess_id` until that mess's manager approves on `/users` (Approvals). Managers can switch any approved account of their mess between manager and member; the last manager can't be demoted/suspended (`assertNotLastManager(messId, memberId)`). Passwords are reset by managers. `deleteMember` permanently removes a member with all their meals/payments/rent (type-the-name confirmation); a linked account survives without a mess.
- **Gates**: `src/proxy.ts` only checks the JWT signature. `src/app/(app)/layout.tsx` sends super admins to `/admin`, users without a mess to `/welcome`, non-active messes to `/mess-status`. The client also bounces there when a query/action returns a `MESS_*`/`NO_MESS` code (`src/lib/api.ts`). The server checks are what matter.
- **Reads** go through `src/server/queries.ts` (+ `admin-queries.ts`), exposed by `/api/query/[name]` (Server Functions run one at a time, so reads use a route). Client: `query("name", ...args)` inside TanStack Query hooks. **Writes** are Server Actions in `src/actions/*.ts` wrapped in `run()` → `{ ok, data } | { ok: false, error: CODE }`; client: `errOf(await action())` then `t(errorKey(code))`.
- **Accounting** is one pure function, `computeAccounting` in `src/lib/accounting.ts` (integer paisa / half-meal math, unit tested). Meal rate = food ÷ total meals, rounded half up to 1 decimal (58.88 → 58.9; shown with `money(x, { rate: true })`), and meal cost = meals × that rounded rate; rent and other expenses never touch it; other expenses split among *active* monthly members; total cost = meal cost + other share; paid = own bazar (food expenses grouped by `paid_by`, bazar bought from the mess fund is entered with buyer `MESS_FUND` from `lib/constants.ts`, stored as `paid_by = null` and credited to nobody) + mess payments (deposits); balance = total cost − paid (positive = due / "will pay", negative = "will receive"). The Reports "Bazar & Hisab" tab (`features/reports/bazar-hisab-report.tsx`) shows it end to end; downloads go through `components/common/download-menu.tsx` (PNG/JPG via html-to-image, PDF via jspdf). **House rent is a separate account**: it never enters total cost, paid or balance (Monthly Hisab, Reports, print, hisab card); `rent`/`rent_paid` per member exist only for the House Rent page. Read it via `useCycleSummary`; don't duplicate. Clicking a settlement row opens `features/accounts/member-hisab-dialog.tsx` (fixed-colour card exported to PNG/JPG with `html-to-image`).
- **Settling up** (Monthly Hisab, closed months only): `settlements` rows record money collected from (`collect`) or given to (`payout`) a member after the month is closed, partial amounts allowed (`src/actions/settlements.ts`, `features/accounts/settle-up.tsx`). They never enter the accounting; progress is the pure, unit-tested `settlementProgress` in `src/lib/settlement.ts`. Reports "Settle up" tab = read-only, downloadable `features/reports/settle-up-report.tsx`.
- **One payment ledger**: `payments.purpose` is `mess` or `rent`; rent status is derived from rent payments. The Payments and Other Expenses menus/routes were removed on purpose (data, actions and the payment dialog used by House Rent remain); don't re-add them unasked.
- **Visibility**: `cycleSummary` returns every member's row to every member of the mess (full report for all). Member-facing hisab tables use the simple columns Total Meals · Meal Rate · Total Bazar (`paid`) · Expense (`total_cost`) · Balance (`SettlementTable` / `SettlementCard` in `features/accounts/settlement.tsx`; Reports "Member" tab = `features/reports/member-report.tsx`, downloadable).

## Code layout

- `src/app/(auth)` login/register/forgot; `src/app/(app)` mess pages (thin files rendering `features/*`); `src/app/admin` platform admin; `src/app/welcome` create-mess onboarding; `src/app/mess-status` pending/rejected/inactive screen; `src/app/print/[cycleId]` printable report; `src/app/api/query/[name]` reads; `src/app/auth/signout` cookie clearing.
- `src/server/` server-only: `db.ts`, `session.ts`, `context.ts` (tenant context), `queries.ts`, `admin-queries.ts`, `guards.ts`, `errors.ts`, `serialize.ts`.
- `src/features/<module>/` — page component + `queries.ts`. `features/mess/mess-provider.tsx` holds user, mess, role, cycles, roster and the selected month (`period`, `cycle`, `canEdit`). `features/admin` = admin shell, filters (Popover + Calendar range), `MessTable`, `MessActionsProvider` (confirm → loading → toast for approve/reject/activate/deactivate). `features/mess-setup` = welcome/create-mess + status screens.

## Conventions

- **No hard-coded UI text.** Keys in `src/i18n/en.ts` (source) and `src/i18n/bn.ts` (type-checked to the same shape); `useI18n()` → `t`, `money`, `num`, `date`, `monthName`.
- Zod schemas in `src/lib/validation.ts` use translation keys as messages and are shared by forms and Server Actions.
- Error codes live in `src/server/errors.ts`; map new ones in `src/lib/errors.ts`. Never show raw DB errors.
- Every state-changing action (including form saves and logout) needs a confirmation dialog with a loading label ("Approving…") and a success/error toast (sonner). Use `useConfirm()` (`{ title, action, pendingLabel }`) or `useConfirmSave()` for form saves, both in `components/providers/confirm-provider.tsx`; sign out via `features/auth/use-sign-out.ts`.
- UI primitives are shadcn **Base UI**: `render={<Link …/>}` (+ `nativeButton={false}` on `Button`) instead of `asChild`; prefer `components/common/simple-select.tsx`; `ui/combobox.tsx` for async pickers. Adding shadcn components: answer "no" to overwrite prompts (button/input/select sizes are customised).
- Page wrappers use `grid grid-cols-1` so wide tables scroll inside their container.
- Member names: `Member.full_name` (English, required) + optional `full_name_bn`; in Bangla without `full_name_bn` the name is transliterated by `toBanglaName` (`lib/bangla-name.ts`, dictionary + phonetic rules). Always render names with `localName(m)` from `useI18n()` (or `useMemberNames()` for ids), never `m.full_name` directly; keep English for sorting and the delete type-to-confirm check.
- Money is `Decimal(12,2)`, meals `Decimal(4,1)`; amounts reach the client as numbers — still pass through `toNumber()`.
- Buttons: the default `Button` variant is the violet→fuchsia→indigo gradient with a hover shift + shine (`.btn-gradient` in `globals.css`, same look as the sign-in button); outline/destructive get gradient hovers too. Keep new primary actions on `<Button>` instead of custom colours.
- Auth pages (`features/auth/auth-shell.tsx`): one centred glass card (brand mark + tagline above it) over a soft aurora backdrop that follows the theme (white with pastel violet/fuchsia/sky glows in light, deep `#110726` aurora in dark) with frosted daily-life icons floating at different depths (far = small/blurred) and pointer parallax; pure decoration, no figures or sample data. Everything follows the theme. Tall forms simply scroll (owner prefers that to a compacted layout on short screens). No page-switch transition (owner tried flip/slide variants and wants it plain). Its animations and the button gradient/shine deliberately ignore `prefers-reduced-motion` (owner request; many Windows PCs have animation effects off).
- Design tokens (violet brand, slate neutrals, validated chart palette `--chart-1..6`) are in `src/app/globals.css`; dark mode via `.dark` (next-themes).
