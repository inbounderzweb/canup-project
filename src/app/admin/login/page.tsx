import { redirect } from "next/navigation";
import { getAdmin } from "@/server/auth/session";
import { Logo } from "@/components/store/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <div className="flex min-h-screen bg-a-bg">
      {/* Brand panel (desktop) */}
      <aside className="brand-pattern brand-pattern-white hidden w-[46%] max-w-[720px] overflow-hidden bg-a-brand [--pattern-opacity:0.28] lg:block">
        <div className="relative flex h-full flex-col justify-between p-10 text-white xl:p-14">
          <Logo onRed className="self-start text-[48px]" />
          <div className="max-w-md">
            <h2 className="font-heading text-4xl leading-tight font-bold xl:text-5xl">Wholesale cans,<br />managed with care.</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-white">Products, orders, deliveries and customers in one place. Sign in with your staff account to continue.</p>
            <div className="mt-8 flex flex-wrap gap-2 text-xs text-white">
              {["Catalogue", "Orders", "Delivery", "Customers"].map((t) => (
                <span key={t} className="rounded-full bg-navy px-3 py-1">{t}</span>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Form */}
      <main className="brand-pattern flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="relative w-full max-w-[420px]">
          <div className="mb-8 flex flex-col items-center text-center lg:items-start lg:text-left">
            <Logo className="mb-7 text-[40px] text-a-fg! lg:hidden" />
            <h1 className="text-2xl font-heading font-bold tracking-tight text-a-fg sm:text-[28px]">Welcome back</h1>
            <p className="mt-1.5 text-sm text-a-muted">Sign in to the Canup admin panel.</p>
          </div>
          <div className="rounded-2xl border border-a-border bg-a-surface p-6 shadow-xl shadow-black/[0.04] sm:p-8">
            <LoginForm />
          </div>
          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-a-muted lg:justify-start">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden><path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z" clipRule="evenodd" /></svg>
            Staff only. Forgot your password? Ask an administrator to reset it.
          </p>
        </div>
      </main>
    </div>
  );
}
