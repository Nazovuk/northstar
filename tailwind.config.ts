import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#15201c",
        muted: "#68736d",
        line: "#dde4df",
        paper: "#f5f7f4",
        panel: "#ffffff",
        brand: "#163f32",
        accent: "#cde25b"
      },
      boxShadow: {
        card: "0 1px 2px rgba(20, 40, 31, 0.04), 0 8px 24px rgba(20, 40, 31, 0.04)"
      },
      fontFamily: {
        sans: ["var(--font-inter)", "sans-serif"],
        display: ["var(--font-newsreader)", "serif"]
      }
    }
  },
  plugins: []
} satisfies Config;
