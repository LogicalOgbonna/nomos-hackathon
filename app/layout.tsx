import type { Metadata } from "next";
import "./globals.css";
import { display, body, mono } from "@/lib/fonts";

export const metadata: Metadata = {
  title: "Nomos Voice Agent",
  description: "Autonomous German energy-market case clearing",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
