"use client";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="studio-shell flex min-h-screen items-center justify-center p-6">
      <div className="studio-panel w-full max-w-lg p-6">
        <p className="studio-kicker">Naples List Studio</p>
        <h1 className="mt-2 font-serif text-3xl">Studio could not load</h1>
        <p className="mt-3 text-sm text-[#9bb0b6]">
          The command center hit a render error. Retry to reload this view.
        </p>
        <button className="btn btn-teal mt-5" type="button" onClick={() => reset()}>
          Retry
        </button>
      </div>
    </div>
  );
}
