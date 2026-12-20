import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getViewer } from "@/lib/viewer";
import { signOut } from "./login/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tutorlane",
  description: "Scheduling notes, progress reports and parent access for tutoring centers. A reference build.",
  robots: { index: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="brand">Tutorlane</Link>
          {viewer?.kind === "staff" && (
            <nav aria-label="Main">
              <Link href="/students">Students</Link>
              {viewer.role === "center_admin" && <Link href="/admin/import">Import</Link>}
              {viewer.role === "center_admin" && <Link href="/admin/audit">Audit log</Link>}
            </nav>
          )}
          {viewer && (
            <form action={signOut} className="who">
              <span>{viewer.kind === "staff" ? `${viewer.fullName}, ${viewer.center.name}` : viewer.email}</span>
              <button type="submit" className="link">Sign out</button>
            </form>
          )}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
