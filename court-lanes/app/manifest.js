export default function manifest() {
  return {
    name: "Court lanes",
    short_name: "Court lanes",
    start_url: "/",
    display: "standalone",
    background_color: "#14181a",
    theme_color: "#14181a",
    icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png" })),
  };
}
