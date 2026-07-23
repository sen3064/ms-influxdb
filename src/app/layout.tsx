import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "InfluxDB Monitoring Dashboard",
  description: "Time-series monitoring dashboard backed by InfluxDB",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link className="brand" href="/">
            MS Monitoring
          </Link>
          <nav aria-label="Primary navigation">
            <Link href="/">Project Status</Link>
<Link href="/monitoring">Monitoring</Link>
<Link href="/explorer">Explorer</Link>
<Link href="/historical">Historical</Link>
<Link href="/report">Report</Link>
 <Link href="/operations">Operations</Link>
<Link href="/ingestion">Manual Ingestion</Link>
          </nav>
        </header>
        <main className="page-shell">{children}</main>
      </body>
    </html>
  );
}