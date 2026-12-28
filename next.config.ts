import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/newsletter": ["./newsletter/**/*"],
    "/newsletter/[issue]": ["./newsletter/**/*"],
    "/": ["./newsletter/**/*"],
    "/admin/editorial": ["./newsletter/**/*"],
  },
  async redirects() {
    return [
      { source: "/directory/eat-drink", destination: "/services", permanent: true },
      { source: "/directory/eat-and-drink", destination: "/services", permanent: true },
      { source: "/directory/restaurants", destination: "/services", permanent: true },
      { source: "/directory/restaurant", destination: "/services", permanent: true },
      { source: "/directory/dining", destination: "/services", permanent: true },
    ];
  },
};

export default nextConfig;
