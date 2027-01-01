"use client";

import ThreadlineImage from "next/image";
import Link from "next/link";

const PRODUCT_LINKS = [
  { label: "Features", href: "#features" },
  { label: "Workflow", href: "#workflow" },
  { label: "Pricing", href: "#pricing" },
  { label: "Buyer Portal", href: "#buyer-portal" },
  { label: "Security", href: "#security" },
];

const COMPANY_LINKS = [
  { label: "Sign In", href: "/sign-in" },
  { label: "Start Free Trial", href: "/sign-up" },
];

export function LandingFooter() {
  return (
    <footer className="bg-zinc-950 border-t border-zinc-800 py-12">
      <div className="max-w-6xl mx-auto px-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 mb-10">
          {/* Brand */}
          <div className="col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2.5 mb-3">
              <ThreadlineImage unoptimized width={96} height={96} src="/threadline.webp"
                alt="Threadline"
                className="w-6 h-6 rounded-md object-contain"
              />
              <span className="text-sm font-bold text-white tracking-tight">
                Threadline
              </span>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed max-w-[200px]">
              The operating system for textile and apparel businesses.
            </p>
          </div>

          {/* Product */}
          <div>
            <h4 className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
              Product
            </h4>
            <ul className="space-y-2">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-zinc-500 hover:text-emerald-400 transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div>
            <h4 className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
              Account
            </h4>
            <ul className="space-y-2">
              {COMPANY_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-zinc-500 hover:text-emerald-400 transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
              Contact
            </h4>
            <ul className="space-y-2">
              <li>
                <a
                  href="mailto:support@threadline.dev"
                  className="text-sm text-zinc-500 hover:text-emerald-400 transition-colors"
                >
                  support@threadline.dev
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-zinc-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-zinc-600 text-xs font-mono">
            © {new Date().getFullYear()} Threadline. Built for textile and apparel businesses worldwide.
          </p>
          <div className="flex items-center gap-4 text-xs text-zinc-600">
            <span className="hover:text-zinc-400 transition-colors cursor-default">
              Terms
            </span>
            <span className="hover:text-zinc-400 transition-colors cursor-default">
              Privacy
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
