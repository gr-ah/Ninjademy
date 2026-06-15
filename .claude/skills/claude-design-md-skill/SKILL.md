---
name: claude-design-md-skill
description: Use this skill whenever a user wants to create, write, or improve a DESIGN.md file —  Trigger for any mention of DESIGN.md, "design system for AI", "design file for Claude/Cursor", or requests like "write a design system file", "help me set up my design tokens for AI", or "create a DESIGN.md for my product". Also trigger when a user shares a weak or token-only DESIGN.md and wants it improved. The output is always a complete, well-structured DESIGN.md file that AI tools can reason with — not just read.
---

## Step 1: Ask focused questions to gather product context

Before generating anything, ask the user 3-4 focused questions. The answers shape every decision in the file. Don't skip this — a DESIGN.md written without product context produces generic output.

Ask:

1. **What is the product?** One or two sentences: what it does, who uses it, in what context (mobile, desktop, time-pressure, etc.).
2. **Do you have existing tokens?** Colors, type scales, spacing — or are we starting from scratch?
3. **What should the UI always do?** The single most important job the interface has (e.g., "communicate status at a glance", "never overwhelm a non-technical user").
4. **What does this system never do?** Any hard rules — no gradients, status colors reserved, one CTA per screen. If they don't know yet, you'll help them get there.

If the user has shared an existing DESIGN.md to improve, read it first and ask only what's missing.

---

## Step 2: Structure of a good DESIGN.md

Using @docs/spec.md as a specification.
Build the file in this order. Each section earns its place.

### 1. Product brief (always first)

Two to three sentences before any token. What the product does, who uses it, and what the UI must accomplish for them. This brief shapes every downstream decision the model makes — don't let it infer this from the tokens.

### 2-8. Remaining sections

After the product brief, build the remaining sections in the order defined by @docs/spec.md: Colors, Typography, Layout, Elevation & Depth, Shapes, Components, and Do's and Don'ts. Embed the machine-readable design tokens in YAML frontmatter per the spec's schema, and keep each section's prose as the rationale for how to apply those tokens.


Resources:
https://github.com/google-labs-code/design.md
