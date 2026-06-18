# Phase 2 — Roblox Integration

**Timeline:** October – December 2026
**Goal:** Link Ninjademy and Roblox accounts, sync learning achievements into Roblox as in-game rewards, and publish the first batch of cross-platform virtual items.

---

## Overview

The Roblox integration creates a bidirectional bridge between Ninjademy's educational achievement system and Roblox's UGC ecosystem. Players who link their accounts unlock exclusive avatar gear in Roblox by completing learning milestones in Ninjademy — turning academic progress into social, visible rewards inside one of the world's largest gaming platforms.

The integration operates via three mechanisms: OAuth account linking using Roblox OpenID Connect, a Ninjademy Rewards API that Roblox game servers query for player entitlements, and an achievement webhook that Ninjademy pushes to Roblox Open Cloud when a qualifying milestone is reached.

---

## Account Linking Flow

- Player taps 'Link Roblox Account' in Ninjademy settings (web or mobile)
- Ninjademy redirects to Roblox OAuth 2.0 authorization endpoint (`openid`, `profile` scopes)
- On callback, Ninjademy exchanges the authorization code for access + refresh tokens
- Ninjademy stores `{ ninja_user_id, roblox_user_id, roblox_username, linked_at }` in `linked_accounts` table
- Confirmation notification sent to player and parent account
- Unlink supported at any time; purges stored Roblox tokens

> **Security:** Roblox OAuth tokens are stored AES-256 encrypted in Supabase, never in the client. The Rewards API is server-to-server only, authenticated by a signed JWT. Parent accounts can review and revoke any child's Roblox link.

---

## Achievement → Reward Trigger System

When a player reaches a qualifying milestone, a Supabase database trigger fires a Postgres `NOTIFY` event. A Supabase Edge Function checks for a linked Roblox account and calls the Roblox Open Cloud Inventory API to grant the item.

| Ninjademy Achievement | Roblox Reward | Item Type |
|---|---|---|
| Level 5 in any subject | Scholar Backpack | Back accessory |
| 10 Math sessions completed | Equation Spectacles | Face accessory |
| Level 10 in Reading | Story Scroll Hat | Hat |
| 10 Science sessions | Lab Coat | Shirt |
| Level 5 in Writing | Quill & Ink Pen | Hand accessory |
| All subjects Level 5+ | Ninjademy Champion Crown | Hat (rare) |
| 30-day learning streak | Streak Flame Aura | Particle effect |
| All subjects Level 10+ | Master Scholar Robe | Outfit (legendary) |

---

## Rewards API Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/roblox/entitlements/:robloxUserId` | Returns earned item IDs. Called by Roblox game server on `PlayerAdded`. |
| `POST /api/roblox/webhook/achievement` | Internal — Edge Function calls this to trigger item grant via Open Cloud. |
| `GET /api/roblox/link-status/:ninjaUserId` | Returns linked Roblox info for a Ninjademy user. Used by settings UI. |
| `DELETE /api/roblox/unlink/:ninjaUserId` | Revokes account link and purges stored tokens. |

---

## Database Schema

```sql
-- linked_accounts
CREATE TABLE linked_accounts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ninja_user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roblox_user_id   BIGINT NOT NULL UNIQUE,
  roblox_username  TEXT NOT NULL,
  access_token     TEXT NOT NULL,  -- AES-256 encrypted
  refresh_token    TEXT NOT NULL,  -- AES-256 encrypted
  token_expires_at TIMESTAMPTZ NOT NULL,
  linked_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(ninja_user_id)
);

-- item_catalog
CREATE TABLE item_catalog (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  subject         TEXT,
  rarity          TEXT NOT NULL CHECK (rarity IN ('common','uncommon','rare','epic','legendary')),
  roblox_asset_id BIGINT,
  unlock_criteria JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- player_items
CREATE TABLE player_items (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id           UUID NOT NULL REFERENCES item_catalog(id),
  earned_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  granted_to_roblox BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(user_id, item_id)
);
```

## Achievement Processor Edge Function

- Trigger: `AFTER INSERT OR UPDATE OF level ON subject_levels`
- Loads player's `linked_account`; skips if not linked
- Queries `item_catalog` for items whose `unlock_criteria` matches the new level
- Inserts into `player_items` (`ON CONFLICT DO NOTHING` for idempotency)
- Calls Roblox Open Cloud: `POST /cloud/v2/users/{robloxUserId}/inventory-items`
- Sets `granted_to_roblox = true` on success; retries up to 3× on 5xx errors
- Failed grants queued in a dead-letter table for manual review

## Roblox Luau Integration Script

```lua
-- NinjademyRewards.luau (ServerScriptService)
local HttpService = game:GetService("HttpService")
local BASE   = "https://api.ninjademy.com"
local SECRET = -- stored via Open Cloud environment variable

local function getEntitlements(robloxUserId: number)
  local url = BASE .. "/api/roblox/entitlements/" .. robloxUserId
  local ok, res = pcall(HttpService.GetAsync, HttpService, url,
    false, { Authorization = "Bearer " .. SECRET })
  if not ok then return {} end
  return HttpService:JSONDecode(res).data or {}
end

game.Players.PlayerAdded:Connect(function(player)
  local items = getEntitlements(player.UserId)
  for _, itemId in ipairs(items) do
    rewardPlayer(player, itemId)
  end
end)
```

## New TypeScript Types (`packages/types`)

- `LinkedAccount` — `ninjaUserId`, `robloxUserId`, `robloxUsername`, `linkedAt`
- `ItemRarity` — `'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'`
- `ItemCatalog` — `id`, `name`, `subject`, `rarity`, `robloxAssetId`, `unlockCriteria`
- `PlayerItem` — `userId`, `itemId`, `earnedAt`, `grantedToRoblox`
- `UnlockCriteria` — `{ type: 'level' | 'streak' | 'sessions', subject?, threshold }`

## Rate Limits & Mitigations

| API | Limit | Mitigation |
|---|---|---|
| Open Cloud Inventory | 60 req/min | Queue grants via `pg_notify`; batch where possible |
| OAuth token refresh | 1 req/user/10 min | Cache encrypted refresh tokens; refresh only on 401 |
| Rewards API (Luau) | 1 req/player join | Cache entitlements in DataStore with 1h TTL |
| Open Cloud Assets upload | 10 uploads/min | Stagger batch uploads; exponential backoff queue |

---

## Milestones

| Milestone | Owner | Target | Status |
|---|---|---|---|
| Roblox OAuth account linking (web) | Backend | Oct 10 | ⬜ Pending |
| `linked_accounts` DB migration | Backend | Oct 10 | ⬜ Pending |
| Achievement trigger + Edge Function | Backend | Oct 24 | ⬜ Pending |
| Rewards API v1 (4 endpoints) | Backend | Nov 7 | ⬜ Pending |
| Roblox Luau integration script | Roblox Dev | Nov 14 | ⬜ Pending |
| Initial item catalog (8 items) | Design | Nov 21 | ⬜ Pending |
| Account linking on mobile | Mobile | Nov 28 | ⬜ Pending |
| Phase 2 QA + Roblox experience launch | All | Dec 12 | ⬜ Pending |
