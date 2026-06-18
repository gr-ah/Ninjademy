# Bot Protection Plan

Mitigations to prevent content scraping and XP farming. Implement in priority order.

## Threat Model

| Surface | Attack |
|---|---|
| `GET /api/questions` | Enumerate all questions by iterating subject + level |
| `POST /api/sessions/[id]/answer` | Auto-submit correct answers to farm XP and level up |

Both require a valid Supabase session, but a free account is enough to abuse them.

---

## What's Already in Place

- Auth gate on every API route via `getUser()` — bots need a valid session
- Replay guard in the answer route (`existing?.answered_at`) — no double-submit on the same question
- Session ownership check (`session.user_id !== user.id`) — no cross-user session abuse

---

## Mitigations (Priority Order)

### 1. Rate Limiting — High Impact
**Files:** `middleware.ts`  
**Dependency:** Upstash Ratelimit or Vercel KV (needs approval before adding)

Add per-user (or per-IP for unauth) request counters keyed by `userId:route:minute`.

Limits:
- `/api/questions` → 60 req/min per user
- `/api/sessions/*/answer` → 30 req/min per user

Return `429` when exceeded.

---

### 2. Answer Timing Enforcement — High Impact
**Files:** `app/api/sessions/[id]/answer/route.ts`, `supabase/migrations/`

Add a `served_at` timestamp to `session_questions`, populated when questions are fetched.
In the answer route, reject submissions where `Date.now() - served_at < 1500ms`.

```ts
const MIN_ANSWER_MS = 1500;
if (elapsed < MIN_ANSWER_MS) {
  return NextResponse.json({ data: null, error: "Answer submitted too fast" }, { status: 429 });
}
```

Migration needed: `ALTER TABLE session_questions ADD COLUMN served_at timestamptz;`

---

### 3. Level-Bound Question Serving — Medium Impact
**Files:** `app/api/questions/route.ts`

Fetch the user's actual level from `subject_levels` and reject requests where `|requestedLevel - actualLevel| > 2`.
Prevents iterating all levels to dump the full question bank.

---

### 4. Security Headers + `robots.txt` — Low-Medium Impact
**Files:** `next.config.ts`, `public/robots.txt`

Add to `next.config.ts`:
```ts
headers: async () => [{
  source: "/(.*)",
  headers: [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ],
}]
```

`public/robots.txt`:
```
User-agent: *
Disallow: /api/
Disallow: /play/
Allow: /sign-in
```

---

### 5. Supabase RLS Audit — High Impact (Defense in Depth)
**Files:** `supabase/migrations/`

Verify RLS policies enforce user-scoped access at the DB layer, not just the app layer.

Key policies to confirm/add:
```sql
-- subject_levels
CREATE POLICY "own rows only" ON subject_levels
  FOR ALL USING (user_id = auth.uid());

-- session_questions
CREATE POLICY "own session only" ON session_questions
  FOR ALL USING (
    session_id IN (SELECT id FROM game_sessions WHERE user_id = auth.uid())
  );
```

---

### 6. Cloudflare Bot Fight Mode — Medium Impact
No code changes. Put Cloudflare in front of the Vercel origin:
- Enable Bot Fight Mode (free tier) — blocks known bot ASNs automatically
- Optionally enable JS Challenge for suspicious traffic patterns

---

## Summary

| # | Mitigation | Effort | Impact |
|---|---|---|---|
| 1 | Rate limiting on API routes | Medium | High |
| 2 | Answer timing enforcement | Low | High |
| 3 | Level-bound question serving | Low | Medium |
| 4 | Security headers + robots.txt | Low | Low–Medium |
| 5 | Supabase RLS audit | Low | High |
| 6 | Cloudflare Bot Fight Mode | Low | Medium |
