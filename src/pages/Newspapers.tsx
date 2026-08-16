import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Newspaper as NewspaperIcon,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { newspaperService } from "@/lib/newspapers";
import { Newspaper } from "@/types/newspaper";
import { AddNewspaperDialog } from "@/components/AddNewspaperDialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

function NewspaperThumb({ path }: { path: string | null }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!path) return;
    newspaperService.getSignedUrl(path).then((u) => active && setUrl(u));
    return () => {
      active = false;
    };
  }, [path]);

  return (
    <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-muted">
      {url ? (
        <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <FileText className="h-4 w-4 text-muted-foreground" />
      )}
    </div>
  );
}

export default function Newspapers() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const dateParam = searchParams.get("date");

  const [newspapers, setNewspapers] = useState<Newspaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(dateParam || "");
  const [selected, setSelected] = useState<Newspaper | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [missingDate, setMissingDate] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await newspaperService.list();
    setNewspapers(data);
    setLoading(false);
    return data;
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Auto-select the newspaper matching ?date=
  useEffect(() => {
    if (loading) return;
    if (!dateParam) return;
    const match = newspapers.find((n) => n.date === dateParam);
    if (match) {
      setMissingDate(null);
      setSelected((prev) => (prev?.id === match.id ? prev : match));
    } else {
      setSelected(null);
      setMissingDate(dateParam);
    }
  }, [dateParam, newspapers, loading]);

  useEffect(() => {
    let active = true;
    if (!selected) {
      setViewerUrl(null);
      return;
    }
    setViewerLoading(true);
    newspaperService.getSignedUrl(selected.filePath).then((url) => {
      if (!active) return;
      setViewerUrl(url);
      setViewerLoading(false);
    });
    return () => {
      active = false;
    };
  }, [selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return newspapers;
    return newspapers.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        n.date.includes(q) ||
        format(new Date(n.date + "T00:00:00"), "d MMM yyyy").toLowerCase().includes(q)
    );
  }, [newspapers, query]);

  const handleSelect = (n: Newspaper) => {
    setMissingDate(null);
    setSelected(n);
    setSearchParams({ date: n.date }, { replace: true });
  };

  const handleDelete = async (n: Newspaper) => {
    if (!window.confirm(`Delete "${n.name}" (${n.date})?`)) return;
    const ok = await newspaperService.remove(n);
    if (ok) {
      setNewspapers((prev) => prev.filter((x) => x.id !== n.id));
      if (selected?.id === n.id) setSelected(null);
      toast({ title: "Newspaper deleted", description: n.name });
    } else {
      toast({ title: "Could not delete newspaper", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Newspaper Archive</h1>
          <p className="text-muted-foreground mt-1">
            Browse stored newspaper PDFs, linked to your articles by date
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Newspaper
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="border-border shadow-sm">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or date…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-10 h-10"
              />
            </div>

            <ScrollArea className="mt-4 h-[calc(100vh-20rem)] min-h-[300px] pr-2">
              {loading ? (
                <div className="flex items-center justify-center py-10 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  {newspapers.length === 0 ? "No newspapers yet." : "No matches found."}
                </div>
              ) : (
                <div className="space-y-2">
                  {filtered.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => handleSelect(n)}
                      className={cn(
                        "group flex w-full items-center gap-3 rounded-md border p-2 text-left transition-colors",
                        selected?.id === n.id
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted/60"
                      )}
                    >
                      <NewspaperThumb path={n.thumbnailPath} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{n.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(n.date + "T00:00:00"), "d MMM yyyy")}
                        </p>
                        {n.fileSize && (
                          <p className="text-xs text-muted-foreground">
                            {(n.fileSize / 1024 / 1024).toFixed(1)} MB
                          </p>
                        )}
                      </div>
                      <span
                        role="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(n);
                        }}
                        className="rounded p-1.5 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="border-border shadow-sm">
          <CardContent className="p-4">
            {selected ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-semibold">{selected.name}</h2>
                    <Badge variant="secondary" className="mt-1">
                      {format(new Date(selected.date + "T00:00:00"), "d MMM yyyy")}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      disabled={!viewerUrl}
                      onClick={() => viewerUrl && window.open(viewerUrl, "_blank", "noopener")}
                    >
                      <ExternalLink className="h-4 w-4" />
                      Fullscreen
                    </Button>
                    <Button variant="outline" size="sm" className="gap-2" disabled={!viewerUrl} asChild>
                      <a href={viewerUrl || "#"} download={`${selected.name}-${selected.date}.pdf`}>
                        <Download className="h-4 w-4" />
                        Download
                      </a>
                    </Button>
                  </div>
                </div>

                <div className="h-[calc(100vh-20rem)] min-h-[420px] overflow-hidden rounded-md border border-border bg-muted">
                  {viewerLoading || !viewerUrl ? (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  ) : (
                    <object
                      key={selected.id}
                      data={viewerUrl}
                      type="application/pdf"
                      className="h-full w-full"
                      aria-label={`${selected.name} PDF`}
                    >
                      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                        <p className="text-sm text-muted-foreground">
                          Your browser can't display this PDF inline.
                        </p>
                        <Button asChild size="sm">
                          <a href={viewerUrl} target="_blank" rel="noopener noreferrer">
                            Open PDF in new tab
                          </a>
                        </Button>
                      </div>
                    </object>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-[calc(100vh-16rem)] min-h-[420px] flex-col items-center justify-center gap-3 text-center">
                <NewspaperIcon className="h-10 w-10 text-muted-foreground" />
                {missingDate ? (
                  <>
                    <p className="font-medium">Newspaper not available for this date</p>
                    <p className="text-sm text-muted-foreground">
                      Nothing stored for{" "}
                      {format(new Date(missingDate + "T00:00:00"), "d MMM yyyy")}.
                    </p>
                    <Button className="gap-2" onClick={() => setDialogOpen(true)}>
                      <Plus className="h-4 w-4" />
                      Add newspaper for this date
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="font-medium">Select a newspaper to start reading</p>
                    <p className="text-sm text-muted-foreground">
                      Pick one from the list, or upload a new PDF.
                    </p>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <AddNewspaperDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        defaultDate={missingDate || undefined}
        onSaved={async (saved) => {
          const data = await load();
          const fresh = data.find((n) => n.id === saved.id) || saved;
          setMissingDate(null);
          setSelected(fresh);
          setSearchParams({ date: fresh.date }, { replace: true });
        }}
      />
    </div>
  );
}
