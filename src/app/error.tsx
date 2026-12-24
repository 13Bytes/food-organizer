"use client";
import { RequestError } from "./_components/requestState";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return <section className="mx-auto max-w-2xl px-4"><h1 className="text-2xl font-bold">This page could not load</h1><RequestError error={error} retry={reset} /></section>;
}
