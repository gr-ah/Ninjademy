import Link from "next/link";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen text-fg" style={{ background: "var(--bg)" }}>
      <header className="p-6">
        <Link href="/" className="text-sm text-fg-muted hover:text-fg">
          ← Ninjademy
        </Link>
      </header>
      <main className="max-w-2xl mx-auto px-6 pb-16">{children}</main>
    </div>
  );
}
