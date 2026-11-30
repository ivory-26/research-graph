import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { getCurrentUserForAuthPage } from '../server/auth';
import { signInWithGoogle, signUp } from '../utils/authClient';
import { UserPlus, ShieldCheck, ArrowRight, ArrowLeft, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Separator } from '../components/ui/separator';

/** The Google mark, inline so the sign-up screen needs no remote asset. */
function GoogleMark() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.08 7.95-2.91l-3.88-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29a7.21 7.21 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

export const Route = createFileRoute('/sign-up')({
  beforeLoad: async () => {
    const user = await getCurrentUserForAuthPage();
    if (user) {
      throw redirect({
        to: '/',
        search: { page: 'overview' },
      });
    }
  },
  component: SignUpPage,
});

function SignUpPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setVerificationNotice(null);
    setIsGoogleLoading(true);

    const res = await signInWithGoogle('/?page=overview');
    if (res.ok && res.data?.url) {
      window.location.assign(res.data.url);
      return;
    }

    setErrorMessage(res.ok ? 'Google sign-in failed' : res.error || 'Google sign-in failed');
    setIsGoogleLoading(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setVerificationNotice(null);

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long');
      return;
    }

    setIsLoading(true);

    try {
      const res = await signUp({ name, email, password });
      if (res.ok) {
        const hasSession = Boolean((res.data as { session?: unknown } | undefined)?.session);
        if (hasSession) {
          navigate({ to: '/', search: { page: 'overview' } });
        } else {
          setVerificationNotice(
            'Account created. If email verification is enabled, check your inbox before signing in.'
          );
        }
      } else {
        setErrorMessage(res.error || 'Sign up failed');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background text-foreground px-4 py-10 font-sans">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        <Card>
          <CardHeader className="pb-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-machined border border-brand/35 bg-brand-muted text-brand">
                <ShieldCheck className="size-5" />
              </div>
              <div>
                <CardTitle className="font-serif text-2xl font-semibold tracking-tight">
                  ResearchGraph
                </CardTitle>
                <CardDescription className="text-xs">
                  Create an account for auditable research verification
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <Separator />

          <CardContent className="space-y-5 pt-6">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-specimen border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle className="size-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {verificationNotice && (
              <div className="rounded-specimen border border-status-ok/40 bg-status-ok/10 p-3 text-xs text-foreground space-y-2">
                <div>{verificationNotice}</div>
                <Link
                  to="/sign-in"
                  className="text-brand hover:underline inline-block font-semibold"
                >
                  Proceed to Sign In →
                </Link>
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleGoogleSignIn}
              disabled={isLoading || isGoogleLoading}
              className="w-full"
            >
              {isGoogleLoading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Redirecting to Google…</span>
                </>
              ) : (
                <>
                  <GoogleMark />
                  <span>Continue with Google</span>
                </>
              )}
            </Button>

            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                or use email
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="signup-name"
                  className="block text-xs font-medium text-muted-foreground uppercase tracking-wider"
                >
                  Full Name
                </label>
                <input
                  id="signup-name"
                  name="name"
                  autoComplete="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Claude Shannon"
                  className="w-full rounded-machined border border-input bg-secondary/50 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="signup-email"
                  className="block text-xs font-medium text-muted-foreground uppercase tracking-wider"
                >
                  Email Address
                </label>
                <input
                  id="signup-email"
                  name="email"
                  autoComplete="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="shannon@bell-labs.com"
                  className="w-full rounded-machined border border-input bg-secondary/50 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="signup-password"
                  className="block text-xs font-medium text-muted-foreground uppercase tracking-wider"
                >
                  Password (min. 8 characters)
                </label>
                <input
                  id="signup-password"
                  name="password"
                  autoComplete="new-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-machined border border-input bg-secondary/50 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
                />
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isLoading || isGoogleLoading}
                className="w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Creating Account…</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="size-4" />
                    <span>Create Neon Auth Account</span>
                  </>
                )}
              </Button>
            </form>

            <div className="border-t border-border pt-4 flex flex-col gap-3 text-xs text-muted-foreground">
              <div className="flex items-center justify-between">
                <span>Already have an account?</span>
                <Link
                  to="/sign-in"
                  className="text-brand hover:underline inline-flex items-center gap-1 font-semibold"
                >
                  <span>Sign in</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>

              {import.meta.env.DEV && (
                <div className="pt-1 text-center">
                  <Link
                    to="/"
                    search={{ preview: 'true', page: 'overview' }}
                    className="text-muted-foreground hover:text-foreground transition-colors underline"
                  >
                    Explore workspace in preview mode
                  </Link>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
