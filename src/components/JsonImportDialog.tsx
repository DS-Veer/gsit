import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ClipboardPaste, Copy } from "lucide-react";
import * as z from "zod";

const jsonArticleSchema = z.object({
  date: z.string().min(1),
  source: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  gsPapers: z.array(z.enum(["GS1", "GS2", "GS3", "GS4"])).min(1),
  staticTopics: z.array(z.string()).default([]),
  analysis: z.string().default(""),
  conceptExplanation: z.string().default(""),
  prelimsPointers: z.string().default(""),
  tags: z.array(z.string()).default([]),
  relevance: z.number().min(1).max(5).default(3),
});

export type JsonArticleData = z.infer<typeof jsonArticleSchema>;

const EXAMPLE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    date: { type: "string", format: "date", description: "Date in YYYY-MM-DD format" },
    source: { type: "string", minLength: 1 },
    title: { type: "string", minLength: 1 },
    summary: { type: "string", minLength: 1 },
    gsPapers: { type: "array", items: { type: "string", enum: ["GS1", "GS2", "GS3", "GS4"] }, minItems: 1 },
    staticTopics: { type: "array", items: { type: "string", enum: ["Indian History", "Art and Culture", "Geography", "Society and Social Issues", "Constitution and Polity", "Governance", "International Relations", "Internal Security", "Science and Technology", "Economic Development", "Agriculture", "Environment and Biodiversity", "Disaster Management", "Ethics and Integrity"] }, minItems: 1 },
    analysis: { type: "string", minLength: 1 },
    conceptExplanation: { type: "string", minLength: 1 },
    prelimsPointers: { type: "string", minLength: 1 },
    tags: { type: "array", items: { type: "string", minLength: 1 }, minItems: 1 },
    relevance: { type: "integer", minimum: 1, maximum: 5 },
  },
  required: ["date", "source", "title", "summary", "gsPapers", "staticTopics", "analysis", "conceptExplanation", "prelimsPointers", "tags", "relevance"],
};

interface JsonImportDialogProps {
  onImport: (data: JsonArticleData) => void;
}

export default function JsonImportDialog({ onImport }: JsonImportDialogProps) {
  const [jsonInput, setJsonInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  const handleImport = () => {
    setError(null);
    try {
      const parsed = JSON.parse(jsonInput);
      const result = jsonArticleSchema.safeParse(parsed);
      if (!result.success) {
        const issues = result.error.issues.map(i => `${i.path.join(".")}: ${i.message}`).join("\n");
        setError(issues);
        return;
      }
      onImport(result.data);
      setOpen(false);
      setJsonInput("");
      toast({ title: "Imported!", description: "JSON data loaded into the form" });
    } catch {
      setError("Invalid JSON. Please check the format and try again.");
    }
  };

  const copySchema = () => {
    navigator.clipboard.writeText(JSON.stringify(EXAMPLE_SCHEMA, null, 2));
    toast({ title: "Copied!", description: "Schema copied to clipboard" });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setError(null); setJsonInput(""); } }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <ClipboardPaste className="h-4 w-4" />
          Paste JSON
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import Article from JSON</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-foreground">Paste your JSON</p>
              <Button variant="ghost" size="sm" onClick={copySchema} className="gap-1.5 text-xs h-7">
                <Copy className="h-3 w-3" />
                Copy Schema
              </Button>
            </div>
            <Textarea
              value={jsonInput}
              onChange={(e) => { setJsonInput(e.target.value); setError(null); }}
              placeholder={JSON.stringify(EXAMPLE_SCHEMA, null, 2)}
              className="min-h-[280px] font-mono text-sm"
            />
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3">
              <p className="text-sm font-medium text-destructive mb-1">Validation Error</p>
              <pre className="text-xs text-destructive/80 whitespace-pre-wrap">{error}</pre>
            </div>
          )}

          <div className="flex gap-3 justify-end">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={handleImport} disabled={!jsonInput.trim()}>
              Import to Form
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
