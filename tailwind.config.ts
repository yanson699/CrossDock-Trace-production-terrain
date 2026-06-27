import type { Config } from "tailwindcss";

export default {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./providers/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#151b27",
        navy: "#17355d",
        orange: {
          50: "#fff8ed",
          100: "#ffedd2",
          500: "#f28c28",
          600: "#dc7415",
        },
        canvas: "#f5f7fa",
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, .04), 0 10px 30px rgba(15, 23, 42, .05)",
      },
    },
  },
  plugins: [],
} satisfies Config;
