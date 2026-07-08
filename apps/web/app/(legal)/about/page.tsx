export default function AboutPage() {
  return (
    <article className="flex flex-col gap-6 py-10">
      <div>
        <h1 className="text-lg font-semibold">About Us</h1>
        <p className="text-sm text-fg-faint mt-1">Based in Beautiful British Columbia, Canada</p>
      </div>

      <Section title="What Ninjademy Is">
        Ninjademy is a gamified learning platform for kids that adapts question
        difficulty to a child&apos;s demonstrated mastery across five subjects: math,
        reading, science, writing, and coding. Kids progress through belt levels
        as they show mastery, rather than moving through content on a fixed
        schedule.
      </Section>

      <Section title="Built for Parents Too">
        Parent accounts get visibility into progress and accuracy by subject,
        session history, and controls over a child&apos;s account — including
        privacy settings, leaderboard participation, and account management —
        from a dedicated parent dashboard.
      </Section>

      <Section title="Contact">
        Questions, feedback, or support requests can be sent to{" "}
        <a href="mailto:support@ninjademy.ca" className="underline">
          support@ninjademy.ca
        </a>
        , or reach us on X at{" "}
        <a
          href="https://x.com/Ninjademyca"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          @Ninjademyca
        </a>
        .
      </Section>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-sm font-medium mb-2">{title}</h2>
      <p className="text-sm text-fg-muted">{children}</p>
    </section>
  );
}
