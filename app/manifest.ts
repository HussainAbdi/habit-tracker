import type { MetadataRoute } from "next";

// display: "standalone" makes the Home Screen app open full screen, without Safari's bars
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Habit Tracker",
    short_name: "Habits",
    start_url: "/",
    display: "standalone",
    background_color: "#020617",
    theme_color: "#020617",
    icons: [{ src: "/apple-icon", sizes: "180x180", type: "image/png" }],
  };
}
