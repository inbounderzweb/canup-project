import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[70vh] w-[90%] flex-col items-center justify-center py-24 text-center">
      <h1 className="font-heading text-[36px] text-heading">Page not found</h1>
      <p className="mt-3 text-ink">The page you are looking for doesn’t exist or has moved.</p>
      <Link href="/shop" className="mt-8 rounded-none bg-accent px-10 py-3 text-white">Back to Shop</Link>
    </section>
  );
}
