import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import NextTopLoader from "nextjs-toploader";
import { Toaster } from "react-hot-toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Threadline — Textile & Apparel Business Management Platform",
  description:
    "Threadline connects buyer inquiries, costing, quotations, orders, merchandising, T&A, materials, production, suppliers, invoicing, shipping, and buyer collaboration in one platform for textile and apparel businesses.",
  icons: {
    icon: "/favicon.jpeg",
    shortcut: "/favicon.jpeg",
    apple: "/favicon.jpeg",
  },
  openGraph: {
    title: "Threadline — Textile & Apparel Business Management Platform",
    description:
      "From buyer inquiry to shipment — manage your entire textile and apparel operation in one connected platform. $199/month, unlimited team members.",
    type: "website",
    siteName: "Threadline",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <SessionProvider>
      <html
        lang="en"
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} h-full antialiased`}
      >
        <head />
        <body suppressHydrationWarning className="min-h-full flex flex-col bg-[#FAFAFA] text-zinc-900 font-sans">
          <NextTopLoader
            color="#10B981"
            initialPosition={0.08}
            crawlSpeed={200}
            height={3}
            crawl={true}
            showSpinner={false}
            easing="ease"
            speed={200}
          />
          {children}
          <Toaster position="bottom-right" />
        </body>
      </html>
    </SessionProvider>
  );
}
