// import Link from "next/link";
// import { Factory, CheckCircle2, ShieldCheck, Zap } from "lucide-react";
// import { SignOutButton } from "@clerk/nextjs";
// import { auth } from "@clerk/nextjs/server";

// export default async function Home() {
//   const { userId } = await auth();

//   return (
//     <div className="flex flex-col min-h-screen bg-[#081027] text-[#D9E0FA] font-sans">
//       {/* Navigation */}
//       <header className="border-b border-[#0A1330] bg-[#0A1739]/50 backdrop-blur-md sticky top-0 z-50">
//         <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
//           <div className="flex items-center space-x-2">
//             <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-[#CC3CFE] to-[#7133D4] flex items-center justify-center">
//               <span className="font-extrabold text-white text-sm">T</span>
//             </div>
//             <span className="text-xl font-bold tracking-tight text-white">
//               Threadline
//             </span>
//           </div>
//           <div className="flex items-center space-x-4">
//             {!userId ? (
//               <>
//                 <Link
//                   href="/sign-in"
//                   className="text-[#7F89AC] hover:text-white transition-colors text-sm font-medium"
//                 >
//                   Sign In
//                 </Link>
//                 <Link
//                   href="/sign-up"
//                   className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white text-sm font-medium hover:opacity-90 transition-opacity"
//                 >
//                   Start Free Trial
//                 </Link>
//               </>
//             ) : (
//               <>
//                 <Link
//                   href="/dashboard"
//                   className="text-[#7F89AC] hover:text-white transition-colors text-sm font-medium"
//                 >
//                   Dashboard
//                 </Link>
//                 <SignOutButton>
//                   <button className="px-4 py-2 rounded-lg border border-[#0A1330] hover:bg-[#0A1330] text-[#D9E0FA] text-sm font-medium transition-colors">
//                     Log Out
//                   </button>
//                 </SignOutButton>
//               </>
//             )}
//           </div>
//         </div>
//       </header>

//       {/* Hero Section */}
//       <main className="flex-grow flex flex-col justify-center py-20 px-4 sm:px-6 lg:px-8">
//         <div className="max-w-4xl mx-auto text-center space-y-8">
//           <div className="inline-flex items-center space-x-2 bg-gradient-to-r from-[#CC3CFE]/15 to-[#7133D4]/15 border border-[#CC3CFE]/30 px-3 py-1 rounded-full text-xs font-medium text-[#CC3CFE]">
//             <Zap className="h-3.5 w-3.5" />
//             <span>Next-Gen Order Tracking for Factories & Buying Houses</span>
//           </div>

//           <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
//             Stop Chasing Status on WhatsApp. <br />
//             <span className="bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] bg-clip-text text-transparent">
//               Streamline Fabric & Orders.
//             </span>
//           </h1>

//           <p className="text-lg text-[#7F89AC] max-w-2xl mx-auto">
//             Threadline provides a real-time production pipeline for textile factories
//             and buying houses, keeping export buyers updated automatically without endless manual follow-ups.
//           </p>

//           <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
//             <Link
//               href="/sign-up"
//               className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white font-semibold text-lg hover:shadow-[0_0_20px_rgba(204,60,254,0.3)] hover:opacity-95 transition-all"
//             >
//               Start 14-Day Free Trial
//             </Link>
//             <Link
//               href="/sign-in"
//               className="w-full sm:w-auto px-8 py-4 rounded-xl border border-[#0A1330] bg-[#0A1739] hover:bg-[#0A1330] text-[#D9E0FA] font-semibold text-lg transition-colors"
//             >
//               Request a Demo
//             </Link>
//           </div>

//           {/* Features Grid */}
//           <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-16 text-left">
//             <div className="bg-[#0A1739] border border-[#0A1330] p-6 rounded-2xl shadow-xl space-y-3">
//               <div className="h-10 w-10 rounded-lg bg-[#20C3FC]/10 flex items-center justify-center text-[#20C3FC]">
//                 <Factory className="h-5 w-5" />
//               </div>
//               <h3 className="text-lg font-bold text-white">Live Production Stepper</h3>
//               <p className="text-sm text-[#7F89AC]">
//                 Track order stages from confirmation to fabric sourcing, stitching, dyeing, and shipping with single-tap updates.
//               </p>
//             </div>

//             <div className="bg-[#0A1739] border border-[#0A1330] p-6 rounded-2xl shadow-xl space-y-3">
//               <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center text-green-500">
//                 <CheckCircle2 className="h-5 w-5" />
//               </div>
//               <h3 className="text-lg font-bold text-white">Realtime Buyer Portal</h3>
//               <p className="text-sm text-[#7F89AC]">
//                 Provide buyers with isolated, passwordless invite links to check order status and download QC documents in real time.
//               </p>
//             </div>

//             <div className="bg-[#0A1739] border border-[#0A1330] p-6 rounded-2xl shadow-xl space-y-3">
//               <div className="h-10 w-10 rounded-lg bg-[#CC3CFE]/10 flex items-center justify-center text-[#CC3CFE]">
//                 <ShieldCheck className="h-5 w-5" />
//               </div>
//               <h3 className="text-lg font-bold text-white">Multi-Tenant Isolation</h3>
//               <p className="text-sm text-[#7F89AC]">
//                 Built from the ground up to ensure strict, server-side data isolation between factories and individual buyer houses.
//               </p>
//             </div>
//           </div>
//         </div>
//       </main>

//       {/* Footer */}
//       <footer className="border-t border-[#0A1330] py-8 text-center text-xs text-[#7F89AC]">
//         <div className="max-w-7xl mx-auto px-4">
//           <p>© {new Date().getFullYear()} Threadline. All rights reserved.</p>
//         </div>
//       </footer>
//     </div>
//   );
// }














import Link from "next/link";
import { SignOutButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { Menu, PlayCircle } from "lucide-react";

export default async function Home() {
  const { userId } = await auth();

  return (
    <div className="bg-[#081027] text-[#dbe1ff] font-sans min-h-screen overflow-x-hidden">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center h-16 px-6 md:px-8 bg-[#0a1229]/80 backdrop-blur-md transition-all border-b border-[#0a1330]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-[#CC3CFE] to-[#7133D4] rounded-lg flex items-center justify-center">
            <span className="text-white text-xl font-bold">T</span>
          </div>
          <span className="font-bold text-2xl tracking-tighter text-white">Threadline</span>
        </div>

        <nav className="hidden md:flex items-center gap-10">
          <Link href="#features" className="font-medium text-sm text-[#a5b0d0] hover:text-white transition-colors">
            Features
          </Link>
          <Link href="#pricing" className="font-medium text-sm text-[#a5b0d0] hover:text-white transition-colors">
            Pricing
          </Link>
          <Link href="#" className="font-medium text-sm text-[#a5b0d0] hover:text-white transition-colors">
            Resources
          </Link>
          <Link
            href={userId ? "/dashboard" : "/sign-up"}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] font-semibold text-white text-sm hover:brightness-110 transition-all active:scale-95"
          >
            Get Started
          </Link>
        </nav>

        <div className="flex items-center gap-4 md:hidden">
          <button className="text-[#a5b0d0]">
            <Menu className="w-6 h-6" />
          </button>
        </div>

        {/* Desktop Auth Buttons */}
        <div className="hidden md:flex items-center gap-4">
          {!userId ? (
            <>
              <Link
                href="/sign-in"
                className="text-sm font-medium text-[#a5b0d0] hover:text-white transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] font-semibold text-white text-sm hover:brightness-110 transition-all active:scale-95"
              >
                Start Free Trial
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/dashboard"
                className="text-sm font-medium text-[#a5b0d0] hover:text-white transition-colors"
              >
                Dashboard
              </Link>
              <SignOutButton>
                <button className="px-6 py-2.5 rounded-full border border-[#1f2a4a] hover:bg-[#1f2a4a] text-sm font-medium transition-all">
                  Log Out
                </button>
              </SignOutButton>
            </>
          )}
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative pt-28 md:pt-40 pb-20 px-6 md:px-8 overflow-hidden">
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 bg-[#CC3CFE]/10 blur-[120px] rounded-full" />
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 bg-[#20C3FC]/10 blur-[100px] rounded-full" />

          <div className="max-w-6xl mx-auto text-center relative z-10">
            <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full border border-[#4a3f5a] bg-[#131b32] mb-8">
              <div className="w-2 h-2 rounded-full bg-[#ffba38] animate-pulse" />
              <span className="text-xs font-semibold uppercase tracking-widest text-[#d5c0d6]">New: AI Inventory Forecasting</span>
            </div>

            <h1 className="text-5xl md:text-7xl font-bold tracking-tighter leading-tight max-w-5xl mx-auto">
              Stop tracking orders <br className="hidden md:block" />
              over <span className="bg-gradient-to-r from-[#CC3CFE] via-[#b14cff] to-[#7133D4] bg-clip-text text-transparent">WhatsApp</span>
            </h1>

            <p className="mt-6 text-lg md:text-xl text-[#a5b0d0] max-w-2xl mx-auto">
              Live production tracking for buyers and manufacturers. Bring clarity to your fabric supply chain with automated real-time status updates.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-10">
              <Link
                href={userId ? "/dashboard" : "/sign-up"}
                className="w-full sm:w-auto px-10 py-4 rounded-2xl bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] font-semibold text-lg text-white shadow-xl shadow-[#CC3CFE]/30 hover:scale-105 active:scale-95 transition-all"
              >
                Start Free Trial
              </Link>

              <button className="w-full sm:w-auto flex items-center justify-center gap-3 px-8 py-4 rounded-2xl border border-[#33415a] hover:bg-[#1f2a4a] font-semibold text-lg transition-all">
                <PlayCircle className="w-6 h-6" />
                Watch Demo
              </button>
            </div>

            {/* Hero Image */}
            <div className="mt-16 relative group max-w-5xl mx-auto">
              <div className="absolute inset-0 bg-gradient-to-t from-[#081027] via-transparent to-transparent z-10 rounded-3xl" />
              <div className="rounded-3xl overflow-hidden border border-[#33415a] shadow-2xl transition-transform duration-700 group-hover:scale-[1.01]">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuC8FyxoLH5tD6lwXbK0puBROdCdgVLh97GEOhUEtaTMOHBY8xHl_6mrCtjzQvQ3BGO5kRRT2_LziVGzkxvAYvk0jTkq23oJbn2VYtsWSjlA4EmYgS_cz4ggFJ4WYro_5JY1X6zBGp-6Lb-G9oclVhAnX1hc4nWOkxGJNRzWKs2rVXUv_MtzxhabxW4rhPNE5gi5fuiZGOBz0O2n2-BLho7QtjnLjtUCxSWrgWMgQx7C1YVeWZnAugHbych6OHRAAy6B3VAmx9ZOpJY"
                  alt="Threadline Dashboard"
                  className="w-full h-auto object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-24 px-6 md:px-8 bg-[#0a1229]">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold tracking-tight">Built for Scale</h2>
              <p className="mt-4 text-lg text-[#a5b0d0] max-w-xl mx-auto">
                Precision tools designed for the complexities of modern textile manufacturing and global procurement.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Feature 1 */}
              <div className="bg-[#131b32]/70 backdrop-blur-xl border border-[#1f2a4a] p-8 rounded-3xl group hover:border-[#CC3CFE]/40 transition-all">
                <div className="w-14 h-14 rounded-2xl bg-[#CC3CFE]/10 flex items-center justify-center mb-8 group-hover:bg-[#CC3CFE] group-hover:text-white transition-all text-[#CC3CFE]">
                  <span className="text-3xl">📍</span>
                </div>
                <h3 className="text-2xl font-semibold mb-4">Live Order Tracking</h3>
                <p className="text-[#a5b0d0]">
                  Monitor every stitch in real-time. Automated status updates directly from the factory floor to your buyer&apos;s dashboard.
                </p>
              </div>

              {/* Feature 2 */}
              <div className="bg-[#131b32]/70 backdrop-blur-xl border border-[#1f2a4a] p-8 rounded-3xl group hover:border-[#20C3FC]/40 transition-all">
                <div className="w-14 h-14 rounded-2xl bg-[#20C3FC]/10 flex items-center justify-center mb-8 group-hover:bg-[#20C3FC] group-hover:text-white transition-all text-[#20C3FC]">
                  <span className="text-3xl">👥</span>
                </div>
                <h3 className="text-2xl font-semibold mb-4">Buyer Portal</h3>
                <p className="text-[#a5b0d0]">
                  A dedicated, white-labeled space for your clients to view order history, approve samples, and download documentation.
                </p>
              </div>

              {/* Feature 3 */}
              <div className="bg-[#131b32]/70 backdrop-blur-xl border border-[#1f2a4a] p-8 rounded-3xl group hover:border-[#ffba38]/40 transition-all">
                <div className="w-14 h-14 rounded-2xl bg-[#ffba38]/10 flex items-center justify-center mb-8 group-hover:bg-[#ffba38] group-hover:text-white transition-all text-[#ffba38]">
                  <span className="text-3xl">📦</span>
                </div>
                <h3 className="text-2xl font-semibold mb-4">Fabric Inventory</h3>
                <p className="text-[#a5b0d0]">
                  Comprehensive management for raw materials. Track rolls, dyes, and defects with surgical precision across multiple warehouses.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-24 px-6 md:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold tracking-tight">Simple, Transparent Pricing</h2>
              <p className="mt-4 text-lg text-[#a5b0d0] max-w-xl mx-auto">
                Scale your production tracking from small boutiques to global enterprise networks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Starter */}
              <div className="bg-[#131b32]/70 backdrop-blur-xl border border-[#1f2a4a] rounded-3xl p-8 flex flex-col">
                <div className="mb-8">
                  <span className="uppercase text-xs font-semibold tracking-widest text-[#a5b0d0]">Starter</span>
                  <div className="flex items-baseline mt-3">
                    <span className="text-5xl font-bold">$19</span>
                    <span className="text-[#a5b0d0] ml-2">/mo</span>
                  </div>
                  <p className="mt-3 text-[#a5b0d0]">Perfect for emerging brands.</p>
                </div>

                <ul className="space-y-4 mb-auto">
                  <li className="flex items-center gap-3 text-sm">✅ Up to 5 active orders</li>
                  <li className="flex items-center gap-3 text-sm">✅ Basic Fabric Inventory</li>
                  <li className="flex items-center gap-3 text-sm">✅ Shared Buyer Portal</li>
                  <li className="flex items-center gap-3 text-sm text-[#a5b0d0]/50">❌ API Access</li>
                </ul>

                <Link
                  href="/sign-up"
                  className="mt-10 block w-full py-4 text-center rounded-2xl border border-[#33415a] hover:bg-[#1f2a4a] font-semibold transition-all"
                >
                  Choose Plan
                </Link>
              </div>

              {/* Growth - Popular */}
              <div className="bg-[#131b32]/90 backdrop-blur-xl border border-[#CC3CFE] rounded-3xl p-8 flex flex-col relative scale-105 shadow-2xl shadow-[#CC3CFE]/20 z-10">
                <div className="absolute -top-4 right-8 bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white text-xs font-semibold px-5 py-1 rounded-full">
                  Most Popular
                </div>

                <div className="mb-8">
                  <span className="uppercase text-xs font-semibold tracking-widest text-[#CC3CFE]">Growth</span>
                  <div className="flex items-baseline mt-3">
                    <span className="text-5xl font-bold">$39</span>
                    <span className="text-[#a5b0d0] ml-2">/mo</span>
                  </div>
                  <p className="mt-3 text-[#a5b0d0]">Streamline your full operation.</p>
                </div>

                <ul className="space-y-4 mb-auto">
                  <li className="flex items-center gap-3 text-sm">✅ Unlimited active orders</li>
                  <li className="flex items-center gap-3 text-sm">✅ Advanced Inventory Management</li>
                  <li className="flex items-center gap-3 text-sm">✅ Custom Branding for Portal</li>
                  <li className="flex items-center gap-3 text-sm">✅ Priority Chat Support</li>
                </ul>

                <Link
                  href="/sign-up"
                  className="mt-10 block w-full py-4 text-center rounded-2xl bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white font-semibold hover:brightness-110 transition-all"
                >
                  Choose Plan
                </Link>
              </div>

              {/* Scale */}
              <div className="bg-[#131b32]/70 backdrop-blur-xl border border-[#1f2a4a] rounded-3xl p-8 flex flex-col">
                <div className="mb-8">
                  <span className="uppercase text-xs font-semibold tracking-widest text-[#a5b0d0]">Scale</span>
                  <div className="flex items-baseline mt-3">
                    <span className="text-5xl font-bold">$69</span>
                    <span className="text-[#a5b0d0] ml-2">/mo</span>
                  </div>
                  <p className="mt-3 text-[#a5b0d0]">Enterprise-grade performance.</p>
                </div>

                <ul className="space-y-4 mb-auto">
                  <li className="flex items-center gap-3 text-sm">✅ Multiple Warehouse Tracking</li>
                  <li className="flex items-center gap-3 text-sm">✅ Full API access &amp; Webhooks</li>
                  <li className="flex items-center gap-3 text-sm">✅ Dedicated Account Manager</li>
                  <li className="flex items-center gap-3 text-sm">✅ Multi-currency invoicing</li>
                </ul>

                <Link
                  href="/sign-up"
                  className="mt-10 block w-full py-4 text-center rounded-2xl border border-[#33415a] hover:bg-[#1f2a4a] font-semibold transition-all"
                >
                  Choose Plan
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-24 px-6 md:px-8">
          <div className="max-w-4xl mx-auto bg-[#131b32]/70 backdrop-blur-xl border border-[#CC3CFE]/30 rounded-[3rem] p-16 text-center relative overflow-hidden">
            <div className="absolute -top-24 -left-24 w-64 h-64 bg-[#CC3CFE]/20 blur-[80px] rounded-full" />

            <h2 className="text-4xl md:text-5xl font-bold tracking-tight mb-6">
              Ready to modernize your production?
            </h2>
            <p className="text-xl text-[#a5b0d0] mb-10 max-w-lg mx-auto">
              Join 500+ global textile manufacturers who have ditched manual tracking for Threadline.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href={userId ? "/dashboard" : "/sign-up"}
                className="px-10 py-4 rounded-2xl bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] font-semibold text-lg text-white hover:scale-105 active:scale-95 transition-all"
              >
                Get Started for Free
              </Link>
              <button className="px-10 py-4 rounded-2xl border border-[#33415a] hover:bg-[#1f2a4a] font-semibold text-lg transition-all">
                Book a Sales Call
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#0a1229] border-t border-[#1f2a4a] pt-20 pb-12 px-6 md:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-12 mb-16">
            <div className="col-span-2">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-8 h-8 bg-gradient-to-br from-[#CC3CFE] to-[#7133D4] rounded-lg flex items-center justify-center">
                  <span className="text-white text-xl font-bold">T</span>
                </div>
                <span className="font-bold text-xl">Threadline Systems</span>
              </div>
              <p className="text-[#a5b0d0] max-w-xs">
                The definitive operating system for the textile industry. Revolutionizing fabric supply chains through data and transparency.
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-6 text-white">Company</h4>
              <div className="space-y-4 text-sm text-[#a5b0d0]">
                <p>Features</p>
                <p>Pricing</p>
                <p>Case Studies</p>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-6 text-white">Support</h4>
              <div className="space-y-4 text-sm text-[#a5b0d0]">
                <p>Help Center</p>
                <p>Privacy</p>
                <p>Terms</p>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-[#1f2a4a] flex flex-col md:flex-row justify-between items-center gap-6 text-sm text-[#a5b0d0]">
            <p>© {new Date().getFullYear()} Threadline Systems. All rights reserved.</p>
            <div className="flex gap-8">
              <span className="hover:text-white cursor-pointer transition-colors">Privacy Policy</span>
              <span className="hover:text-white cursor-pointer transition-colors">Cookie Settings</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}