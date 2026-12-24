import type { Metadata, Viewport } from "next";
import { Inter, Outfit } from "next/font/google";

import { ServiceWorkerRegistration } from "@/app/components/service-worker-registration";
import { GlobalSearch } from "@/app/components/global-search";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Thoughts",
  description: "A private journal and daily operating system for capturing thoughts, tasks, and insights.",
  applicationName: "Thoughts",
  icons: {
    icon: "/pwa-icon-192.png",
    apple: "/pwa-icon-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Thoughts",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F3EA" },
    { media: "(prefers-color-scheme: dark)", color: "#111813" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <GlobalSearch />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
