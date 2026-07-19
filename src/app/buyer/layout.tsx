import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order Tracking — Threadline",
  description: "Live production tracking portal for your order.",
};

export default function BuyerLayout({ children }: { children: React.ReactNode }) {
  // Minimal public layout — no dashboard chrome.
  // Note: RootLayout already provides <html> and <body>.
  return (
    <>
      {children}
    </>
  );
}
