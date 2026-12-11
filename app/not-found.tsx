import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-3xl font-semibold">Page not found</h1>
        <p className="text-muted mt-2">That address does not exist.</p>
        <Link href="/dashboard" className="btn btn-primary mt-5">Go to dashboard</Link>
      </div>
    </main>
  );
}
