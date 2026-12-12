import type { Metadata } from "next";
import { Fraunces, Geist } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PlateWise: cook what students actually eat",
  description: "AI plate-waste tracking for college messes. Photograph returned plates, see what gets wasted, cook less of it.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <header className="border-b border-line bg-paper/80 backdrop-blur sticky top-0 z-10">
          <nav className="mx-auto max-w-6xl flex items-center gap-6 px-5 h-14">
            <Link href="/" className="font-display text-xl font-semibold tracking-tight">
              Plate<span className="text-turmeric">Wise</span>
            </Link>
            <div className="ml-auto flex gap-1 text-sm">
              <Link href="/" className="px-3 py-1.5 rounded-full hover:bg-cream">Kitchen report</Link>
              <Link href="/scan" className="px-3 py-1.5 rounded-full bg-ink text-paper hover:bg-ink/90">Scan plates</Link>
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="text-xs text-muted text-center py-6">
          PlateWise · built for Arbiter Hacks V1, Rethinking Waste track
        </footer>
      </body>
    </html>
  );
}
