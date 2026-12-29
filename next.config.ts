import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/newsletter": ["./newsletter/**/*"],
    "/newsletter/[issue]": ["./newsletter/**/*"],
    "/": ["./newsletter/**/*", "./public/brand/naples-list-stacked-dark.png"],
    "/admin/editorial": ["./newsletter/**/*"],
    "/*": ["./public/brand/naples-list-stacked-dark.png"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          // Report-only first: Stripe Checkout + PostHog need script/connect allowances.
          {
            key: "Content-Security-Policy-Report-Only",
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              "frame-ancestors 'none'",
              "object-src 'none'",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.posthog.com https://js.stripe.com https://us.i.posthog.com",
              "connect-src 'self' https://*.posthog.com https://us.i.posthog.com https://api.stripe.com https://api.resend.com",
              "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
              "form-action 'self' https://checkout.stripe.com",
            ].join("; "),
          },
        ],
      },
    ];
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
      { source: "/badges/naples-list-preferred-vendor-2027-light.svg", destination: "/badges/naples-list-founding-partner-2027-seal.png", permanent: true },
      { source: "/badges/naples-list-preferred-vendor-2027-dark.svg", destination: "/badges/naples-list-founding-partner-2027-seal.png", permanent: true },
      { source: "/badges/naples-list-founding-vendor-2027-light.svg", destination: "/badges/naples-list-founding-partner-2027-seal.png", permanent: true },
      { source: "/badges/naples-list-founding-vendor-2027-dark.svg", destination: "/badges/naples-list-founding-partner-2027-seal.png", permanent: true },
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
