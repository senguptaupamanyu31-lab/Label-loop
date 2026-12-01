// LabelLoop design tokens. Status colours are paired: `*-fg` is the text shade that meets WCAG AA (4.5:1) on its `*-bg` tint.
module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#14243A", deep: "#101C2E", 700: "#1C3150", 600: "#24406A" },
        brand: { DEFAULT: "#315D8A", 50: "#EEF3F8", 100: "#DCE6F0", 200: "#BCCFE2", 600: "#315D8A", 700: "#264A6F", 800: "#1D3A58" },
        canvas: "#F5F7FA",
        panel: "#FFFFFF",
        ink: { DEFAULT: "#172435", muted: "#5F6E82", faint: "#687689" },
        line: { DEFAULT: "#E2E8F0", strong: "#CBD5E1" },
        ok: { DEFAULT: "#16835D", fg: "#126B4C", bg: "#E8F5EF", line: "#B7DECB" },
        warn: { DEFAULT: "#B7791F", fg: "#8A5A12", bg: "#FDF6E7", line: "#EED6A6" },
        bad: { DEFAULT: "#C43D42", fg: "#A8333A", bg: "#FBECEC", line: "#EFC3C5" },
        info: { DEFAULT: "#3676B8", fg: "#2C5F96", bg: "#EAF2FA", line: "#C2D8EE" },
        neutral: { DEFAULT: "#718096", fg: "#4A5567", bg: "#EEF1F5", line: "#D5DBE3" },
        sim: { DEFAULT: "#C2410C", bg: "#FFF4EC", line: "#F6C9A8" },
        ai: { DEFAULT: "#6B4FA8", fg: "#5A3F94", bg: "#F3F0FA", line: "#D9CFEF" },
        accent: "#FFC20E",
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      fontSize: { "2xs": ["11px", "15px"], xs: ["12px", "16px"], sm: ["13px", "19px"], base: ["14px", "21px"] },
      borderRadius: { DEFAULT: "6px", md: "6px", lg: "8px" },
      boxShadow: { panel: "0 1px 2px rgba(16,28,46,0.05)", pop: "0 10px 30px -8px rgba(16,28,46,0.25)" },
      screens: { xs: "420px", "3xl": "1700px" },
    },
  },
  plugins: [],
};
