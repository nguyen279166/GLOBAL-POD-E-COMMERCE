import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-5 py-16 text-neutral-950">
      <div className="w-full max-w-lg border border-neutral-200 p-8 sm:p-10">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-neutral-600">
          _STACKWEAR // HTTP 404
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-neutral-600">
          This page may have moved or been removed. Head back to Drop 001 to browse the current collection.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/#collection" className="gap-2">
              Shop Drop 001
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Back home</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
