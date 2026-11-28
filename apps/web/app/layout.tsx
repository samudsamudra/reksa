import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reksa | Jaga berkasmu",
  description: "Fondasi perangkat terbuka untuk melindungi, mengunduh, dan berbagi berkas.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
