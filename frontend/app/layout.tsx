import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  metadataBase: new URL("https://verum.cx"),
  title: "Verum — a prediction market experiment, and why I did not launch it",
  description: "A full-stack prototype testing whether you can buy your way into being right. What was built, what was good, what was not, and why I put it down. Contracts, front end, subgraph and bots by one person.",
  icons: {
    icon: "/favicon.png",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "Verum — a prediction market experiment, and why I did not launch it",
    description: "A full-stack prototype, an honest post-mortem, and the working build still live on testnet.",
    siteName: "Verum",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Verum — a prediction market experiment, and why I did not launch it",
    description: "A full-stack prototype, an honest post-mortem, and the working build still live on testnet.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-gray-900 text-gray-100 min-h-screen font-sans" suppressHydrationWarning>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
