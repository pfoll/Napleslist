import type { Metadata } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import { PostHogProvider } from "@/components/PostHogProvider";
import { HOME_PAGE_DESCRIPTION, HOME_PAGE_TITLE } from "@/lib/seo";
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
    default: HOME_PAGE_TITLE,
    template: "%s | Naples List",
  },
  description: HOME_PAGE_DESCRIPTION,
  metadataBase: new URL("https://napleslist.com"),
  alternates: {
    types: {
      "text/plain": [
        {
          url: "https://napleslist.com/llms.txt",
          title: "llms.txt",
        },
      ],
    },
  },
  openGraph: {
    title: HOME_PAGE_TITLE,
    description: HOME_PAGE_DESCRIPTION,
    url: "https://napleslist.com/",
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
    title: HOME_PAGE_TITLE,
    description: HOME_PAGE_DESCRIPTION,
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
        <link
          rel="alternate"
          type="text/plain"
          href="https://napleslist.com/llms.txt"
          title="llms.txt"
        />
        <PostHogProvider>{children}</PostHogProvider>
      </body>
    </html>
  );
}
