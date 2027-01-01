import type { Metadata } from "next";
import { SessionProvider } from "next-auth/react";
import NextTopLoader from "nextjs-toploader";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import "./workspace.css";

export const metadata: Metadata = {
  title: "Threadline — Textile & Apparel Business Management Platform",
  description:
    "Threadline connects buyer inquiries, costing, quotations, orders, merchandising, T&A, materials, production, suppliers, invoicing, shipping, and buyer collaboration in one platform for textile and apparel businesses.",
  icons: {
    icon: "/threadline.webp",
    shortcut: "/threadline.webp",
    apple: "/threadline.webp",
  },
  openGraph: {
    title: "Threadline — Textile & Apparel Business Management Platform",
    description:
      "From buyer inquiry to shipment — manage your entire textile and apparel operation in one connected platform. $200 per office per month, including employee accounts.",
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
        className="h-full antialiased"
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
