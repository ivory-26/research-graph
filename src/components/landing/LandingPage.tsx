import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  Moon,
  Network,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import Waves from '../react-bits/Waves';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { ArchitectureDiagram } from './ArchitectureDiagram';
import { HeroSimulationCard } from './HeroSimulationCard';
import { ProductShowcase } from './ProductShowcase';

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Sticky Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand/35 bg-brand-muted text-brand">
              <Network className="size-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-foreground whitespace-nowrap">
              ResearchGraph
            </span>
          </div>

          <nav
            aria-label="Primary landing navigation"
            className="hidden md:flex items-center gap-6 text-sm text-muted-foreground"
          >
            <a href="#live-demo" className="hover:text-foreground transition-colors">
              Simulation
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              Verification
            </a>
            <a href="#showcase" className="hover:text-foreground transition-colors">
              Workspace
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${isLight ? 'dark' : 'light'} theme`}
              title={`Switch to ${isLight ? 'dark' : 'light'} theme`}
            >
              {isLight ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </Button>

            <Button variant="ghost" size="sm" asChild>
              <Link to="/sign-in">Sign In</Link>
            </Button>

            <Button variant="default" size="sm" asChild>
              <Link to="/sign-up">
                <span className="sm:hidden">Start</span>
                <span className="hidden sm:inline">Open Workspace</span>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section with Controlled ReactBits Topographic Wave Shader */}
        <section className="relative overflow-hidden border-b border-border">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <Waves
              lineColor={isLight ? '#94a3b8' : '#334155'}
              accentColor={isLight ? '#ea580c' : '#f97316'}
              lightMode={isLight}
              lineWidth={1}
              spacing={18}
              amplitude={26}
              speed={0.45}
              opacity={isLight ? 0.16 : 0.22}
              fade={0.38}
              mouseInteraction={false}
              clickRipple={false}
            />
          </div>

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Editorial Value Proposition (Left Column) */}
              <div className="lg:col-span-5 space-y-6">
                <Badge variant="brand">Auditable Research Workbench</Badge>

                <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-tight">
                  Turn paper claims into isolated, code-computed proof.
                </h1>

                <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
                  Anchor empirical hypotheses to verbatim page quotes, approve every script before
                  offline sandbox execution, and inspect counterfactual runs without fabricated
                  metrics.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button size="lg" asChild>
                    <Link to="/sign-up">
                      <span>Create Workspace</span>
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>

                  <Button variant="outline" size="lg" asChild>
                    <Link to="/sign-in">Sign In</Link>
                  </Button>

                  {import.meta.env.DEV && (
                    <Button variant="ghost" size="lg" asChild>
                      <Link to="/" search={{ preview: 'true', page: 'overview' }}>
                        Live Demo Preview
                      </Link>
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/80 max-w-md text-xs">
                  <div>
                    <div className="font-mono font-semibold text-foreground">
                      Verbatim provenance
                    </div>
                    <div className="text-muted-foreground mt-0.5">
                      Exact PDF page and character offset slice per claim
                    </div>
                  </div>
                  <div>
                    <div className="font-mono font-semibold text-foreground">
                      Zero-network sandbox
                    </div>
                    <div className="text-muted-foreground mt-0.5">
                      Human gate approval before isolated script runs
                    </div>
                  </div>
                </div>
              </div>

              {/* Signature Interactive Micro-Demo (Right Column) */}
              <div id="live-demo" className="lg:col-span-7 min-w-0">
                <HeroSimulationCard />
              </div>
            </div>
          </div>
        </section>

        {/* Four-Stage Verification Architecture */}
        <section id="how-it-works" className="border-b border-border bg-secondary/20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-3">
              <Badge variant="outline">Verification Pipeline</Badge>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Built so generated code never grades its own claims.
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                From PDF ingestion to differential run verdict, every step persists traceable
                artifacts and enforces explicit human oversight.
              </p>
            </div>

            <ArchitectureDiagram />
          </div>
        </section>

        {/* Authentic Product Showcase Built From Live Overhaul Captures */}
        <section id="showcase" className="border-b border-border py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-3">
              <Badge variant="outline">Workspace Tour</Badge>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Inspect every evidence edge, gate, and metric delta.
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Explore real views of the Evidence Graph, Workspace Overview, Approval Modal,
                streaming Agent Monitor, and Run Comparison engine.
              </p>
            </div>

            <ProductShowcase />
          </div>
        </section>

        {/* Focused CTA Band */}
        <section className="bg-secondary/25 py-16">
          <div className="mx-auto flex max-w-7xl flex-col md:flex-row items-start md:items-center justify-between gap-6 px-4 sm:px-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-brand">
                <ShieldCheck className="size-4" />
                <span>Neon Auth + Isolated Sandbox Execution</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Ready to reproduce a claim from first principles?
              </h2>
              <p className="text-sm text-muted-foreground">
                Sign in to land directly in your personal workspace overview with Postgres-backed
                lineage and notebook export.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button size="lg" asChild>
                <Link to="/sign-up">
                  <span>Start Free Workspace</span>
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link to="/sign-in">Sign In</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-border bg-background py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Network className="size-3.5 text-brand" />
            <span className="font-semibold text-foreground">ResearchGraph</span>
            <span>· Verifiable Scientific Evidence & Experimentation</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              Verification
            </a>
            <a href="#showcase" className="hover:text-foreground transition-colors">
              Showcase
            </a>
            <Link to="/sign-in" className="hover:text-foreground transition-colors">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
