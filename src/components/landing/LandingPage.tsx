import { Link } from '@tanstack/react-router';
import { ArrowRight, Network, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg border border-brand/35 bg-brand-muted text-brand">
              <Network className="size-4" />
            </div>
            <span className="text-sm font-bold tracking-wider uppercase">ResearchGraph</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/sign-in">Sign In</Link>
            </Button>
            <Button variant="default" size="sm" asChild>
              <Link to="/sign-up">
                <span>Start Free</span>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-6 py-20 space-y-12">
        <section className="max-w-3xl space-y-6">
          <Badge variant="brand">Auditable Scientific Research</Badge>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-foreground leading-tight">
            Turn paper claims into connected, executable, and auditable experiments.
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
            Every claim locks to a verbatim page quote. Every execution waits for human approval before running offline in an isolated sandbox and verifying results deterministically.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Button size="lg" asChild>
              <Link to="/sign-up">
                <span>Open Workspace</span>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/sign-in">Sign In</Link>
            </Button>
          </div>
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="size-4 text-brand" />
                <span>Evidence-First Pipeline</span>
              </span>
            </CardTitle>
            <CardDescription>
              Verbatim Quote Lock, Human Approval Gate, Isolated Sandbox, and Code-Computed Verdicts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Sign in or create an account to open your verification workspace overview.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
