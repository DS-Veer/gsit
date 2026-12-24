import { useCallback, useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Copy, KeyRound, Loader2, Plug, Trash2 } from "lucide-react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { MCP_TOOL_DEFINITIONS } from "@/lib/article-mcp-shared";

interface TokenMeta {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export function McpConnectDialog() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [tokens, setTokens] = useState<TokenMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState("");
  const [newToken, setNewToken] = useState<string | null>(null);

  const mcpUrl = typeof window !== "undefined" ? `${window.location.origin}/mcp` : "/mcp";

  const loadTokens = useCallback(async () => {
    if (isSupabaseConfigured) return;
    setLoading(true);
    try {
      const res = await fetch("/api/mcp/tokens", {
        credentials: "include",
        headers: { "X-Requested-With": "fetch" },
      });
      if (!res.ok) return;
      const json = (await res.json()) as { tokens?: TokenMeta[] };
      setTokens(json.tokens ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setNewToken(null);
      loadTokens();
    }
  }, [open, loadTokens]);

  const copyText = async (value: string, description: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: "Copied", description });
    } catch {
      toast({ title: "Could not copy", variant: "destructive" });
    }
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/mcp/tokens", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "fetch",
        },
        body: JSON.stringify({ label: label.trim() || "MCP Client" }),
      });
      const json = (await res.json()) as { token?: string; meta?: TokenMeta; error?: string };
      if (!res.ok || !json.token || !json.meta) {
        toast({ title: "Error", description: json.error || "Could not create token.", variant: "destructive" });
        return;
      }
      setNewToken(json.token);
      setTokens((prev) => [json.meta!, ...prev]);
      setLabel("");
      toast({ title: "Token created", description: "Copy it now — it will not be shown again." });
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    const res = await fetch(`/api/mcp/tokens/${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "include",
      headers: { "X-Requested-With": "fetch" },
    });
    if (res.ok) {
      setTokens((prev) => prev.filter((t) => t.id !== id));
      toast({ title: "Token revoked" });
    } else {
      toast({ title: "Could not revoke token", variant: "destructive" });
    }
  };

  const copySupabaseToken = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      toast({ title: "Not signed in", description: "Sign in to copy your access token.", variant: "destructive" });
      return;
    }
    await copyText(session.access_token, "Supabase access token copied");
  };

  const tokenPlaceholder = isSupabaseConfigured ? "<YOUR_SUPABASE_ACCESS_TOKEN>" : "<YOUR_MCP_TOKEN>";
  const configSnippet = JSON.stringify(
    {
      mcpServers: {
        "upsc-cakm": {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${newToken || tokenPlaceholder}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground">
          <Plug className="h-4 w-4" />
          <span className="hidden lg:inline">MCP</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-primary" />
            MCP Access
          </DialogTitle>
          <DialogDescription>
            Connect MCP clients or browser WebMCP agents to read and write your articles.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          <div className="space-y-2">
            <Label>Endpoint URL</Label>
            <div className="flex gap-2">
              <Input readOnly value={mcpUrl} className="font-mono text-xs" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => copyText(mcpUrl, "MCP endpoint URL copied")}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Available Tools</Label>
            <div className="flex flex-wrap gap-1.5">
              {MCP_TOOL_DEFINITIONS.map((tool) => (
                <Badge key={tool.name} variant="secondary" className="font-mono text-xs">
                  {tool.name}
                </Badge>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Browser WebMCP tools are registered automatically while signed in. Updates and deletes enforce the 24-hour change window.
            </p>
          </div>

          {isSupabaseConfigured ? (
            <div className="rounded-md border border-border bg-muted/40 p-3 space-y-2 text-sm text-muted-foreground">
              <p>
                Supabase is connected. Authenticate requests to{" "}
                <code className="font-mono text-xs">/mcp</code> using your Supabase access token in
                the <code className="font-mono text-xs">Authorization: Bearer</code> header. All
                reads and writes respect your account&apos;s Row Level Security policies.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={copySupabaseToken}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy current access token
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Label className="flex items-center gap-1.5">
                <KeyRound className="h-4 w-4" />
                Personal Access Tokens
              </Label>

              <form onSubmit={handleCreateToken} className="flex gap-2">
                <Input
                  placeholder="Token label (e.g. Claude Desktop)"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  maxLength={60}
                />
                <Button type="submit" disabled={creating} className="shrink-0">
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Generate"}
                </Button>
              </form>

              {newToken && (
                <div className="rounded-md border border-primary/40 bg-primary/5 p-3 space-y-2">
                  <p className="text-xs font-medium text-primary">
                    Copy this token now. It is stored hashed and will not be shown again.
                  </p>
                  <div className="flex gap-2">
                    <Input readOnly value={newToken} className="font-mono text-xs bg-background" />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => copyText(newToken, "MCP bearer token copied")}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {loading ? (
                <div className="flex items-center justify-center py-4 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : tokens.length > 0 ? (
                <div className="space-y-2">
                  {tokens.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{t.label}</p>
                        <p className="text-xs text-muted-foreground font-mono">
                          {t.prefix}••••••••
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => handleRevoke(t.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No personal tokens created yet.</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Client Config Snippet</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 text-xs"
                onClick={() => copyText(configSnippet, "MCP config snippet copied")}
              >
                <Copy className="h-3 w-3" />
                Copy JSON
              </Button>
            </div>
            <pre className="rounded-md border border-border bg-muted p-3 text-xs font-mono overflow-x-auto">
              {configSnippet}
            </pre>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
