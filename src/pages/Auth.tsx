import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, LogIn, AlertCircle } from "lucide-react";

function isSafeRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || (parsed.protocol === "http:" && parsed.hostname === "localhost");
  } catch {
    return false;
  }
}

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setOauthNotice(null);
    setLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate("/");
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!isSupabaseConfigured) {
          toast({
            title: "Account created locally",
            description: "Signed in using local browser storage (Supabase is not configured).",
          });
          navigate("/");
        } else {
          toast({
            title: "Check your email",
            description: "We sent you a verification link to confirm your account.",
          });
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Authentication failed.";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "google" | "apple") => {
    const label = provider[0].toUpperCase() + provider.slice(1);
    setOauthNotice(null);
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: window.location.origin,
          skipBrowserRedirect: true,
        },
      });
      if (error) {
        setOauthNotice(error.message);
        toast({ title: "Sign-in unavailable", description: error.message, variant: "destructive" });
        return;
      }
      if (!data?.url || !isSafeRedirectUrl(data.url)) {
        const message = `${label} sign-in URL could not be generated. Check your Supabase Auth configuration.`;
        setOauthNotice(message);
        toast({ title: "Error", description: message, variant: "destructive" });
        return;
      }

      // Check Supabase's authorize endpoint before leaving the page so missing OAuth
      // credentials show an inline message instead of a raw JSON error page.
      try {
        const probe = await fetch(data.url, { redirect: "manual" });
        if (probe.type !== "opaqueredirect" && !probe.ok) {
          const payload = (await probe.json().catch(() => null)) as { msg?: string; message?: string } | null;
          const serverMsg = payload?.msg || payload?.message || `Supabase returned HTTP ${probe.status}.`;
          const friendly = /missing oauth secret|unsupported provider/i.test(serverMsg)
            ? `${label} OAuth is enabled in Supabase, but its Client ID and Client Secret are missing (Lovable previously managed them). Add your ${label} OAuth credentials in Supabase Dashboard → Authentication → Providers → ${label}, and add ${window.location.origin} under URL Configuration → Redirect URLs.`
            : serverMsg;
          setOauthNotice(friendly);
          toast({ title: `${label} sign-in needs setup`, description: serverMsg, variant: "destructive" });
          return;
        }
      } catch {
        // Ignore CORS/network errors from the preflight check and proceed to the redirect.
      }

      try {
        if (window.top && window.top !== window.self) {
          window.top.location.href = data.url;
          return;
        }
      } catch {
        // Frame navigation blocked — fall through to same-frame navigation.
      }
      window.location.assign(data.url);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "OAuth sign-in failed.";
      setOauthNotice(message);
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md shadow-lg border-border">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="text-2xl font-bold text-foreground">
            {isLogin ? "Welcome back" : "Create account"}
          </CardTitle>
          <CardDescription>
            {isLogin
              ? "Sign in to access your UPSC article library"
              : "Sign up to start building your knowledge base"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {oauthNotice && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs leading-relaxed">
                {oauthNotice}
              </AlertDescription>
            </Alert>
          )}
          {/* OAuth Buttons */}
          <div className="grid gap-3">
            <Button
              variant="outline"
              className="w-full h-11"
              onClick={() => handleOAuth("google")}
              disabled={loading}
            >
              <svg className="mr-2 h-5 w-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </Button>
            <Button
              variant="outline"
              className="w-full h-11"
              onClick={() => handleOAuth("apple")}
              disabled={loading}
            >
              <svg className="mr-2 h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
              </svg>
              Continue with Apple
            </Button>
          </div>

          <div className="relative">
            <Separator />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-3 text-xs text-muted-foreground">
              or
            </span>
          </div>

          {/* Email Form */}
          <form onSubmit={handleEmailAuth} className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-11"
                required
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 h-11"
                minLength={6}
                required
              />
            </div>
            <Button type="submit" className="w-full h-11" disabled={loading}>
              <LogIn className="mr-2 h-4 w-4" />
              {isLogin ? "Sign in" : "Sign up"}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-primary font-medium hover:underline"
            >
              {isLogin ? "Sign up" : "Sign in"}
            </button>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
