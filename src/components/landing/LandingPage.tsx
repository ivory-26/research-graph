import { Link } from '@tanstack/react-router';
import { ArrowRight, Moon, Network, Sun } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';
import DarkVeil from '../react-bits/DarkVeil';
import { Button } from '../ui/button';
import { ArchitectureDiagram } from './ArchitectureDiagram';
import { HeroSimulationCard } from './HeroSimulationCard';
import { ProductShowcase } from './ProductShowcase';

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Architectural Single-Row Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-machined border border-brand/35 bg-brand-muted text-brand">
              <Network className="size-4" />
            </div>
            <span className="font-serif text-sm font-semibold tracking-tight text-foreground whitespace-nowrap">
              ResearchGraph
            </span>
          </div>

          <nav
            aria-label="Primary landing navigation"
            className="hidden md:flex items-center gap-6 text-sm text-muted-foreground"
          >
            <a href="#live-demo" className="hover:text-foreground transition-colors duration-150">
              Simulation
            </a>
            <a
              href="#how-it-works"
              className="hover:text-foreground transition-colors duration-150"
            >
              Architecture
            </a>
            <a href="#showcase" className="hover:text-foreground transition-colors duration-150">
              Specimens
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
                <span className="sm:hidden">Enter</span>
                <span className="hidden sm:inline">Enter Workspace</span>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section with Radially Scrimmed DarkVeil Atmospheric Backdrop */}
        <section className="relative overflow-hidden border-b border-border">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <DarkVeil
              color={isLight ? '#ea580c' : '#f97316'}
              lightMode={isLight}
              paused={prefersReducedMotion}
              intro={!prefersReducedMotion}
              opacity={isLight ? 0.14 : 0.28}
              fade={0.65}
              speed={0.35}
              brightness={0.85}
              grain={0.02}
              mouseInteraction={false}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/30 to-background" />
            <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-background/25 to-transparent" />
          </div>

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Editorial Monograph Column */}
              <div className="lg:col-span-5 space-y-6">
                <h1 className="font-serif text-4xl sm:text-6xl font-semibold tracking-tight leading-none text-foreground">
                  Verify claims from source text to isolated execution.
                </h1>

                <p className="font-sans text-base text-muted-foreground leading-relaxed max-w-md">
                  Extract verbatim claims. Execute offline experiments. Compute verdicts in code.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button size="lg" asChild>
                    <Link to="/sign-up">
                      <span>Enter Workspace</span>
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>

                  <Button variant="outline" size="lg" asChild>
                    <a href="#live-demo">Inspect Seeded Proof</a>
                  </Button>

                  <Button variant="ghost" size="lg" asChild>
                    <Link to="/sign-in">Sign In</Link>
                  </Button>

                  {import.meta.env.DEV && (
                    <Button variant="ghost" size="lg" asChild>
                      <Link to="/" search={{ preview: 'true', page: 'overview' }}>
                        Preview Demo Workspace
                      </Link>
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-2 border-t border-border divide-x divide-border max-w-md">
                  <div className="pt-3.5 pr-4">
                    <div className="font-mono text-xs font-semibold text-foreground">
                      Verbatim provenance
                    </div>
                    <div className="mt-0.5 font-sans text-xs text-muted-foreground">
                      Exact PDF page and character slice per claim
                    </div>
                  </div>
                  <div className="pt-3.5 pl-4">
                    <div className="font-mono text-xs font-semibold text-foreground">
                      Zero-network sandbox
                    </div>
                    <div className="mt-0.5 font-sans text-xs text-muted-foreground">
                      Human gate approval prior to script execution
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Interactive Live Proof Instrument */}
              <div id="live-demo" className="scroll-mt-16 lg:col-span-7 min-w-0">
                <HeroSimulationCard />
              </div>
            </div>
          </div>
        </section>

        {/* Trust-Boundary Verification Architecture */}
        <section id="how-it-works" className="scroll-mt-16 border-b border-border bg-secondary/20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Built so generated code never grades its own claims.
              </h2>
              <p className="font-sans text-sm sm:text-base text-muted-foreground leading-relaxed">
                Every experiment crosses a hard air-gap wall into an offline MicroVM after human
                approval, then returns structured metrics for deterministic grading.
              </p>
            </div>

            <ArchitectureDiagram />
          </div>
        </section>

        {/* Numbered Specimen Showcase */}
        <section id="showcase" className="scroll-mt-16 border-b border-border py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Inspect every evidence edge, gate, and metric delta.
              </h2>
              <p className="font-sans text-sm sm:text-base text-muted-foreground leading-relaxed">
                Real captures of the Evidence Graph, Workspace Overview, Approval Modal, Agent
                Monitor, and Run Comparison views.
              </p>
            </div>

            <ProductShowcase />
          </div>
        </section>

        {/* Focused Conversion Footer Band */}
        <section className="border-b border-border bg-secondary/20 py-14 sm:py-16">
          <div className="mx-auto flex max-w-7xl flex-col md:flex-row items-start md:items-center justify-between gap-6 px-4 sm:px-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Reproduce empirical claims from first principles.
              </h2>
              <p className="font-sans text-sm text-muted-foreground leading-relaxed">
                Postgres-backed claim lineage, explicit human execution gates, and offline Colab
                notebook export.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button size="lg" asChild>
                <Link to="/sign-up">
                  <span>Enter Workspace</span>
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

      {/* Architectural Minimal Footer */}
      <footer className="bg-background py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Network className="size-3.5 text-brand" />
            <span className="font-serif font-semibold text-foreground">ResearchGraph</span>
            <span>· Verifiable Scientific Evidence &amp; Experimentation</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#live-demo" className="hover:text-foreground transition-colors duration-150">
              Simulation
            </a>
            <a
              href="#how-it-works"
              className="hover:text-foreground transition-colors duration-150"
            >
              Architecture
            </a>
            <a href="#showcase" className="hover:text-foreground transition-colors duration-150">
              Specimens
            </a>
            <Link to="/sign-in" className="hover:text-foreground transition-colors duration-150">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
