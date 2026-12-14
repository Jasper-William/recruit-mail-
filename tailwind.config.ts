import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: "media", // follow prefers-color-scheme
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { ink: "#1d1d1f", muted: "#6e6e73" },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "PingFang SC", "Microsoft YaHei", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        glass: "0 24px 60px rgba(60,64,90,.10), inset 0 1px 0 rgba(255,255,255,.95), inset 0 -1px 0 rgba(255,255,255,.45)",
        soft: "0 10px 30px rgba(60,64,90,.08), inset 0 1px 0 rgba(255,255,255,.9)",
      },
    },
  },
  plugins: [],
};
export default config;
