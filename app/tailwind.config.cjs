module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#0A2B5E", 900: "#071E42", 800: "#0A2B5E", 700: "#123A78", 600: "#1B4A92" },
        brand: { DEFAULT: "#1662C4", 50: "#EAF1FB", 100: "#D5E4F7", 600: "#1662C4", 700: "#0F4FA3" },
        accent: "#FFC20E",
      },
      fontFamily: { sans: ["Inter", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"], mono: ["JetBrains Mono", "SFMono-Regular", "Consolas", "monospace"] },
    },
  },
  plugins: [],
};
