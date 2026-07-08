import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff4ee",
          100: "#ffe6d8",
          400: "#ff9a5c",
          500: "#f6743e",
          600: "#e35a26",
          700: "#bd451c",
        },
      },
    },
  },
  plugins: [],
};
export default config;
