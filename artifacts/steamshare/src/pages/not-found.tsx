import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Gamepad2, Home, Search } from "lucide-react";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <Layout>
      <main className="relative flex min-h-[65vh] items-center justify-center overflow-hidden px-4 py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl"
        />
        <section
          aria-labelledby="not-found-title"
          className="relative w-full max-w-2xl rounded-3xl border border-border bg-card/90 px-6 py-12 text-center shadow-xl backdrop-blur sm:px-12"
        >
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
            <Gamepad2 className="h-8 w-8 text-primary" />
          </div>
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-primary">Error 404</p>
          <h1 id="not-found-title" className="mt-3 text-3xl font-black tracking-tight text-foreground sm:text-4xl">
            This page went missing
          </h1>
          <p className="mx-auto mt-4 max-w-md text-muted-foreground">
            We couldn&apos;t find the page you were looking for. It may have moved, or the link might be incorrect.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="gap-2">
              <Link href="/">
                <Home className="h-4 w-4" />
                Back to Home
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="gap-2">
              <Link href="/browse">
                <Search className="h-4 w-4" />
                Browse Games
              </Link>
            </Button>
          </div>
        </section>
      </main>
    </Layout>
  );
}
