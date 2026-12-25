/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        display: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        coral: {
          DEFAULT: "#F26B4F",
          hover: "#DE563A",
          soft: "#FFE2D5",
          light: "#FFF0E9",
          dark: "#C4452B",
        },
        navy: {
          DEFAULT: "#152B45",
          hover: "#1E3A5C",
          soft: "#E7EEF5",
          950: "#0D1B2D",
          900: "#152B45",
          800: "#1F3B5C",
          700: "#2C4D75",
        },
        ivory: {
          DEFAULT: "#FFF9F3",
          warm: "#FFF2E6",
          border: "#EFE4D8",
        },
        skybrand: {
          DEFAULT: "#83C9E8",
          soft: "#E7F6FC",
        },
        peach: "#FFE2D5",
        charcoal: "#242424",
        muted: "#858585",
      },
      boxShadow: {
        card: "0 2px 12px rgba(21, 43, 69, 0.06)",
        "card-hover": "0 12px 28px rgba(21, 43, 69, 0.12)",
        soft: "0 4px 20px rgba(242, 107, 79, 0.18)",
        nav: "0 2px 16px rgba(21, 43, 69, 0.06)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
    },
  },
  plugins: [],
};
