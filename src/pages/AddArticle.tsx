import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { storageService } from "@/lib/storage";
import { GS_PAPERS, STATIC_TOPICS, COMMON_TAGS, GSPaper } from "@/types/article";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Save, FileText, Tag, BookOpen, Star, Plus, X } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import JsonImportDialog, { type JsonArticleData } from "@/components/JsonImportDialog";

const articleSchema = z.object({
  date: z.string().min(1, "Date is required"),
  source: z.string().min(1, "Source is required"),
  title: z.string().min(1, "Title is required"),
  summary: z.string().min(1, "Summary is required"),
  gsPapers: z.array(z.string()).min(1, "Select at least one GS Paper"),
  staticTopics: z.array(z.string()),
  analysis: z.string(),
  conceptExplanation: z.string(),
  prelimsPointers: z.string(),
  tags: z.array(z.string()),
  relevance: z.number().min(1).max(5),
});

type ArticleFormData = z.infer<typeof articleSchema>;

export default function AddArticle() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [customTags, setCustomTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [isAddingTag, setIsAddingTag] = useState(false);

  // Merge common + custom tags, selected first
  const getAllTags = () => {
    const selectedTags = form.getValues("tags") || [];
    const allUnique = [...new Set([...COMMON_TAGS, ...customTags])];
    const selected = allUnique.filter(t => selectedTags.includes(t));
    const unselected = allUnique.filter(t => !selectedTags.includes(t));
    return [...selected, ...unselected];
  };

  const addCustomTag = () => {
    const tag = newTagInput.trim();
    if (tag && !COMMON_TAGS.includes(tag) && !customTags.includes(tag)) {
      setCustomTags(prev => [...prev, tag]);
      const current = form.getValues("tags") || [];
      form.setValue("tags", [...current, tag]);
    } else if (tag && (COMMON_TAGS.includes(tag) || customTags.includes(tag))) {
      const current = form.getValues("tags") || [];
      if (!current.includes(tag)) {
        form.setValue("tags", [...current, tag]);
      }
    }
    setNewTagInput("");
    setIsAddingTag(false);
  };

  const form = useForm<ArticleFormData>({
    resolver: zodResolver(articleSchema),
    defaultValues: {
      date: new Date().toISOString().split("T")[0],
      source: "",
      title: "",
      summary: "",
      gsPapers: [],
      staticTopics: [],
      analysis: "",
      conceptExplanation: "",
      prelimsPointers: "",
      tags: [],
      relevance: 3,
    },
  });

  const onSubmit = async (data: ArticleFormData) => {
    try {
      const articleData = {
        date: data.date,
        source: data.source,
        title: data.title,
        summary: data.summary,
        gsPapers: data.gsPapers as GSPaper[],
        staticTopics: data.staticTopics,
        detailedAnalysis: data.analysis || "",
        conceptExplanation: data.conceptExplanation || "",
        prelimsPointers: data.prelimsPointers || "",
        tags: data.tags,
        relevanceRating: data.relevance,
      };
      const result = await storageService.addArticle(articleData);
      if (!result) throw new Error("Failed to save");
      toast({
        title: "Success!",
        description: "Article added successfully",
      });
      navigate("/articles");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add article",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Add New Article</h1>
          <p className="text-muted-foreground mt-1">
            Record your daily newspaper analysis
          </p>
        </div>
        <div className="flex items-center gap-2">
          <JsonImportDialog onImport={(data: JsonArticleData) => {
            // Register any custom tags from JSON
            const jsonCustomTags = data.tags.filter(t => !COMMON_TAGS.includes(t));
            setCustomTags(prev => [...new Set([...prev, ...jsonCustomTags])]);
            form.reset({
              date: data.date,
              source: data.source,
              title: data.title,
              summary: data.summary,
              gsPapers: data.gsPapers,
              staticTopics: data.staticTopics,
              analysis: data.analysis,
              conceptExplanation: data.conceptExplanation,
              prelimsPointers: data.prelimsPointers,
              tags: data.tags,
              relevance: data.relevance,
            });
          }} />
          <Link to="/">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                Basic Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date</FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          {...field} 
                          className="h-10"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="source"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Source</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., The Hindu, Indian Express" 
                          {...field} 
                          className="h-10"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title / Topic</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Headline or main theme" 
                        {...field} 
                        className="h-10"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="summary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>One-line Summary</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Core summary of the article" 
                        {...field}
                        className="min-h-[80px] resize-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Tag className="h-5 w-5 text-secondary" />
                Syllabus Mapping
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="gsPapers"
                render={() => (
                  <FormItem>
                    <FormLabel>GS Paper Mapping</FormLabel>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
                      {GS_PAPERS.map((paper) => (
                        <FormField
                          key={paper}
                          control={form.control}
                          name="gsPapers"
                          render={({ field }) => {
                            const isChecked = field.value?.includes(paper);
                            return (
                              <FormItem>
                                <FormControl>
                                  <label
                                    className={cn(
                                      "flex items-center justify-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-all",
                                      isChecked
                                        ? "border-primary bg-primary/10"
                                        : "border-border bg-card hover:border-primary/50"
                                    )}
                                  >
                                    <Checkbox
                                      checked={isChecked}
                                      onCheckedChange={(checked) => {
                                        return checked
                                          ? field.onChange([...field.value, paper])
                                          : field.onChange(
                                              field.value?.filter((value) => value !== paper)
                                            );
                                      }}
                                      className="sr-only"
                                    />
                                    <span className={cn(
                                      "font-medium text-sm",
                                      isChecked ? "text-primary" : "text-foreground"
                                    )}>
                                      {paper}
                                    </span>
                                  </label>
                                </FormControl>
                              </FormItem>
                            );
                          }}
                        />
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="staticTopics"
                render={() => (
                  <FormItem>
                    <FormLabel>Static Syllabus Topics</FormLabel>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2 max-h-[280px] overflow-y-auto p-2 rounded-lg border border-border bg-muted/30">
                      {STATIC_TOPICS.map((topic) => (
                        <FormField
                          key={topic}
                          control={form.control}
                          name="staticTopics"
                          render={({ field }) => {
                            const isChecked = field.value?.includes(topic);
                            return (
                              <FormItem>
                                <FormControl>
                                  <label
                                    className={cn(
                                      "flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-all",
                                      isChecked
                                        ? "border-secondary bg-secondary/10"
                                        : "border-border bg-card hover:border-secondary/50"
                                    )}
                                  >
                                    <Checkbox
                                      checked={isChecked}
                                      onCheckedChange={(checked) => {
                                        return checked
                                          ? field.onChange([...field.value, topic])
                                          : field.onChange(
                                              field.value?.filter((value) => value !== topic)
                                            );
                                      }}
                                    />
                                    <span className="text-sm">{topic}</span>
                                  </label>
                                </FormControl>
                              </FormItem>
                            );
                          }}
                        />
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-accent" />
                Detailed Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="analysis"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Analysis</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Detailed analysis: causes, implications, way forward" 
                        {...field}
                        className="min-h-[120px] resize-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="conceptExplanation"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Concept Explanation</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Explanation of key terms/concepts" 
                        {...field}
                        className="min-h-[100px] resize-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="prelimsPointers"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prelims Pointers</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Factual notes, data, schemes" 
                        {...field}
                        className="min-h-[100px] resize-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Star className="h-5 w-5 text-accent" />
                Tags & Rating
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tags / Keywords</FormLabel>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {getAllTags().map((tag) => {
                        const isChecked = field.value?.includes(tag);
                        const isCustom = !COMMON_TAGS.includes(tag);
                        return (
                          <label
                            key={tag}
                            className={cn(
                              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border-2 cursor-pointer transition-all text-sm",
                              isChecked
                                ? "border-accent bg-accent/10"
                                : "border-border bg-card hover:border-accent/50"
                            )}
                          >
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={(checked) => {
                                return checked
                                  ? field.onChange([...field.value, tag])
                                  : field.onChange(field.value?.filter((v) => v !== tag));
                              }}
                              className="sr-only"
                            />
                            <span className={cn("font-medium", isChecked ? "text-accent" : "text-foreground")}>
                              {tag}
                            </span>
                            {isCustom && !isChecked && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setCustomTags(prev => prev.filter(t => t !== tag));
                                  field.onChange(field.value?.filter((v) => v !== tag));
                                }}
                                className="ml-0.5 text-muted-foreground hover:text-destructive"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </label>
                        );
                      })}

                      {isAddingTag ? (
                        <div className="inline-flex items-center gap-1 border-2 border-accent rounded-full px-2 py-0.5">
                          <input
                            autoFocus
                            value={newTagInput}
                            onChange={(e) => setNewTagInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") { e.preventDefault(); addCustomTag(); }
                              if (e.key === "Escape") { setIsAddingTag(false); setNewTagInput(""); }
                            }}
                            onBlur={() => { if (newTagInput.trim()) addCustomTag(); else setIsAddingTag(false); }}
                            placeholder="Type tag…"
                            className="bg-transparent outline-none text-sm w-24 text-foreground placeholder:text-muted-foreground"
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsAddingTag(true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-2 border-dashed border-border hover:border-accent text-muted-foreground hover:text-accent transition-all text-sm cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Tag
                        </button>
                      )}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="relevance"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between mb-2">
                      <FormLabel>Relevance Rating</FormLabel>
                      <span className="text-2xl font-bold text-primary bg-primary/10 px-3 py-1 rounded-lg">
                        {field.value}
                      </span>
                    </div>
                    <FormControl>
                      <Slider
                        min={1}
                        max={5}
                        step={1}
                        value={[field.value]}
                        onValueChange={(vals) => field.onChange(vals[0])}
                        className="py-4"
                      />
                    </FormControl>
                    <FormDescription className="text-xs">
                      Rate the importance of this topic (1-5)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button 
              type="submit" 
              size="lg" 
              className="flex-1"
            >
              <Save className="mr-2 h-5 w-5" />
              Save Article
            </Button>
            <Link to="/" className="flex-1">
              <Button 
                type="button" 
                variant="outline" 
                size="lg" 
                className="w-full"
              >
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      </Form>
    </div>
  );
}