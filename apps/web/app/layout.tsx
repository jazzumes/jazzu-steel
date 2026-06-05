import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Jazzu Steel",
  description: "MES for secondary steel producers",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <h1>Jazzu Steel</h1>
          <nav>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/heats">Heats</Link>
            <Link href="/chemistry">Chemistry</Link>
            <Link href="/mtcs">MTCs</Link>
            <Link href="/energy">Energy</Link>
            <Link href="/bundles/lookup">Bundle Lookup</Link>
            <Link href="/admin/audit">Audit</Link>
          </nav>
          <span className="muted" style={{ marginLeft: "auto", fontSize: 12 }}>
            M5 — auth + RBAC + observability
          </span>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
