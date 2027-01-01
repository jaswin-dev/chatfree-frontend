/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      colors: {
        cf: {
          accent: "#00a884",
          accentDark: "#008069",
          bgDark: "#0b141a",
          panelDark: "#111b21",
          headerDark: "#202c33",
          hoverDark: "#2a3942",
          outDark: "#005c4b",
          bgLight: "#efeae2",
          panelLight: "#ffffff",
          headerLight: "#f0f2f5",
          outLight: "#d9fdd3",
        },
      },
    },
  },
  plugins: [],
};
