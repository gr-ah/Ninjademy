import type { Metadata } from "next";
import { StarField } from "@/components/landing/StarField";
import { NavBar } from "@/components/landing/NavBar";
import { PaddleInit } from "@/components/landing/PaddleInit";
import { AuthPanel } from "@/components/auth/auth-panel";
import { AuthErrorBanner } from "@/components/auth/auth-error-banner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ninjademy — Learn like a ninja. Level up for real.",
  description:
    "Gamified learning for kids. 5 subjects, 10 belt levels, adaptive questions that grow with your child.",
};

function MochiSvg({ size = 72 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Mochi the Ninjademy mascot"
    >
      <path d="M34 30 L18 38 L28 8 Z" fill="#E8924A" />
      <path d="M66 30 L82 38 L72 8 Z" fill="#E8924A" />
      <ellipse cx="50" cy="54" rx="38" ry="35" fill="#E8924A" />
      <ellipse cx="50" cy="68" rx="22" ry="16" fill="#F7EFE1" />
      <ellipse cx="40" cy="56" rx="4" ry="5" fill="#33333A" />
      <ellipse cx="60" cy="56" rx="4" ry="5" fill="#33333A" />
      <ellipse cx="50" cy="66" rx="4.5" ry="3" fill="#33333A" />
      <path d="M15 46 Q50 34 85 46 L85 54 Q50 42 15 54 Z" fill="#facc15" />
    </svg>
  );
}

const SUBJECTS = [
  { label: "Math",    emoji: "🔢", bg: "#4ade80", text: "#14532d" },
  { label: "Reading", emoji: "📖", bg: "#38bdf8", text: "#0c4a6e" },
  { label: "Science", emoji: "🔬", bg: "#a78bfa", text: "#4c1d95" },
  { label: "Writing", emoji: "✏️",  bg: "#fb7185", text: "#881337" },
  { label: "Coding",  emoji: "💻", bg: "#fbbf24", text: "#78350f" },
] as const;

const STEPS = [
  { n: "1", emoji: "🎯", title: "Pick your dojo",  body: "Choose a subject and jump into questions calibrated to your child's level.", tag: "Auto-calibrated" },
  { n: "2", emoji: "⚡", title: "Earn XP",          body: "Every correct answer earns XP. Hit enough and you level up — real skills, real progress.", tag: "Instant rewards" },
  { n: "3", emoji: "🥋", title: "Belt up",           body: "Progress through White, Yellow, Orange, Green and beyond. Ten belts per subject.", tag: "Real milestones" },
] as const;

const BELT_SWATCHES = [
  { name: "White",  bg: "#e5e7eb" },
  { name: "Yellow", bg: "#facc15" },
  { name: "Orange", bg: "#fb923c" },
  { name: "Green",  bg: "#22c55e" },
  { name: "Purple", bg: "#a78bfa" },
  { name: "Blue",   bg: "#3b82f6" },
  { name: "Brown",  bg: "#92400e" },
  { name: "Red",              bg: "#dc2626" },
  { name: "Black Stripe", bg: "repeating-linear-gradient(45deg, #1a1a1a 0px, #1a1a1a 6px, #ffffff 6px, #ffffff 10px)" },
  { name: "Black Belt",   bg: "#000000" },
] as const;

export default function LandingPage() {
  return (
    <div
      style={{
        fontFamily: "'Nunito', system-ui, sans-serif",
        background: "var(--color-kid-bg)",
        color: "var(--color-kid-text)",
        minHeight: "100vh",
        overflowX: "clip",
        position: "relative",
      }}
    >
      <StarField />
      <PaddleInit />

      {/* ── NAV ── */}
      <NavBar />

      {/* ── HERO ── */}
      <section
        id="hero-section"
        style={{
          position: "relative",
          zIndex: 1,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: "60px 24px 80px",
        }}
      >
        {/* Live badge */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            background: "rgba(34,197,94,0.08)",
            border: "1px solid rgba(34,197,94,0.25)",
            borderRadius: 999,
            padding: "6px 16px",
            fontSize: 12,
            fontWeight: 700,
            color: "#4ade80",
            marginBottom: 28,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: "#4ade80",
              display: "inline-block",
              animation: "landingPulse 1.5s ease-in-out infinite",
            }}
          />
          Kids training right now
        </div>

        {/* Mascot */}
        <div style={{ marginBottom: 24, filter: "drop-shadow(0 0 24px rgba(232,146,74,0.5))", animation: "landingFloat 4s ease-in-out infinite" }}>
          <MochiSvg size={90} />
        </div>

        {/* Headline */}
        <h1
          style={{
            fontSize: "clamp(40px, 6vw, 72px)",
            fontWeight: 900,
            lineHeight: 1.05,
            marginBottom: 20,
            letterSpacing: "-0.02em",
          }}
        >
          <span style={{ display: "block", color: "var(--color-kid-text)" }}>Learn like a ninja.</span>
          <span
            style={{
              display: "block",
              background: "linear-gradient(135deg, #4ade80, #38bdf8, #a78bfa)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Level up for real.
          </span>
        </h1>

        <p style={{ fontSize: 18, color: "var(--color-kid-text-secondary)", maxWidth: 520, lineHeight: 1.6, marginBottom: 40 }}>
          5 subjects. 10 belt levels. Endless questions that adapt to your child&apos;s pace. This isn&apos;t homework — it&apos;s a dojo.
        </p>

        {/* CTA buttons — scroll to inline sign-in form */}
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginBottom: 56 }}>
          <a
            href="#sign-in"
            style={{
              textDecoration: "none",
              background: "#22c55e",
              color: "#fff",
              fontWeight: 900,
              fontSize: 17,
              padding: "18px 36px",
              borderRadius: 999,
              boxShadow: "0 4px 32px rgba(34,197,94,0.45)",
              letterSpacing: "-0.01em",
            }}
          >
            Start training free →
          </a>
          <a
            href="#subjects"
            style={{
              textDecoration: "none",
              background: "transparent",
              color: "var(--color-kid-text)",
              fontWeight: 700,
              fontSize: 16,
              padding: "18px 28px",
              border: "1px solid var(--kid-border-strong)",
              borderRadius: 999,
            }}
          >
            See subjects
          </a>
        </div>

        {/* Floating subject tiles */}
        <div style={{ position: "relative", width: "100%", maxWidth: 800, height: 180 }}>
          {SUBJECTS.map((s, i) => {
            const positions = [
              { left: "0%",   top: 40 },
              { left: "18%",  top: 90 },
              { left: "37%",  top: 20 },
              { left: "56%",  top: 100 },
              { left: "74%",  top: 35 },
            ] as const;
            const delays = ["0s", "0.5s", "1s", "0.3s", "0.8s"];
            const pos = positions[i]!;
            return (
              <div
                key={s.label}
                style={{
                  position: "absolute",
                  left: pos.left,
                  top: pos.top,
                  background: s.bg,
                  color: s.text,
                  borderRadius: 14,
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontWeight: 800,
                  fontSize: 15,
                  whiteSpace: "nowrap",
                  boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
                  animation: `landingTileFloat 3.8s ease-in-out ${delays[i]} infinite`,
                }}
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.85)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 17,
                  }}
                >
                  {s.emoji}
                </span>
                {s.label}
              </div>
            );
          })}
          <div
            style={{
              position: "absolute",
              right: "4%",
              top: 140,
              fontSize: 13,
              fontWeight: 900,
              color: "#fbbf24",
              background: "rgba(251,191,36,0.12)",
              border: "1px solid rgba(251,191,36,0.3)",
              borderRadius: 999,
              padding: "4px 12px",
              animation: "landingTileFloat 3.5s ease-in-out 0.8s infinite",
            }}
          >
            +25 XP ✨
          </div>
        </div>
      </section>

      {/* ── STATS ── */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          background: "var(--color-kid-surface)",
          borderTop: "1px solid var(--kid-border)",
          borderBottom: "1px solid var(--kid-border)",
        }}
      >
        <div
          style={{
            maxWidth: 960,
            margin: "0 auto",
            padding: "40px",
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
          }}
        >
          {[
            { num: "5",  label: "Core subjects covered" },
            { num: "10", label: "Belt levels to earn" },
            { num: "∞",  label: "Adaptive questions" },
          ].map((stat, i) => (
            <div
              key={stat.label}
              style={{
                textAlign: "center",
                padding: "0 32px",
                borderRight: i < 2 ? "1px solid var(--kid-border)" : "none",
              }}
            >
              <div style={{ fontSize: 48, fontWeight: 900, lineHeight: 1, color: "#4ade80", marginBottom: 4 }}>
                {stat.num}
              </div>
              <div style={{ fontSize: 13, color: "var(--color-kid-text-secondary)", fontWeight: 700 }}>{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── HOW IT WORKS ── */}
      <section
        id="how-it-works"
        style={{ position: "relative", zIndex: 1, maxWidth: 1000, margin: "0 auto", padding: "96px 40px" }}
      >
        <p
          style={{
            textAlign: "center",
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: "#4ade80",
            marginBottom: 12,
          }}
        >
          How it works
        </p>
        <h2
          style={{
            textAlign: "center",
            fontSize: "clamp(28px, 4vw, 42px)",
            fontWeight: 900,
            marginBottom: 64,
            lineHeight: 1.15,
          }}
        >
          Three steps to becoming a ninja
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24 }}>
          {STEPS.map((step) => (
            <div
              key={step.n}
              style={{
                background: "var(--color-kid-surface)",
                border: "1px solid var(--kid-border)",
                borderRadius: 18,
                padding: "32px 28px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontSize: 64,
                  fontWeight: 900,
                  lineHeight: 1,
                  color: "var(--kid-border-strong)",
                  position: "absolute",
                  top: 12,
                  right: 16,
                }}
              >
                {step.n}
              </div>
              <div style={{ fontSize: 32, marginBottom: 16 }}>{step.emoji}</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>{step.title}</h3>
              <p style={{ fontSize: 14, color: "var(--color-kid-text-secondary)", lineHeight: 1.55 }}>{step.body}</p>
              <span
                style={{
                  display: "inline-block",
                  background: "rgba(34,197,94,0.1)",
                  color: "#4ade80",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "3px 10px",
                  borderRadius: 999,
                  marginTop: 14,
                }}
              >
                {step.tag}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ── SUBJECTS ── */}
      <section
        id="subjects"
        style={{
          position: "relative",
          zIndex: 1,
          background: "var(--color-kid-surface)",
          borderTop: "1px solid var(--kid-border)",
        }}
      >
        <div style={{ maxWidth: 1000, margin: "0 auto", padding: "80px 40px" }}>
          <p
            style={{
              textAlign: "center",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#4ade80",
              marginBottom: 12,
            }}
          >
            5 dojos
          </p>
          <h2
            style={{
              textAlign: "center",
              fontSize: "clamp(28px, 4vw, 42px)",
              fontWeight: 900,
              marginBottom: 40,
              lineHeight: 1.15,
            }}
          >
            One platform, every subject
          </h2>

          {/* Row 1 */}
          <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
            {/* Math — wider */}
            <div
              style={{
                flex: 1.3,
                background: "#4ade80",
                color: "#14532d",
                borderRadius: 18,
                padding: "20px",
                display: "flex",
                alignItems: "flex-start",
                gap: 14,
              }}
            >
              <div style={{ width: 46, height: 46, borderRadius: "50%", background: "rgba(255,255,255,0.88)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>🔢</div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 900, marginBottom: 4 }}>Math</div>
                <div style={{ fontSize: 12, lineHeight: 1.45, opacity: 0.8 }}>Number sense, arithmetic, fractions, and early algebra — always at the right level.</div>
              </div>
            </div>
            {/* Reading */}
            <div
              style={{
                flex: 1,
                background: "#38bdf8",
                color: "#0c4a6e",
                borderRadius: 18,
                padding: "20px",
                display: "flex",
                alignItems: "flex-start",
                gap: 14,
              }}
            >
              <div style={{ width: 46, height: 46, borderRadius: "50%", background: "rgba(255,255,255,0.88)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>📖</div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 900, marginBottom: 4 }}>Reading</div>
                <div style={{ fontSize: 12, lineHeight: 1.45, opacity: 0.8 }}>Comprehension, vocabulary, and fluency built question by question.</div>
              </div>
            </div>
          </div>

          {/* Row 2 */}
          <div style={{ display: "flex", gap: 12 }}>
            {/* Science */}
            <div
              style={{
                flex: 1,
                background: "#a78bfa",
                color: "#4c1d95",
                borderRadius: 18,
                padding: "20px",
                display: "flex",
                alignItems: "flex-start",
                gap: 14,
              }}
            >
              <div style={{ width: 46, height: 46, borderRadius: "50%", background: "rgba(255,255,255,0.88)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>🔬</div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 900, marginBottom: 4 }}>Science</div>
                <div style={{ fontSize: 12, lineHeight: 1.45, opacity: 0.8 }}>Curiosity-driven exploration of the world around us.</div>
              </div>
            </div>
            {/* Writing */}
            <div
              style={{
                flex: 1,
                background: "#fb7185",
                color: "#881337",
                borderRadius: 18,
                padding: "20px",
                display: "flex",
                alignItems: "flex-start",
                gap: 14,
              }}
            >
              <div style={{ width: 46, height: 46, borderRadius: "50%", background: "rgba(255,255,255,0.88)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>✏️</div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 900, marginBottom: 4 }}>Writing</div>
                <div style={{ fontSize: 12, lineHeight: 1.45, opacity: 0.8 }}>Grammar, sentence structure, and expression trained to mastery.</div>
              </div>
            </div>
            {/* Coding */}
            <div
              style={{
                flex: 1,
                background: "#fbbf24",
                color: "#78350f",
                borderRadius: 18,
                padding: "20px",
                display: "flex",
                alignItems: "flex-start",
                gap: 14,
              }}
            >
              <div style={{ width: 46, height: 46, borderRadius: "50%", background: "rgba(255,255,255,0.88)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>💻</div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 900, marginBottom: 4 }}>Coding</div>
                <div style={{ fontSize: 12, lineHeight: 1.45, opacity: 0.8 }}>Logic and problem-solving that builds future-ready thinkers.</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── BELT STRIP ── */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          borderTop: "1px solid var(--kid-border)",
          borderBottom: "1px solid var(--kid-border)",
          padding: "32px 40px",
        }}
      >
        <p
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "var(--color-kid-text-tertiary)",
            textAlign: "center",
            marginBottom: 20,
          }}
        >
          Progress through 10 belts — just like a real dojo
        </p>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {BELT_SWATCHES.map((belt, i) => (
            <div key={belt.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <div
                  style={{
                    width: 40,
                    height: 22,
                    borderRadius: 3,
                    background: belt.bg,
                    position: "relative",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "50%",
                      transform: "translate(-50%,-50%)",
                      width: 10,
                      height: 6,
                      background: "rgba(0,0,0,0.25)",
                      borderRadius: "50%",
                    }}
                  />
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--color-kid-text-tertiary)" }}>{belt.name}</span>
              </div>
              {i < BELT_SWATCHES.length - 1 && (
                <span style={{ fontSize: 14, color: "var(--color-kid-text-tertiary)", marginBottom: 14 }}>›</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── FOR PARENTS ── */}
      <section
        id="for-parents"
        style={{
          position: "relative",
          zIndex: 1,
          borderTop: "1px solid var(--kid-border)",
        }}
      >
        <div style={{ maxWidth: 700, margin: "0 auto", padding: "96px 40px 48px" }}>
          <h2
            style={{
              fontSize: "clamp(32px, 5vw, 56px)",
              fontWeight: 900,
              lineHeight: 1.1,
              marginBottom: 24,
            }}
          >
            <span style={{ display: "block", color: "var(--color-kid-text)" }}>Questions that</span>
            <span style={{ display: "block", color: "#4ade80" }}>grow with them.</span>
          </h2>
          <p style={{ fontSize: 18, color: "var(--color-kid-text-secondary)", lineHeight: 1.65, marginBottom: 48, maxWidth: 520 }}>
            Every session adapts in real time — harder when they&apos;re flying, easier when they need it. Progress is always visible, always meaningful.
          </p>

          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 28 }}>
            {[
              { title: "Adaptive difficulty",    body: "Questions calibrate automatically to the child's current level." },
              { title: "XP and belt milestones", body: "10 belt levels per subject. Kids know exactly where they stand." },
              { title: "Parent visibility",      body: "Accuracy charts, session history, and per-subject level tracking." },
              { title: "Web and mobile",         body: "Seamless across devices — pick up exactly where you left off." },
            ].map((item) => (
              <li key={item.title} style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    background: "#14532d",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    marginTop: 2,
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3 8.5l3.5 3.5 6.5-7.5" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: "var(--color-kid-text)", marginBottom: 4 }}>{item.title}</div>
                  <div style={{ fontSize: 15, color: "var(--color-kid-text-secondary)", lineHeight: 1.5 }}>{item.body}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── CTA — inline auth form ── */}
      <section
        id="sign-in"
        style={{
          position: "relative",
          zIndex: 1,
          padding: "64px 40px 96px",
          textAlign: "center",
          overflow: "hidden",
          // Anchor links (#sign-in in NavBar) jump straight to this section's
          // top — without this, the sticky nav covers the heading right below
          // it. --nav-height is published by NavBar (ResizeObserver) since
          // the nav's real height varies — it wraps to multiple rows on a
          // narrow viewport instead of staying a single ~72px line. The
          // fallback (80px) only matters for the instant before that effect
          // runs. Top padding is trimmed (vs. the 96px used elsewhere) so the
          // whole section — heading through the "No account…" line — fits
          // inside a typical viewport once anchored, instead of the bottom
          // running past the fold.
          scrollMarginTop: "var(--nav-height, 80px)",
        }}
      >
        {/* glow behind CTA */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            width: 600,
            height: 300,
            borderRadius: "50%",
            background: "radial-gradient(ellipse, rgba(34,197,94,0.12) 0%, transparent 70%)",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ marginBottom: 20, filter: "drop-shadow(0 0 16px rgba(232,146,74,0.4))" }}>
          <MochiSvg size={56} />
        </div>

        <h2
          style={{
            fontSize: "clamp(30px, 4vw, 48px)",
            fontWeight: 900,
            marginBottom: 16,
            lineHeight: 1.1,
          }}
        >
          Your child&apos;s first belt is waiting.
        </h2>
        <p style={{ fontSize: 17, color: "var(--color-kid-text-secondary)", marginBottom: 40, lineHeight: 1.6 }}>
          Sign up free. Works on web and mobile. No credit card required.
        </p>

        {/* Inline auth form */}
        <div
          style={{
            maxWidth: 380,
            margin: "0 auto",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <AuthErrorBanner />

          <AuthPanel />
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer
        style={{
          position: "relative",
          zIndex: 1,
          borderTop: "1px solid var(--kid-border)",
          padding: "24px 40px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 13,
          color: "var(--color-kid-text-tertiary)",
        }}
      >
        <span>© {new Date().getFullYear()} Ninjademy</span>
        <nav aria-label="Legal" style={{ display: "flex", gap: 20 }}>
          <a href="/terms" style={{ color: "var(--color-kid-text-tertiary)" }}>
            Terms
          </a>
          <a href="/privacy" style={{ color: "var(--color-kid-text-tertiary)" }}>
            Privacy
          </a>
          <a href="/refund-policy" style={{ color: "var(--color-kid-text-tertiary)" }}>
            Refund Policy
          </a>
          <a href="/about" style={{ color: "var(--color-kid-text-tertiary)" }}>
            About
          </a>
        </nav>
        <span>Built for curious kids everywhere 🥋</span>
      </footer>
    </div>
  );
}
