import type { Metadata } from "next";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return <section className="mx-auto w-[92%] max-w-md py-12 lg:py-20"><ForgotForm /></section>;
}
