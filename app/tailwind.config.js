/** Token desain: warna dan font diambil dari dunia ayam goreng (minyak panas, kulit renyah, struk). */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#E8751A", // minyak panas
        gold: "#F5A524",    // kulit renyah
        paper: "#F6F5F3",   // latar abu hangat
        ink: "#2B2623",     // arang
        mute: "#7A736C",    // abu struk
        line: "#E7E3DE",
        ok: "#1A7F44", warn: "#E0A100", bad: "#C73A28",
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', "system-ui", "sans-serif"],
        sans: ['"Figtree Variable"', "system-ui", "sans-serif"],
      },
      borderRadius: { card: "16px" },
      boxShadow: { lift: "0 6px 20px -8px rgba(43,38,35,.28)" },
    },
  },
  plugins: [],
};
