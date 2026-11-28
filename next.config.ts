import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Keep prefetched/navigated pages in the client router cache longer so
    // sidebar clicks and back/forward are instant instead of re-fetching.
    staleTimes: {
      dynamic: 300,
      static: 600,
    },
    // Prefetch dynamic segments when the pointer hovers a link.
    dynamicOnHover: true,
    // Rewrite `import { X } from "lucide-react"` to direct module imports —
    // lucide ships ~1500 icons; this cuts the shared bundle dramatically.
    optimizePackageImports: ["lucide-react"],
  },
};

export default nextConfig;
