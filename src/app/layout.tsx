import type { Metadata } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import { PostHogProvider } from "@/components/PostHogProvider";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Naples List | Vetted Naples, FL Home Services & Homeowner Newsletter",
    template: "%s | Naples List",
  },
  description:
    "Vetted Naples home services and the Wednesday homeowner newsletter. Trusted local pros for the people who keep a house here.",
  metadataBase: new URL("https://napleslist.com"),
  openGraph: {
    title: "Naples List | Vetted Naples, FL Home Services & Homeowner Newsletter",
    description:
      "Vetted Naples home services and the Wednesday homeowner newsletter. Trusted local pros for the people who keep a house here.",
    url: "https://napleslist.com",
    siteName: "Naples List",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Naples List: Vetted Naples Home Services and Wednesday Homeowner Letter",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Naples List | Vetted Naples, FL Home Services & Homeowner Newsletter",
    description:
      "Vetted Naples home services and the Wednesday homeowner newsletter. Trusted local pros for the people who keep a house here.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon-180x180.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${fraunces.variable} ${inter.variable} ${jetbrains.variable} antialiased`}>
        <PostHogProvider>{children}</PostHogProvider>
      </body>
    </html>
  );
}
