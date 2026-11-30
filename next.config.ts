import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Risks and Promote are now views inside Stock; keep old links working.
  // Temporary (307) so browsers don't cache them while the demo evolves.
  redirects() {
    return [
      { source: "/sales-health", destination: "/inventory?view=at-risk", permanent: false },
      { source: "/promote", destination: "/inventory?view=ready", permanent: false },
      { source: "/campaign-opportunities", destination: "/inventory?view=ready", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
