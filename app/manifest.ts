import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Northstar İstihbarat Paneli", short_name: "Northstar", description: "Filtered Intelligence", start_url: "/", display: "standalone", background_color: "#f5f7f4", theme_color: "#163f32", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
