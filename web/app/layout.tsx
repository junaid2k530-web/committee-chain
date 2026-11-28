import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans, Noto_Nastaliq_Urdu } from "next/font/google";
import Link from "next/link";
import { Providers } from "./providers";
import { WalletButton } from "@/components/WalletButton";
import { VoiceButton } from "@/components/VoiceButton";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"] });
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });
const urdu = Noto_Nastaliq_Urdu({ variable: "--font-urdu", subsets: ["arabic"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Committee Chain",
  description: "Rotating savings committees (BC) on Avalanche. Nobody can run off with the pot.",
};

export const viewport: Viewport = { themeColor: "#10302b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${urdu.variable} antialiased`}>
      <body className="min-h-dvh">
        <Providers>
          <header className="border-b border-line bg-surface">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
              <Link href="/" className="flex items-baseline gap-2">
                <span className="font-display text-xl font-bold tracking-tight text-ink">Committee Chain</span>
                <span lang="ur" dir="rtl" className="hidden font-urdu text-base text-leaf sm:inline">
                  کمیٹی
                </span>
              </Link>
              <div className="flex items-center gap-2">
                <VoiceButton />
                <WalletButton />
              </div>
            </div>
          </header>
          <main className="mx-auto max-w-5xl px-4 pb-32 pt-6 sm:pt-10">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
