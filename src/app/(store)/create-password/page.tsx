import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/store/new-password-form";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Create your password", robots: { index: false }, referrer: "no-referrer" };

export default async function CreatePasswordPage({ searchParams }: PageProps<"/create-password">) {
  const { next } = await searchParams;
  return <section className="mx-auto w-[92%] max-w-md py-12 lg:py-20"><NewPasswordForm kind="signup" next={typeof next === "string" ? safeNext(next) : undefined} /></section>;
}
