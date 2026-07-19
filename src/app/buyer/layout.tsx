import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order Tracking — Threadline",
  description: "Live production tracking portal for your order.",
};

export default function BuyerLayout({ children }: { children: React.ReactNode }) {
  // Minimal public layout — no Clerk, no dashboard chrome
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
      </head>
      <body style={{ margin: 0, padding: 0, background: "#060e22" }}>
        {children}
      </body>
    </html>
  );
}
