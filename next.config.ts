import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Photos stay on Unsplash, which also makes the sizes.
  images: { loader: "custom", loaderFile: "./src/lib/photo-loader.ts" },
  // Several projects sit side by side; without this Next guesses the wrong root folder.
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
