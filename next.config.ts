import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Arena serves the live preview through a unique port/sandbox hostname.
  // Permit that browser origin to load Next's dev assets and HMR endpoint.
  allowedDevOrigins: ["*.e2b.app"],
  // Open the T-2 tree directly in the live development preview, while keeping
  // the existing landing page as the production homepage.
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return {
      beforeFiles: [{ source: "/", destination: "/dashboard/lineage" }],
    };
  },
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
