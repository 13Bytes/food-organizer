"use client";

export function errorMessage(error: unknown): string {
  if (error instanceof Error && !/Invalid .*invocation|prisma|SQL|database|ECONN/i.test(error.message)) return error.message;
  return "Something went wrong. Your changes have not been confirmed. Please try again.";
}

export function FormError({ error }: { error: unknown }) {
  return error ? <div role="alert" className="alert alert-error my-3 text-sm">{errorMessage(error)}</div> : null;
}

export function RequestError({ error, retry }: { error: unknown; retry: () => unknown }) {
  return <div className="mx-auto max-w-xl p-4">
    <FormError error={error} />
    <button type="button" className="btn btn-outline" onClick={() => { void retry(); }}>Try again</button>
  </div>;
}

export function FieldErrors({ id, errors }: { id: string; errors: unknown[] }) {
  if (!errors.length) return null;
  return <div id={id} className="mt-1 text-sm text-error" role="alert">{errors.map((error, index) =>
    <p key={index}>{typeof error === "string" ? error : error && typeof error === "object" && "message" in error ? String(error.message) : "Please check this value."}</p>
  )}</div>;
}
