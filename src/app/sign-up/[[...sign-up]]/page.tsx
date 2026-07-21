import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 flex flex-col items-center">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-blue-600">
            Threadline
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Create your factory or buying house account
          </p>
        </div>
        <SignUp
          appearance={{
            elements: {
              card: "border border-slate-200 bg-white shadow-lg rounded-2xl",
              headerTitle: "text-slate-900 font-bold",
              headerSubtitle: "text-slate-500",
              socialButtonsBlockButton:
                "bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700",
              formFieldLabel: "text-slate-700",
              formFieldInput:
                "bg-white border border-slate-300 text-slate-900 focus:border-blue-500 focus:ring-blue-500",
              formButtonPrimary:
                "bg-blue-600 hover:bg-blue-700 transition-colors text-white",
              footerActionLink: "text-blue-600 hover:text-blue-800",
              dividerText: "text-slate-400",
              dividerLine: "bg-slate-200",
            },
          }}
        />
      </div>
    </div>
  );
}
