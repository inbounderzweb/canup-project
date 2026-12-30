import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/store/new-password-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default function ResetPasswordPage() {
  return <section className="mx-auto w-[92%] max-w-md py-12 lg:py-20"><NewPasswordForm kind="reset" /></section>;
}
