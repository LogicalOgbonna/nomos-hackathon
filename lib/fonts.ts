import { Space_Grotesk, Inter } from "next/font/google";
import { GeistMono } from "geist/font/mono";

export const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const body = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const mono = GeistMono;
// GeistMono exposes .variable = "--font-geist-mono"
