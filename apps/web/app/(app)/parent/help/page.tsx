const FAQS = [
  {
    q: "How does my child log in?",
    a: "With the username and password you set when you created their account — no email is required unless you added a recovery email for password resets.",
  },
  {
    q: "Can I change my child's starting level later?",
    a: "Starting belts (Pro) are only set when you create the child account. Afterward, you can reset a subject back to zero from Controls on the dashboard, or contact support if you need a different starting level.",
  },
  {
    q: "What do the account status, leaderboard, and hints controls do?",
    a: "Account status pauses or resumes play. The leaderboard toggle hides your child from the public leaderboard and Hall of Fame. The hints toggle controls whether they can request a hint during questions. All three are on the dashboard under Controls.",
  },
  {
    q: "How do I add another child?",
    a: "Use \"+ Add child\" on the dashboard, or go to Add child in the nav above.",
  },
  {
    q: "I forgot my child's password — how do I reset it?",
    a: "Open your child from the dashboard (the \"Edit\" link), then use the \"New password\" section to set a new one.",
  },
] as const;

export default function ParentHelpPage() {
  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="text-base font-semibold text-kid-text">Parent help & FAQ</h1>
      <div className="flex flex-col gap-4">
        {FAQS.map((faq) => (
          <section key={faq.q} style={card}>
            <h2 className="text-sm font-semibold text-kid-text mb-1">{faq.q}</h2>
            <p className="text-sm text-kid-text-secondary">{faq.a}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
