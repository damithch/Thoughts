import type { Metadata, Viewport } from "next";
import { Manrope, Newsreader } from "next/font/google";

import { ServiceWorkerRegistration } from "@/app/components/service-worker-registration";
import { GlobalSearch } from "@/app/components/global-search";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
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
    { media: "(prefers-color-scheme: light)", color: "#EEF4FB" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1A2E" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${manrope.variable} ${newsreader.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <GlobalSearch />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
