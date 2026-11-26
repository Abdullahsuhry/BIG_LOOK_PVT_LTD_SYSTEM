import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f0f4f8",
          100: "#d9e2ec",
          200: "#bcccdc",
          300: "#9fb3c8",
          400: "#829ab1",
          500: "#627d98",
          600: "#486581",
          700: "#334e68",
          800: "#102a43",
          900: "#0b1a30", // Primary Navy
          950: "#060d19",
        },
        gold: {
          50: "#faf7ee",
          100: "#f3ebd1",
          200: "#e7d6a5",
          300: "#dac078",
          400: "#d4af37", // Elegant Gold Accent
          500: "#b89628",
          600: "#91741e",
          700: "#6d5619",
          800: "#4a3a14",
          900: "#2a210d",
        },
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
      },
      boxShadow: {
        premium: "0 4px 20px -2px rgba(11, 26, 48, 0.08), 0 2px 6px -1px rgba(11, 26, 48, 0.04)",
      },
    },
  },
  plugins: [],
};
export default config;
