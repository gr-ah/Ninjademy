import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kids Online Learning",
  description: "Adaptive learning game for kids",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
