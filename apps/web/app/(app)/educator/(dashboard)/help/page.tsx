const FAQS = [
  {
    q: "What does \"pending Ninjademy approval\" mean?",
    a: "New schools are manually reviewed by our team before students can sign in. It doesn't block you — you can create classes and add students right away while it's pending.",
  },
  {
    q: "How do I create a class?",
    a: "Use \"Create first class\" (or \"+ New class\") on the dashboard. Building, floor, grade, and division are optional and only used to help you organize your classes.",
  },
  {
    q: "How do I add students — one at a time or in bulk?",
    a: "Both are supported from a class's page: add a single student with the quick form, or use \"Bulk add students\" to paste or upload a CSV list. Usernames and temporary passwords are generated automatically.",
  },
  {
    q: "Where do I find a student's username and password?",
    a: "On the class roster page, next to each student's name.",
  },
  {
    q: "How do I invite a co-teacher?",
    a: "From Staff in the nav above — this sends an email invite link. It's separate from student accounts, which don't use invite links.",
  },
] as const;

export default function EducatorHelpPage() {
  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="text-base font-semibold text-kid-text">Educator help & FAQ</h1>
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
