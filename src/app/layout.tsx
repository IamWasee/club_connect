import type { Metadata, Viewport } from "next";
import Script from "next/script";

import { Grain } from "@/components/Poster";
import { Shell } from "@/components/Shell";

import "./globals.css";
import { Archivo, Geist, Geist_Mono } from "next/font/google";
import { cn } from "@/lib/utils";

// Exposed as `--font-geist`, which `--font-sans` in globals.css lists first
// with a system stack behind it. Naming it `--font-sans` directly would make
// that token refer to itself.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

// Counts, timestamps and percentages are always mono and tabular, so a row
// never reflows as a number changes.
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

// Archivo carries the poster's headline setting: wide, near-black, tight.
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  weight: ["500", "700", "800", "900"],
});

const THEME_SCRIPT = `try{var t=localStorage.getItem("cc-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export const metadata: Metadata = {
  title: "ClubConnect",
  description: "School announcements, clubs, and events - one feed.",
};

export const viewport: Viewport = {
  // Lets the bottom bar paint under the home indicator and read
  // env(safe-area-inset-*) on notched iPhones.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4f1" },
    { media: "(prefers-color-scheme: dark)", color: "#141210" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={cn("font-sans", geist.variable, geistMono.variable, archivo.variable)}
      // The theme script below sets data-theme before React hydrates.
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">
        {/* Applies a saved Light/Dark choice before first paint, so there is
            no flash of the other theme. Inline and tiny on purpose. */}
        <Script id="theme" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
        <Grain />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
