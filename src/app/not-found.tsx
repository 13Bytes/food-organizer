import Link from "next/link";

export default function NotFound() {
  return <section className="mx-auto max-w-2xl p-6"><h1 className="text-2xl font-bold">Page not found</h1><p className="my-4">This page may have moved or may belong to another household.</p><Link className="btn btn-primary" href="/">Go home</Link></section>;
}
