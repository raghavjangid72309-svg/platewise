import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["700", "800", "900"] });

export const metadata: Metadata = {
  title: "PlateWise: cook what students actually eat",
  description: "AI plate-waste tracking for college messes. Photograph returned plates, see what gets wasted, cook less of it.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <header className="sticky top-0 z-20 bg-terra/92 backdrop-blur-md border-b border-white/12">
          <nav className="mx-auto max-w-5xl flex items-center gap-3 px-5 h-16">
            <Link href="/" className="font-display font-black uppercase text-[19px] leading-[0.85]" aria-label="PlateWise home">
              Plate
              <br />
              Wise
            </Link>
            <Link href="/" className="ml-auto text-sm font-semibold text-peach hover:text-white px-3 py-2">
              Report
            </Link>
            <Link href="/scan" className="pill text-sm !py-2.5 !px-4">
              <CameraIcon /> Scan a plate
            </Link>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="text-xs text-soft/70 text-center py-8">
          PlateWise · built for Arbiter Hacks V1, Rethinking Waste track
        </footer>
      </body>
    </html>
  );
}

function CameraIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}
