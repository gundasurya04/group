/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Playfair Display", "Georgia", "serif"],
      },
      colors: {
        editorial: {
          cream: "#F3F0E7",
          ivory: "#E8E4D9",
          black: "#11110F",
          green: "#064C3B",
          burgundy: "#74302A",
          mustard: "#C59A42",
          navy: "#172D55",
        },
      },
      boxShadow: {
        soft: "0 10px 30px -10px rgba(17, 17, 15, 0.08)",
        card: "0 2px 10px -2px rgba(17, 17, 15, 0.05)",
      },
    },
  },
  plugins: [],
};
