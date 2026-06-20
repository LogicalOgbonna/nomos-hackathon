import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0a0a0a",
        paper: "#fafaf8",
        voltage: "#2bee4b",
        escalate: "#e42b0c",
        hairline: "rgba(10,10,10,0.12)",
      },
      borderColor: { DEFAULT: "rgba(10,10,10,0.12)" },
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
