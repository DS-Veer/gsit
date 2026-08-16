import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, FileText, Loader2, Upload, X } from "lucide-react";
import { renderFirstPageThumbnail } from "@/lib/pdfThumbnail";
import { newspaperService } from "@/lib/newspapers";
import { Newspaper } from "@/types/newspaper";
import { useToast } from "@/hooks/use-toast";

const MAX_SIZE = 100 * 1024 * 1024; // 100MB

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: string;
  onSaved: (newspaper: Newspaper) => void;
}

export function AddNewspaperDialog({ open, onOpenChange, defaultDate, onSaved }: Props) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState(defaultDate || format(new Date(), "yyyy-MM-dd"));
  const [file, setFile] = useState<File | null>(null);
  const [thumb, setThumb] = useState<{ blob: Blob; dataUrl: string } | null>(null);
  const [rendering, setRendering] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<Newspaper | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setDate(defaultDate || format(new Date(), "yyyy-MM-dd"));
      setFile(null);
      setThumb(null);
      setError(null);
      setDuplicate(null);
      setProgress(0);
      setUploading(false);
    }
  }, [open, defaultDate]);

  useEffect(() => {
    if (!open || !date) return;
    let active = true;
    newspaperService.getByDate(date).then((existing) => {
      if (active) setDuplicate(existing);
    });
    return () => {
      active = false;
    };
  }, [open, date]);

  const handleFile = async (selected: File | undefined) => {
    setError(null);
    if (!selected) return;
    if (selected.type !== "application/pdf" && !selected.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are allowed.");
      return;
    }
    if (selected.size > MAX_SIZE) {
      setError("File is too large. Maximum size is 100MB.");
      return;
    }
    setFile(selected);
    if (!name) setName(selected.name.replace(/\.pdf$/i, ""));
    setRendering(true);
    const result = await renderFirstPageThumbnail(selected);
    setThumb(result);
    setRendering(false);
  };

  const handleSave = async () => {
    setError(null);
    if (!name.trim()) return setError("Please enter a newspaper name.");
    if (!date) return setError("Please choose a date.");
    if (!file) return setError("Please select a PDF file.");

    setUploading(true);
    setProgress(5);
    const { newspaper, error: uploadError } = await newspaperService.upload({
      name: name.trim(),
      date,
      file,
      thumbnail: thumb?.blob ?? null,
      replace: !!duplicate,
      onProgress: setProgress,
    });
    setUploading(false);

    if (uploadError || !newspaper) {
      setError(uploadError || "Upload failed. Please try again.");
      return;
    }
    toast({
      title: duplicate ? "Newspaper replaced" : "Newspaper uploaded",
      description: `${newspaper.name} — ${format(new Date(newspaper.date + "T00:00:00"), "d MMM yyyy")}`,
    });
    onSaved(newspaper);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !uploading && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Newspaper</DialogTitle>
          <DialogDescription>
            Upload a newspaper PDF. The date links it to articles from the same day.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="np-name">Newspaper name</Label>
            <Input
              id="np-name"
              placeholder="e.g. The Hindu"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={uploading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="np-date">Date</Label>
            <Input
              id="np-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={uploading}
            />
          </div>

          {duplicate && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                A newspaper already exists for this date: <strong>{duplicate.name}</strong>. Saving
                will replace it.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label>PDF file</Label>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            {!file ? (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="w-full rounded-md border border-dashed border-border bg-muted/30 p-6 text-center transition-colors hover:bg-muted/60"
              >
                <Upload className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">Click to select a PDF</p>
                <p className="text-xs text-muted-foreground">Maximum 100MB</p>
              </button>
            ) : (
              <div className="flex gap-3 rounded-md border border-border p-3">
                <div className="flex h-24 w-[70px] shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-muted">
                  {rendering ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : thumb ? (
                    <img src={thumb.dataUrl} alt="First page preview" className="h-full w-full object-cover" />
                  ) : (
                    <FileText className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  {!uploading && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 h-7 gap-1 px-2 text-muted-foreground"
                      onClick={() => {
                        setFile(null);
                        setThumb(null);
                        if (inputRef.current) inputRef.current.value = "";
                      }}
                    >
                      <X className="h-3.5 w-3.5" /> Remove
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          {uploading && (
            <div className="space-y-2">
              <Progress value={progress} />
              <p className="text-xs text-muted-foreground">Uploading… {progress}%</p>
            </div>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={uploading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={uploading || rendering}>
            {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {duplicate ? "Replace newspaper" : "Upload newspaper"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
