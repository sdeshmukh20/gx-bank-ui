/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        gxGreen: "#176b44",
        gxInk: "#173629",
        gxMist: "#edf5f1",
      },
    },
  },
  plugins: [],
};
