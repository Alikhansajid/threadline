import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#081027] px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 flex flex-col items-center">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] bg-clip-text text-transparent">
            Threadline
          </h1>
          <p className="mt-2 text-sm text-[#7F89AC]">
            Create your factory or buying house account
          </p>
        </div>
        <SignUp
          appearance={{
            elements: {
              card: "border border-[#0A1330] bg-[#0A1739] shadow-2xl rounded-2xl",
              headerTitle: "text-[#D9E0FA] font-bold",
              headerSubtitle: "text-[#7F89AC]",
              socialButtonsBlockButton:
                "bg-[#081027] border border-[#0A1330] hover:bg-[#0A1330] text-[#D9E0FA]",
              formFieldLabel: "text-[#D9E0FA]",
              formFieldInput:
                "bg-[#081027] border border-[#0A1330] text-[#D9E0FA] focus:border-[#CC3CFE] focus:ring-[#CC3CFE]",
              formButtonPrimary:
                "bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] hover:opacity-90 transition-opacity text-white",
              footerActionLink: "text-[#CC3CFE] hover:text-[#7133D4]",
              dividerText: "text-[#7F89AC]",
              dividerLine: "bg-[#0A1330]",
            },
          }}
        />
      </div>
    </div>
  );
}
