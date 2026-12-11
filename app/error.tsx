"use client";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">Something went wrong</h1>
        <p className="text-muted mt-2">Your saved sessions are not affected.</p>
        <button className="btn btn-primary mt-5" onClick={reset}>Try again</button>
      </div>
    </main>
  );
}
