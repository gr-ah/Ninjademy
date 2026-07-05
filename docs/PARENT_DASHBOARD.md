# Parent Dashboard

A parent account can monitor one or more children, pause their access, reset subject progress, and manage account details — all from a dedicated dashboard.

---

## Database Schema

### `users` table additions

| Column | Type | Purpose |
|---|---|---|
| `parent_id` | `UUID` (FK → users.id, nullable) | Links a child to their parent |
| `paused` | `BOOLEAN` (default false) | Parent can block child from playing |
| `role` | `user_role` enum | `student`, `parent`, or `admin` |

An index on `parent_id` keeps child lookups fast.

### RLS policies (migration 009)

All parent policies validate the relationship inline — no separate ownership check table.

| Table | Operation | Guard |
|---|---|---|
| `users` | SELECT | `parent_id = auth.uid()` |
| `users` | UPDATE | `parent_id = auth.uid()` |
| `users` | INSERT | `parent_id = auth.uid() AND role = 'student'` |
| `subject_levels` | SELECT/UPDATE | EXISTS on users.parent_id |
| `game_sessions` | SELECT | EXISTS on users.parent_id |
| `session_questions` | SELECT | JOIN EXISTS on users.parent_id |

### Stored procedures (migration 010; `get_child_daily_accuracy` replaced `get_child_weekly_accuracy` in migration 029)

All RPCs include an inline `auth.uid()` ownership check.

| RPC | Returns | Window |
|---|---|---|
| `get_child_session_history(p_child_id, p_limit, p_offset)` | Paginated completed sessions | Last 30 days |
| `get_child_daily_accuracy(p_child_id)` | Accuracy by day + subject | Last 12 weeks |
| `get_weekly_report_data()` | All parent→child metrics | Last 7 days; service-role only |
| `get_daily_parent_reminder_targets()` | Children who haven't played today, with parent email | Today; service-role only |

---

## Web Routes

All parent routes are under `app/(app)/parent/` and inherit the `(app)` layout (auth check) plus the parent layout (role check → `RoleGateBanner` if not a parent).

| Route | Purpose |
|---|---|
| `GET /parent/dashboard` | Main overview: child selector, subject levels, controls, accuracy chart, session history |
| `GET /parent/children/new` | Add child account form |
| `GET /parent/children/[childId]` | Edit child name, reset password, remove/unlink child |
| `GET /parent/settings` | Edit parent name, email, password |

### Role-based routing

`app/(kid)/dashboard/page.tsx` redirects to `/parent/dashboard` when `profile.role === "parent"` — so parents landing on `/dashboard` after sign-in go to the right place.

---

## Server Actions (`app/(app)/parent/actions.ts`)

| Action | Auth check | What it does |
|---|---|---|
| `upgradeToParent()` | Profile must exist, not already parent, no parent_id | Sets `users.role = 'parent'` |
| `createChildAccount(name, email, password)` | Parent role | `admin.auth.admin.createUser` + links parent_id via service role |
| `pauseChild(childId, paused)` | `verifyChildOwnership` | Toggles `users.paused` |
| `resetSubjectProgress(childId, subject)` | `verifyChildOwnership` | Resets level/XP to 1/0; closes open sessions via admin client |
| `updateChildName(childId, name)` | `verifyChildOwnership` | Updates `users.name` via RLS |
| `updateChildPassword(childId, password)` | `verifyChildOwnership` | `admin.auth.admin.updateUserById` |
| `removeChild(childId, hard)` | `verifyChildOwnership` | Soft: null `parent_id`. Hard: `admin.auth.admin.deleteUser` |
| `updateParentName(name)` | Parent role | Updates own `users.name` |
| `updateParentEmail(email)` | Parent role | `supabase.auth.updateUser({ email })` — sends confirmation link |
| `updateParentPassword(password)` | Parent role | `supabase.auth.updateUser({ password })` |

### Service-role usage

The admin client (`lib/supabase-admin.ts`) is used only for:
- Creating child auth accounts (bypasses sign-up flow)
- Updating child passwords (requires admin privilege)
- Hard-deleting child auth accounts
- Closing open sessions during progress reset (bypasses child's RLS)

---

## Web API Routes (mobile-accessible)

Mobile apps cannot call Next.js server actions. These thin routes proxy parent mutations through the same server-side logic, authenticated via `Authorization: Bearer <jwt>`.

| Route | Body | Action |
|---|---|---|
| `POST /api/parent/pause-child` | `{ childId, paused }` | `setChildPaused` + ownership check |
| `POST /api/parent/reset-subject` | `{ childId, subject }` | `resetSubjectLevel` + close sessions |

---

## Mobile Routes (`apps/mobile/app/(parent)/`)

| File | Purpose |
|---|---|
| `_layout.tsx` | Stack shell; redirects non-parents to `/(app)/` |
| `dashboard/index.tsx` | Children list, subject levels grid, recent sessions, pause toggle |

### Role-based routing

`app/_layout.tsx` (RootLayout) adds an effect on `role`:

```ts
useEffect(() => {
  if (isLoading || !session || role !== "parent") return;
  if (segments[0] !== "(parent)") router.replace("/(parent)/dashboard");
}, [role, isLoading, session, segments]);
```

Role is fetched asynchronously after auth via `supabase.from("users").select("role")` and stored in `useAuthStore`. Default before the fetch resolves is `"student"`, so parents briefly see the student dashboard then redirect — acceptable UX for now.

### Mobile query helpers (`lib/queries/parent.ts`)

| Function | Returns |
|---|---|
| `getChildren(parentId)` | `ChildRow[]` from `users` table |
| `getChildSubjectLevels(childId)` | `SubjectLevelRow[]` from `subject_levels` |
| `getChildRecentSessions(childId)` | Last 7 `SessionRow[]` via `get_child_session_history` RPC |

---

## Weekly Email Report

**Edge Function:** `supabase/functions/weekly-report/index.ts`  
**Schedule:** Every Sunday at 8 AM (configured in Supabase Dashboard → Edge Functions → Schedules)  
**Email provider:** Resend (`RESEND_API_KEY` set in Supabase Dashboard → Settings → Edge Functions)

Flow:
1. Calls `get_weekly_report_data()` (service-role only RPC) to get all parent→child metrics for the past 7 days
2. Groups by parent email → per-child subject table
3. Sends HTML email via Resend API
4. Returns `{ sent, failed }` counts

---

## Daily Reminder

**Edge Function:** `supabase/functions/daily-reminder/index.ts`
**Schedule:** Daily at 23:00 UTC (configured in Supabase Dashboard → Edge Functions → Schedules)
**Email provider:** Resend (same `RESEND_API_KEY` / `FROM_EMAIL` as the weekly report)

Emails a parent once a day if their child hasn't played yet that day — distinct
from the mobile `streak-reminder` push (migration 014), which only fires for
users who played *yesterday* but not yet today. This one fires for *any* day
with no session so far, regardless of yesterday.

Flow:
1. Calls `get_daily_parent_reminder_targets()` (service-role only RPC, migration 030) — one row per child who is unpaused, hasn't played today, and whose parent hasn't opted out
2. Groups by parent email → list of child names (one email per parent, even with multiple kids)
3. Sends HTML email via Resend API
4. Returns `{ sent, failed }` counts

Both this and `streak-reminder` respect `users.daily_reminder_opt_in` (default
`true`). Parents toggle their own row from `/parent/settings`; students toggle
their own row via the "Don't remind me" link on the dashboard's daily-reminder
banner (`apps/web/app/(kid)/dashboard/page.tsx`).

---

## Security Model

- **Answers never sent to clients:** `lib/questions.ts:selectAdaptiveQuestions` only returns `id, type, prompt, options` as `ClientQuestion` — never `answer` or `explanation`
- **All parent queries validate ownership inline:** RLS policies use EXISTS subqueries checking `parent_id = auth.uid()` — no separate ownership table
- **Service-role scope is minimal:** Admin client is used only where Supabase RLS cannot fulfill the operation (auth user creation/deletion, cross-user session writes)
- **Mobile auth:** Bearer token validated via `admin.auth.getUser(token)` in `lib/api-auth.ts` before any data access
