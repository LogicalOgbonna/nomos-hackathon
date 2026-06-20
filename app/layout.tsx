import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nomos Voice Agent",
  description: "Autonomous German energy-market case clearing",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
