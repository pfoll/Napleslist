import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/newsletter": ["./newsletter/**/*"],
    "/newsletter/[issue]": ["./newsletter/**/*"],
    "/": ["./newsletter/**/*"],
    "/admin/editorial": ["./newsletter/**/*"],
  },
};

export default nextConfig;
