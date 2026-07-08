import Link from "next/link";
import { StarField } from "@/components/landing/StarField";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen text-fg" style={{ background: "var(--color-kid-bg)", position: "relative" }}>
      <StarField />
      <header className="p-6" style={{ position: "relative", zIndex: 1 }}>
        <Link href="/" className="text-sm text-fg-muted hover:text-fg">
          ← Ninjademy
        </Link>
      </header>
      <main className="max-w-2xl mx-auto px-6 pb-16" style={{ position: "relative", zIndex: 1 }}>{children}</main>
    </div>
  );
}
