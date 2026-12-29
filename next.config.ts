import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // The address opens the office. Earlier links to /site lead there too.
  redirects: async () => ["/", "/site"].map((source) => ({ source, destination: "/office", permanent: false })),
  // Several projects sit side by side; without this Next guesses the wrong root folder.
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
