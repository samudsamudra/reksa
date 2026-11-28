import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "REKSA | Protect. Download. Share.",
  description: "Open source digital privacy tools inspired by Javanese heritage.",
  icons: { icon: "/gapura.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
