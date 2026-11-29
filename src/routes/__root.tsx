import type { ReactNode } from 'react';
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router';
import appCss from '../styles.css?url';
import { ThemeProvider } from '../context/ThemeContext';
import { MotionConfig } from 'motion/react';
import { TooltipProvider } from '../components/ui/tooltip';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'ResearchGraph — AI Research Workspace',
      },
      {
        name: 'description',
        content: 'Turn paper claims into connected, executable and auditable experiments.',
      },
    ],
    links: [
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/favicon.svg',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  notFoundComponent: () => (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background p-6 text-foreground">
      <div className="max-w-md w-full rounded-xl border border-border bg-card p-6 text-center space-y-3 shadow-lg">
        <div className="font-mono text-xs uppercase tracking-wider text-brand">404 · Not Found</div>
        <h1 className="text-lg font-semibold text-foreground">Page not found</h1>
        <p className="text-xs text-muted-foreground">
          The requested workspace route does not exist or has moved.
        </p>
        <div className="pt-2">
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-brand-hover transition-colors"
          >
            Return Home
          </a>
        </div>
      </div>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background text-foreground p-6 font-mono">
      <div className="max-w-md w-full rounded-xl border border-destructive/40 bg-destructive/10 p-5 space-y-3">
        <div className="flex items-center gap-2 text-destructive font-bold text-sm">
          <span>⚠️</span>
          <span>Workspace Error</span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {error instanceof Error ? error.message : String(error)}
        </p>
        <div className="pt-2 flex gap-2">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-md px-3 py-1.5 bg-primary text-primary-foreground font-semibold text-xs hover:bg-brand-hover transition-colors cursor-pointer"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md px-3 py-1.5 border border-border bg-secondary text-secondary-foreground text-xs hover:bg-accent transition-colors cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      </div>
    </div>
  ),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="dark h-full w-full" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen w-full font-sans antialiased bg-background text-foreground transition-colors duration-200">
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={250}>
            <ThemeProvider>{children}</ThemeProvider>
          </TooltipProvider>
        </MotionConfig>
        <Scripts />
      </body>
    </html>
  );
}
