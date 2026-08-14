import { SignUp } from "@clerk/nextjs";
import Link from "next/link";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-zinc-900 px-4 py-12 sm:px-6 lg:px-8 selection:bg-emerald-500 selection:text-black">
      {/* 2% SVG Noise Overlay */}
      <div
        className="fixed inset-0 pointer-events-none z-40 opacity-[0.025] mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />

      <div className="w-full max-w-md space-y-6 flex flex-col items-center relative z-10">
        <Link href="/" className="flex items-center gap-2.5">
          <img src="/favicon.jpeg" alt="Threadline" className="w-7 h-7 rounded-md object-contain" />
          <span className="text-xl font-bold tracking-tight text-zinc-950">Threadline</span>
        </Link>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-zinc-200 bg-white text-[10px] font-mono text-zinc-500 shadow-xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span>CREATE FACTORY AUDIT ACCOUNT // 14-DAY TRIAL</span>
        </div>

        <SignUp
          appearance={{
            elements: {
              card: "border border-zinc-200 bg-white shadow-xl rounded-2xl p-6",
              headerTitle: "text-zinc-950 font-bold text-lg tracking-tight",
              headerSubtitle: "text-zinc-500 text-xs font-mono",
              socialButtonsBlockButton:
                "bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 text-zinc-700 text-xs font-medium rounded-lg",
              formFieldLabel: "text-zinc-700 text-xs font-semibold",
              formFieldInput:
                "bg-white border border-zinc-300 text-zinc-900 text-sm rounded-lg focus:border-emerald-500 focus:ring-emerald-500",
              formButtonPrimary:
                "bg-emerald-600 hover:bg-emerald-700 transition-colors text-white font-bold rounded-lg text-sm shadow-md",
              footerActionLink: "text-emerald-600 hover:text-emerald-700 font-semibold",
              dividerText: "text-zinc-400 font-mono text-[10px]",
              dividerLine: "bg-zinc-200",
            },
          }}
        />
      </div>
    </div>
  );
}
