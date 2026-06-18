---
name: performance-check
description: Use this skill whenever the user wants to audit, profile, or improve performance of the web or mobile app — triggers include "performance check", "perf audit", "slow", "bundle size", "N+1", "re-render", "Core Web Vitals", "LCP", "CLS", "INP", "Supabase query", or a request to find what's making the app sluggish. Produces a ranked findings report (file:line, severity, fix) and applies fixes only when approved. Scope is apps/web (Next.js 15) and apps/mobile (Expo 52).
---

Audit the platform for performance regressions. Report findings as a table — `file:line` · severity (blocker / high / medium) · the concrete fix — then apply fixes only when the user approves. Never introduce new dependencies without approval.

## Step 1: Static analysis gate

Run type-check and lint first — type errors can mask perf issues and ESLint catches some anti-patterns:

```bash
npm run typecheck && npm run lint
```

Fix any errors before continuing; a build with type errors is untrustworthy.

## Step 2: Bundle size (web)

Next.js 15 App Router splits bundles per route. Identify unusually large client chunks:

```bash
cd apps/web && ANALYZE=true npm run build 2>&1 | tail -60
```

`@next/bundle-analyzer` is **not installed** — if the user wants the visual treemap, get approval before adding it. Without it, use the build output table to spot routes with large First Load JS (flag anything over 100 kB shared or 200 kB per-route).

Manual checks:
- Grep for client components importing heavy server-side libs: `grep -rn "^'use client'" apps/web/app apps/web/components | xargs grep -l "supabase\|fs\|path"` — server-only imports in client components bloat the bundle.
- Identify components that could be server components: any component that only reads data and has no interactivity (no `useState`, `useEffect`, event handlers) should drop `'use client'`.

```bash
# Find 'use client' files with no hooks or event handlers (candidates for server components)
grep -rln "^'use client'" apps/web/app apps/web/components | while read f; do
  grep -qE "useState|useEffect|useCallback|useMemo|useRef|onClick|onChange|onSubmit" "$f" || echo "CANDIDATE: $f"
done
```

## Step 3: Supabase query patterns

N+1 queries and missing `.select()` column filters are the most common DB perf killers.

```bash
# Find all supabase query chains
grep -rn "\.from(" apps/web/lib apps/web/app/api --include="*.ts"
```

Check each query for:
- **N+1**: a query inside a loop or `.map()`. Should be a single batched query with `.in()`.
- **Over-fetching**: `.select('*')` when only a few columns are needed. Always name columns.
- **Missing index signals**: filtering on columns other than `id` / `user_id` without an index. Cross-reference `supabase/migrations/` — if no `CREATE INDEX` exists for a filtered column, flag it.
- **RLS round-trips**: multiple sequential awaits to the same table in one request handler can often be merged into one query with a join.

```bash
# Find select('*') calls
grep -rn "\.select('\*')" apps/web --include="*.ts"

# Find supabase calls inside map/forEach (N+1 pattern)
grep -rn "\.map\|\.forEach" apps/web/app/api --include="*.ts" -A5 | grep "supabase\|\.from("
```

## Step 4: React re-render hygiene (web + mobile)

Unnecessary re-renders tank perceived performance, especially in the game loop.

```bash
# Unstable inline objects/arrays as props
grep -rn "style={{" apps/web/components apps/web/app --include="*.tsx"

# Anonymous functions passed as props (create new ref each render)
grep -rn "={()=>" apps/web/components --include="*.tsx" | grep -v "onClick\|onChange\|onSubmit"

# Missing keys in lists
grep -rn "\.map(" apps/web/components --include="*.tsx" -A2 | grep -v "key="
```

Flag any component in the hot game path (`components/game/`) that:
- Creates objects/arrays inline in JSX (`style={{ }}`, `className={[...]join('')}`) — extract to constants or `useMemo`.
- Passes new function references as props without `useCallback`.
- Uses `useEffect` with missing or overly broad dependency arrays.

Check the Zustand store (`lib/store/session-store.ts`): selectors should be granular — subscribing to the whole store object causes re-renders on any state change. Each component should select only the slice it needs.

## Step 5: Image and asset optimization (web)

```bash
# Find <img> tags (not Next.js <Image>) — no lazy load, no size optimization
grep -rn "<img " apps/web --include="*.tsx"

# Find large static assets
find apps/web/public -type f \( -name "*.png" -o -name "*.jpg" -o -name "*.jpeg" \) -size +100k
```

All images should use `next/image` with explicit `width`/`height` or `fill`. SVGs used as decorative icons should be `aria-hidden` (also an a11y win).

## Step 6: API route response time

Check API routes for synchronous work that could be parallelized:

```bash
grep -rn "^export async function" apps/web/app/api --include="*.ts" -l | xargs grep -l "await"
```

For each route, look for sequential `await` calls that are independent — they should be `await Promise.all([...])`. Common example: fetching user data and subject levels in series when both can be fetched in parallel.

## Step 7: Mobile-specific (apps/mobile)

React Native perf issues concentrate in list rendering and the JS thread.

```bash
# FlatList without getItemLayout (disables scroll position optimization for fixed-height rows)
grep -rn "<FlatList" apps/mobile --include="*.tsx" -A10 | grep -v "getItemLayout"

# ScrollView rendering long lists (should be FlatList/FlashList for >20 items)
grep -rn "<ScrollView" apps/mobile --include="*.tsx"

# Images without explicit dimensions (causes layout thrash)
grep -rn "<Image" apps/mobile --include="*.tsx" -A3 | grep -v "width\|height\|style"
```

Also check: any `useEffect` in a screen component that triggers on every focus (`useFocusEffect` without `useCallback`) will re-fetch data on every navigation.

## Output

A findings table ranked by severity (blocker → high → medium), grouped by area (Bundle / DB / Re-renders / Assets / Mobile). Then — only if the user approves — apply changes and verify:

```bash
npm run typecheck && npm run lint && npm run test
```

Note which fixes require a new DB migration (add to `supabase/migrations/` with the next sequential number).
