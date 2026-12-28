import type { Metadata } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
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
    default: "Naples List: The locals' guide to Naples, Florida",
    template: "%s · Naples List",
  },
  description:
    "Vetted Naples home services and the Wednesday homeowner newsletter. Trusted local pros for the people who keep a house here.",
  metadataBase: new URL("https://napleslist.com"),
  openGraph: {
    title: "Naples List: The locals' guide to Naples, Florida",
    description:
      "Vetted Naples home services and the Wednesday homeowner newsletter. Trusted local pros for the people who keep a house here.",
    url: "https://napleslist.com",
    siteName: "Naples List",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Naples List: The locals' guide to Naples, Florida",
    description:
      "Vetted Naples home services and the Wednesday homeowner newsletter. Trusted local pros for the people who keep a house here.",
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
        {children}
      </body>
    </html>
  );
}
