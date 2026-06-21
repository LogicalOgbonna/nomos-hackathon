import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  safelist: [
    "text-green", "text-amber", "text-escalate", "text-ink-faint",
    "border-green/40", "border-amber/40", "border-escalate/40", "border-ink-faint/40",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#F4F5F6",
        "ink-dim": "#9CA1A8",
        "ink-faint": "#5E636B",
        paper: "#000000",
        panel: "#0B0C0E",
        raised: "#111317",
        voltage: "#C6F24A",
        amber: "#F2B23D",
        escalate: "#F26A4F",
        blue: "#6FA6D6",
        green: "#5FB98A",
        hairline: "#1A1C21",
        line2: "#272A31",
      },
      borderColor: { DEFAULT: "#1A1C21" },
      borderRadius: { card: "10px", control: "8px" },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: { sheet: "0 1px 3px rgba(10,10,10,0.10), 0 8px 24px rgba(10,10,10,0.08)" },
      keyframes: {
        pulse2: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.35" } },
      },
      animation: { pulse2: "pulse2 1.4s ease-in-out infinite" },
    },
  },
  plugins: [],
} satisfies Config;
