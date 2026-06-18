# Phase 3 — Virtual Merchandise Ecosystem

**Timeline:** January – March 2027
**Goal:** Expand to 40+ items, launch Ninjademy Avatar Wardrobe in-app, enable Roblox UGC publishing, and build social sharing mechanics.

---

## Ninjademy Avatar Wardrobe

New 'Wardrobe' section in web and mobile — displays full earned item collection.

- Item rarity tiers: Common (grey), Uncommon (green), Rare (blue), Epic (purple), Legendary (gold)
- Equipped-item preview renders a customisable Ninjademy avatar (independent of Roblox)
- Locked items show required milestone with real-time progress bar
- Share button generates a shareable image card (OG image via satori) of current outfit
- Class leaderboard: top-equipped players per school/class (parental consent gated)

---

## Roblox UGC Publishing Pipeline

- 3D assets authored in Blender, exported as `.fbx`, rigged to R15 rig
- Internal review: brand guidelines check, polygon budget <4,000 tris for accessories
- Upload via Open Cloud Assets API (`POST /assets`, multipart form-data)
- On Roblox approval, `assetId` stored in `item_catalog` and linked to achievement trigger
- Batch schedule: 8 items at Phase 2 launch, +8/month through Phase 3 (→ 40 total)

---

## Item Catalog

| Subject | Phase 2 Items | Phase 3 Additions | Total |
|---|---|---|---|
| Math | Equation Spectacles, Calculator Watch | +6 | 8 |
| Reading | Story Scroll Hat, Bookworm Backpack | +6 | 8 |
| Science | Lab Coat, Test Tube Belt | +6 | 8 |
| Writing | Quill Pen, Ink Splash Cape | +6 | 8 |
| Multi | Scholar Backpack, Ninjademy Crown | +6 | 8 |
| **Total** | **10** | **+30** | **40** |

---

## Social Mechanics

- Friends list: link Ninjademy accounts with classmates (parent-approved)
- Item gifting: players can gift duplicate Common/Uncommon items to friends
- Public profile at `ninjademy.app/u/{username}` showing earned items and level badges
- Seasonal events: limited-time item drops tied to school calendar (back-to-school, exams)
- Roblox group integration: Ninjademy-linked players get automatic Ninjademy Group rank in Roblox

---

## Milestones

| Milestone | Owner | Target | Status |
|---|---|---|---|
| Ninjademy Avatar Wardrobe (web + mobile) | Frontend | Jan 16 | ⬜ Pending |
| Item rarity system + DB schema | Backend | Jan 16 | ⬜ Pending |
| OG share card generator (satori) | Web | Jan 30 | ⬜ Pending |
| Roblox UGC batch (Phase 3 items) | Design | Feb 6 | ⬜ Pending |
| Social friends + gifting system | Full-stack | Feb 20 | ⬜ Pending |
| Seasonal event framework | Backend | Feb 27 | ⬜ Pending |
| Full 40-item catalog published | Design | Mar 6 | ⬜ Pending |
| Phase 3 QA + ecosystem launch | All | Mar 20 | ⬜ Pending |
