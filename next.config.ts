import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/newsletter": ["./newsletter/**/*"],
    "/newsletter/[issue]": ["./newsletter/**/*"],
    "/": ["./newsletter/**/*", "./public/brand/naples-list-stacked-dark.png"],
    "/admin/editorial": ["./newsletter/**/*"],
    "/*": ["./public/brand/naples-list-stacked-dark.png"],
  },
  async redirects() {
    return [
      { source: "/directory/eat-drink", destination: "/services", permanent: true },
      { source: "/directory/eat-and-drink", destination: "/services", permanent: true },
      { source: "/directory/restaurants", destination: "/services", permanent: true },
      { source: "/directory/restaurant", destination: "/services", permanent: true },
      { source: "/directory/dining", destination: "/services", permanent: true },
      { source: "/categories", destination: "/services", permanent: true },
      { source: "/neighborhoods", destination: "/services", permanent: true },
      { source: "/neighborhoods/", destination: "/services", permanent: true },
      { source: "/briarwood", destination: "/neighborhoods/briarwood", permanent: true },
      { source: "/newsletter/2", destination: "/newsletter", permanent: true },
      { source: "/newsletter/3", destination: "/newsletter", permanent: true },
      { source: "/newsletter/4", destination: "/newsletter", permanent: true },
      { source: "/newsletter/5", destination: "/newsletter", permanent: true },
      { source: "/newsletter/6", destination: "/newsletter", permanent: true },
      { source: "/newsletter/7", destination: "/newsletter", permanent: true },
      { source: "/newsletter/8", destination: "/newsletter", permanent: true },
    ];
  },
};

export default nextConfig;
