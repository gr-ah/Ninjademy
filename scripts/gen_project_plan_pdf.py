#!/usr/bin/env python3
"""Generates docs/Ninjademy_ProjectPlan.pdf — run from repo root."""

from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    HRFlowable, PageBreak, KeepTogether,
)
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT

# ---------------------------------------------------------------------------
# Theme
# ---------------------------------------------------------------------------
BRAND   = colors.HexColor("#1a1a2e")   # dark navy
ACCENT  = colors.HexColor("#e94560")   # red-pink accent
MUTED   = colors.HexColor("#6b7280")   # slate-grey
SURFACE = colors.HexColor("#f9fafb")   # near-white table fills
LINE    = colors.HexColor("#e5e7eb")   # rule / table border colour

# ---------------------------------------------------------------------------
# Styles
# ---------------------------------------------------------------------------
base = getSampleStyleSheet()

def _s(name, parent="Normal", **kw):
    return ParagraphStyle(name, parent=base[parent], **kw)

H1  = _s("H1",  "Title",   fontSize=22, textColor=BRAND,   spaceAfter=6,  leading=28)
H2  = _s("H2",  "Heading1",fontSize=14, textColor=BRAND,   spaceBefore=18,spaceAfter=4, leading=18)
H3  = _s("H3",  "Heading2",fontSize=11, textColor=BRAND,   spaceBefore=10,spaceAfter=3, leading=14)
SUB = _s("SUB", "Normal",  fontSize=9,  textColor=MUTED,   spaceAfter=2)
BODY= _s("BODY","Normal",  fontSize=9.5,leading=14,        spaceAfter=4)
BULL= _s("BULL","Normal",  fontSize=9.5,leading=14,        spaceAfter=3,  leftIndent=14, bulletIndent=4)
CODE= _s("CODE","Normal",  fontSize=7.8,fontName="Courier",leading=11,    spaceAfter=4,
         backColor=colors.HexColor("#f3f4f6"), leftIndent=12, rightIndent=12,
         borderPadding=(4,6,4,6))
NOTE= _s("NOTE","Normal",  fontSize=8.5,textColor=MUTED,   leading=12,    spaceAfter=4,
         leftIndent=10, borderPadding=3,
         backColor=colors.HexColor("#fffbeb"))
COVER_TITLE = _s("COVER_TITLE", "Title", fontSize=30, textColor=BRAND, alignment=TA_CENTER, spaceAfter=8, leading=36)
COVER_SUB   = _s("COVER_SUB",   "Normal",fontSize=12, textColor=MUTED, alignment=TA_CENTER, spaceAfter=4)
FOOTER      = _s("FOOTER",      "Normal",fontSize=7.5,textColor=MUTED, alignment=TA_CENTER)

def bullet(text):
    return Paragraph(f"• &nbsp;{text}", BULL)

def code(text):
    # Escape for XML then restore newlines
    escaped = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    lines = escaped.split("\n")
    para_text = "<br/>".join(lines)
    return Paragraph(para_text, CODE)

# ---------------------------------------------------------------------------
# Table helpers
# ---------------------------------------------------------------------------
THEAD_BG = BRAND
TROW_ALT = SURFACE

def data_table(headers, rows, col_widths=None):
    data = [[Paragraph(f"<b><font color='white'>{h}</font></b>", BODY) for h in headers]]
    for i, row in enumerate(rows):
        bg = TROW_ALT if i % 2 == 0 else colors.white
        data.append([Paragraph(str(c), BODY) for c in row])

    style = TableStyle([
        ("BACKGROUND",  (0,0), (-1, 0),  THEAD_BG),
        ("ROWBACKGROUNDS",(0,1),(-1,-1), [TROW_ALT, colors.white]),
        ("GRID",        (0,0), (-1,-1),  0.4, LINE),
        ("LEFTPADDING", (0,0), (-1,-1),  6),
        ("RIGHTPADDING",(0,0), (-1,-1),  6),
        ("TOPPADDING",  (0,0), (-1,-1),  4),
        ("BOTTOMPADDING",(0,0),(-1,-1),  4),
        ("VALIGN",      (0,0), (-1,-1),  "TOP"),
    ])
    return Table(data, colWidths=col_widths, style=style, repeatRows=1, hAlign="LEFT")


# ---------------------------------------------------------------------------
# Page callbacks
# ---------------------------------------------------------------------------
def on_page(canvas, doc):
    w, h = doc.pagesize
    canvas.saveState()
    # Top rule
    canvas.setStrokeColor(ACCENT)
    canvas.setLineWidth(1.5)
    canvas.line(doc.leftMargin, h - 0.5*inch, w - doc.rightMargin, h - 0.5*inch)
    # Header text
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(doc.leftMargin, h - 0.4*inch, "Ninjademy — Project Plan 2026")
    canvas.drawRightString(w - doc.rightMargin, h - 0.4*inch, "Confidential")
    # Bottom rule + page number
    canvas.setStrokeColor(LINE)
    canvas.setLineWidth(0.5)
    canvas.line(doc.leftMargin, 0.6*inch, w - doc.rightMargin, 0.6*inch)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawCentredString(w/2, 0.4*inch, f"Page {doc.page}")
    canvas.restoreState()

def on_cover_page(canvas, doc):
    w, h = doc.pagesize
    canvas.saveState()
    canvas.setFillColor(BRAND)
    canvas.rect(0, h - 1.8*inch, w, 1.8*inch, fill=1, stroke=0)
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 26)
    canvas.drawCentredString(w/2, h - 1.1*inch, "Ninjademy")
    canvas.setFont("Helvetica", 12)
    canvas.drawCentredString(w/2, h - 1.45*inch, "Product & Platform Project Plan")
    canvas.setFillColor(ACCENT)
    canvas.setLineWidth(0)
    canvas.rect(0, 0.55*inch, w, 0.04*inch, fill=1, stroke=0)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(MUTED)
    canvas.drawCentredString(w/2, 0.35*inch, "Version 1.0 · June 2026 · Internal Roadmap  |  © 2026 Ninjademy. Confidential & Proprietary.")
    canvas.restoreState()


# ---------------------------------------------------------------------------
# Content
# ---------------------------------------------------------------------------
def build_story():
    S = []
    sp = lambda n=6: S.append(Spacer(1, n))
    hr = lambda: S.append(HRFlowable(width="100%", thickness=0.5, color=LINE, spaceAfter=8, spaceBefore=4))

    # -- Cover -----------------------------------------------------------------
    S.append(Spacer(1, 1.2*inch))
    S.append(Paragraph("Web App · Mobile App · Roblox Integration · Virtual Merchandise", COVER_SUB))
    sp(6)
    S.append(Paragraph("3 Phases  ·  Version 1.0  ·  June 2026  ·  Internal Roadmap", COVER_SUB))
    S.append(PageBreak())

    # -- 1. Executive Summary --------------------------------------------------
    S.append(Paragraph("1. Executive Summary", H2))
    hr()
    S.append(Paragraph(
        "Ninjademy is an adaptive learning game platform that serves personalized educational content "
        "based on each player's current knowledge level, with independent progression tracking across "
        "math, reading, science, and writing. The platform runs on Next.js 15 (web) and Expo SDK 52 "
        "(mobile), backed by Supabase Postgres and a shared TypeScript type library.",
        BODY))
    S.append(Paragraph(
        "This project plan defines three sequential phases: completing the core platform, integrating "
        "with Roblox, and launching a cross-platform virtual merchandise ecosystem that rewards learning "
        "milestones with avatar gear usable in both Ninjademy and Roblox. Phase detail and milestone "
        "tracking live in <b>docs/PHASE1_STATUS.md</b>, <b>docs/PHASE2_STATUS.md</b>, and "
        "<b>docs/PHASE3_STATUS.md</b>.",
        BODY))
    sp()
    S.append(data_table(
        ["Metric", "Target", "Phase"],
        [
            ["MAU (web + mobile)",        "50,000",  "Phase 1 — Q3 2026"],
            ["Roblox account links",       "10,000",  "Phase 2 — Q4 2026"],
            ["Virtual items in catalog",   "40+",     "Phase 2 — Q4 2026"],
            ["Cross-platform items redeemed","5,000", "Phase 3 — Q1 2027"],
            ["Daily active learners",      "15,000",  "Phase 3 — Q1 2027"],
        ],
        col_widths=[2.4*inch, 1.2*inch, 2.6*inch],
    ))
    S.append(Paragraph("Table 1 — Key success metrics across all phases.", SUB))

    # -- 2. Platform Overview --------------------------------------------------
    S.append(Paragraph("2. Platform Overview", H2))
    hr()

    S.append(Paragraph("2.1 Current Architecture", H3))
    S.append(Paragraph(
        "The monorepo is orchestrated by Turborepo with npm workspaces across "
        "<i>apps/web</i> (Next.js 15), <i>apps/mobile</i> (Expo), and "
        "<i>packages/types</i> (shared TypeScript domain types). Authentication is handled "
        "by Supabase Auth with Google and Apple OAuth. All game state is managed in "
        "Zustand stores and persisted to Supabase Postgres.",
        BODY))
    sp()
    S.append(data_table(
        ["Layer", "Technology", "Notes"],
        [
            ["Monorepo",     "Turborepo + npm workspaces",                  "Shared tasks: build, lint, typecheck, test"],
            ["Web",          "Next.js 15, TypeScript, Tailwind CSS v4, shadcn/ui", "App Router; prefer server components"],
            ["Mobile",       "Expo SDK 52, Expo Router, React Native",      "Shared types and store patterns with web"],
            ["Auth",         "Supabase Auth — Google + Apple OAuth",        "Parent/child account model"],
            ["Database",     "Supabase (Postgres)",                         "Migrations in supabase/migrations/"],
            ["Client state", "Zustand",                                     "Active game session; minimal global state"],
            ["Shared types", "packages/types",                              "User, Subject, SubjectLevel, Question, GameSession"],
        ],
        col_widths=[1.1*inch, 2.5*inch, 2.6*inch],
    ))

    sp(6)
    S.append(Paragraph("2.2 Core Domain Model", H3))
    for item in [
        "<b>User</b> — id, email, name, role (student | parent | admin)",
        "<b>Subject</b> — math | reading | science | writing",
        "<b>SubjectLevel</b> — per-user, per-subject level + XP tracking",
        "<b>Question</b> — subject, level, type (multiple-choice | fill-in | drag-drop | true-false), prompt, answer, explanation",
        "<b>GameSession / SessionQuestion</b> — active session with per-question answer tracking",
        "<b>ApiResponse&lt;T&gt; / PaginatedResponse&lt;T&gt;</b> — all API responses must use these wrappers",
    ]:
        S.append(bullet(item))

    sp(6)
    S.append(Paragraph("2.3 Game Mechanics", H3))
    S.append(Paragraph(
        "Players start at Level 1 per subject and are served questions calibrated to their current level. "
        "Correct answers award XP and trigger level-ups; incorrect answers queue a review loop before "
        "progression resumes. Each subject progresses independently.",
        BODY))

    # -- 3. Timeline Overview --------------------------------------------------
    S.append(Paragraph("3. Timeline Overview", H2))
    hr()
    S.append(data_table(
        ["Phase", "Period", "Focus", "Key Deliverable"],
        [
            ["Phase 1", "Jul – Sep 2026", "Core platform",     "Adaptive game loop, parent dashboard, web + mobile launch"],
            ["Phase 2", "Oct – Dec 2026", "Roblox integration","Account linking, 8-item catalog, Roblox experience live"],
            ["Phase 3", "Jan – Mar 2027", "Merch ecosystem",   "40-item catalog, Wardrobe UI, social mechanics, UGC pipeline"],
        ],
        col_widths=[0.75*inch, 1.3*inch, 1.35*inch, 2.8*inch],
    ))
    sp(6)
    S.append(Paragraph(
        "Phase milestone tracking and narrative detail live in the PHASE*_STATUS.md files in docs/.",
        NOTE))

    # -- 4. Technical Appendix — Roblox Integration ---------------------------
    S.append(Paragraph("4. Technical Appendix — Roblox Integration", H2))
    hr()

    S.append(Paragraph("4.1 Database Schema Changes", H3))
    S.append(Paragraph("Add as a new migration in <i>supabase/migrations/</i>:", BODY))
    S.append(code("""\
-- linked_accounts
CREATE TABLE linked_accounts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ninja_user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roblox_user_id   BIGINT NOT NULL UNIQUE,
  roblox_username  TEXT NOT NULL,
  access_token     TEXT NOT NULL,    -- AES-256 encrypted
  refresh_token    TEXT NOT NULL,    -- AES-256 encrypted
  token_expires_at TIMESTAMPTZ NOT NULL,
  linked_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(ninja_user_id)
);

-- item_catalog
CREATE TABLE item_catalog (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  subject         TEXT,
  rarity          TEXT NOT NULL CHECK (rarity IN
    ('common','uncommon','rare','epic','legendary')),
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
);\
"""))

    S.append(Paragraph("4.2 Achievement Processor Edge Function", H3))
    for item in [
        "Trigger: AFTER INSERT OR UPDATE OF level ON subject_levels",
        "Loads player's linked_account; skips if not linked",
        "Queries item_catalog for items whose unlock_criteria matches the new level",
        "Inserts into player_items (ON CONFLICT DO NOTHING for idempotency)",
        "Calls Roblox Open Cloud: POST /cloud/v2/users/{robloxUserId}/inventory-items",
        "Sets granted_to_roblox = true on success; retries up to 3× on 5xx errors",
        "Failed grants queued in a dead-letter table for manual review",
    ]:
        S.append(bullet(item))

    S.append(Paragraph("4.3 Roblox Luau Integration Script", H3))
    S.append(code("""\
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
end)\
"""))

    S.append(Paragraph("4.4 New TypeScript Types (packages/types)", H3))
    for item in [
        "<b>LinkedAccount</b> — ninjaUserId, robloxUserId, robloxUsername, linkedAt",
        "<b>ItemRarity</b> — 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'",
        "<b>ItemCatalog</b> — id, name, subject, rarity, robloxAssetId, unlockCriteria",
        "<b>PlayerItem</b> — userId, itemId, earnedAt, grantedToRoblox",
        "<b>UnlockCriteria</b> — { type: 'level' | 'streak' | 'sessions', subject?, threshold }",
    ]:
        S.append(bullet(item))

    S.append(Paragraph("4.5 Rate Limits & Mitigations", H3))
    S.append(data_table(
        ["API", "Limit", "Mitigation"],
        [
            ["Open Cloud Inventory",    "60 req/min",        "Queue grants via pg_notify; batch where possible"],
            ["OAuth token refresh",     "1 req/user/10 min", "Cache encrypted refresh tokens; refresh only on 401"],
            ["Rewards API (Luau)",      "1 req/player join", "Cache entitlements in DataStore with 1h TTL"],
            ["Open Cloud Assets upload","10 uploads/min",    "Stagger batch uploads; exponential backoff queue"],
        ],
        col_widths=[1.8*inch, 1.4*inch, 3.0*inch],
    ))

    # -- 5. Risks & Dependencies -----------------------------------------------
    S.append(Paragraph("5. Risks & Dependencies", H2))
    hr()
    S.append(data_table(
        ["Risk", "Impact", "Likelihood", "Mitigation"],
        [
            ["Roblox OAuth policy change",          "High",   "Low",    "Monitor Roblox Dev Forum; abstract auth layer"],
            ["Open Cloud API breaking change",       "High",   "Medium", "Pin API version; maintain integration test suite"],
            ["UGC item rejection by Roblox",         "Medium", "Medium", "Pre-review against Community Standards; 2-week buffer"],
            ["COPPA/GDPR compliance for minors",     "High",   "Low",    "All Roblox links require parent approval; no PII to Roblox"],
            ["Phase 1 scope creep delays Phase 2",   "Medium", "Medium", "Hard freeze Sep 12; no feature additions after Aug 29"],
        ],
        col_widths=[1.9*inch, 0.7*inch, 0.85*inch, 2.8*inch],
    ))

    sp(10)
    S.append(Paragraph("5.1 External Dependencies", H3))
    for item in [
        "<b>Roblox Open Cloud API</b> — Inventory and Assets endpoints; requires Roblox Developer account",
        "<b>Roblox OAuth 2.0</b> — openid + profile scopes; subject to Roblox approval for production",
        "<b>Supabase Edge Functions</b> — Deno runtime; deploy via <i>supabase functions deploy</i>",
        "<b>3D artist</b> — Blender-skilled designer needed for Phase 2 item batch",
        "<b>Resend</b> — transactional email for parent reports (Phase 1); confirm plan limits",
    ]:
        S.append(bullet(item))

    return S


# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import os
    out = os.path.join(os.path.dirname(__file__), "../docs/Ninjademy_ProjectPlan.pdf")
    out = os.path.normpath(out)

    doc = SimpleDocTemplate(
        out,
        pagesize=letter,
        leftMargin=0.85*inch,
        rightMargin=0.85*inch,
        topMargin=0.9*inch,
        bottomMargin=0.75*inch,
        title="Ninjademy Project Plan 2026",
        author="Ninjademy",
        subject="Internal Roadmap",
    )

    story = build_story()
    doc.build(story, onFirstPage=on_cover_page, onLaterPages=on_page)
    print(f"✓ PDF written to {out}")
