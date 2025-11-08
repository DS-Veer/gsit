import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { storageService } from "@/lib/storage";
import { GS_PAPERS, STATIC_TOPICS, COMMON_TAGS, GSPaper } from "@/types/article";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Save } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const articleSchema = z.object({
  date: z.string().min(1, "Date is required"),
  source: z.string().min(1, "Source is required"),
  title: z.string().min(1, "Title is required"),
  summary: z.string().min(1, "Summary is required"),
  gsPapers: z.array(z.string()).min(1, "Select at least one GS Paper"),
  staticTopics: z.array(z.string()),
  detailedAnalysis: z.string(),
  conceptExplanation: z.string(),
  prelimsPointers: z.string(),
  tags: z.array(z.string()),
  relevanceRating: z.number().min(1).max(5),
});

type ArticleFormData = z.infer<typeof articleSchema>;

export default function AddArticle() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [relevanceRating, setRelevanceRating] = useState(3);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ArticleFormData>({
    resolver: zodResolver(articleSchema),
    defaultValues: {
      date: new Date().toISOString().split("T")[0],
      gsPapers: [],
      staticTopics: [],
      tags: [],
      relevanceRating: 3,
      detailedAnalysis: "",
      conceptExplanation: "",
      prelimsPointers: "",
    },
  });

  const selectedGsPapers = watch("gsPapers");
  const selectedStaticTopics = watch("staticTopics");
  const selectedTags = watch("tags");

  const toggleArrayField = (field: "gsPapers" | "staticTopics" | "tags", value: string) => {
    const current = watch(field);
    const updated = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    setValue(field, updated);
  };

  const onSubmit = async (data: ArticleFormData) => {
    try {
      const articleData = {
        date: data.date,
        source: data.source,
        title: data.title,
        summary: data.summary,
        gsPapers: data.gsPapers as GSPaper[],
        staticTopics: data.staticTopics,
        detailedAnalysis: data.detailedAnalysis || "",
        conceptExplanation: data.conceptExplanation || "",
        prelimsPointers: data.prelimsPointers || "",
        tags: data.tags,
        relevanceRating: data.relevanceRating,
      };
      storageService.addArticle(articleData);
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
    <div className="space-y-8 max-w-5xl mx-auto animate-slide-up">
      <div className="relative backdrop-blur-xl bg-card/40 border border-border/50 rounded-3xl p-8 shadow-2xl">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 rounded-3xl" />
        <div className="relative flex items-center gap-6">
          <Link to="/">
            <Button variant="ghost" size="icon" className="rounded-2xl hover:bg-muted/50 transition-all hover:scale-110">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex-1">
            <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent">
              Add New Article
            </h1>
            <p className="text-muted-foreground mt-2">Systematically document your newspaper reading with modern flair</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card className="backdrop-blur-xl bg-card/40 border-border/50 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent rounded-3xl" />
          <CardHeader className="relative">
            <CardTitle className="text-2xl flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 relative">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3 group">
                <Label htmlFor="date" className="text-base font-medium flex items-center gap-2">
                  Date <span className="text-accent">*</span>
                </Label>
                <Input 
                  id="date" 
                  type="date" 
                  className="rounded-2xl border-border/50 bg-background/50 focus:ring-2 focus:ring-primary/50 transition-all" 
                  {...register("date")} 
                />
                {errors.date && <p className="text-sm text-destructive animate-slide-up">{errors.date.message}</p>}
              </div>

              <div className="space-y-3 group">
                <Label htmlFor="source" className="text-base font-medium flex items-center gap-2">
                  Source <span className="text-accent">*</span>
                </Label>
                <Input 
                  id="source" 
                  placeholder="e.g., The Hindu, Indian Express" 
                  className="rounded-2xl border-border/50 bg-background/50 focus:ring-2 focus:ring-primary/50 transition-all" 
                  {...register("source")} 
                />
                {errors.source && <p className="text-sm text-destructive animate-slide-up">{errors.source.message}</p>}
              </div>
            </div>

            <div className="space-y-3 group">
              <Label htmlFor="title" className="text-base font-medium flex items-center gap-2">
                Title / Topic <span className="text-accent">*</span>
              </Label>
              <Input 
                id="title" 
                placeholder="Headline or main theme" 
                className="rounded-2xl border-border/50 bg-background/50 focus:ring-2 focus:ring-primary/50 transition-all" 
                {...register("title")} 
              />
              {errors.title && <p className="text-sm text-destructive animate-slide-up">{errors.title.message}</p>}
            </div>

            <div className="space-y-3 group">
              <Label htmlFor="summary" className="text-base font-medium flex items-center gap-2">
                One-line Summary <span className="text-accent">*</span>
              </Label>
              <Textarea
                id="summary"
                placeholder="Core summary of the article"
                rows={3}
                className="rounded-2xl border-border/50 bg-background/50 focus:ring-2 focus:ring-primary/50 transition-all resize-none"
                {...register("summary")}
              />
              {errors.summary && <p className="text-sm text-destructive animate-slide-up">{errors.summary.message}</p>}
            </div>
          </CardContent>
        </Card>

        <Card className="backdrop-blur-xl bg-card/40 border-border/50 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]">
          <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-transparent rounded-3xl" />
          <CardHeader className="relative">
            <CardTitle className="text-2xl flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-secondary animate-pulse" />
              GS Paper Mapping <span className="text-accent">*</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="relative">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {GS_PAPERS.map((paper, idx) => (
                <div 
                  key={paper} 
                  className="group relative"
                  style={{ animationDelay: `${idx * 0.05}s` }}
                >
                  <div className={cn(
                    "flex items-center space-x-3 p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer",
                    selectedGsPapers.includes(paper)
                      ? "border-primary bg-primary/10 shadow-lg shadow-primary/20"
                      : "border-border/50 bg-background/30 hover:border-primary/50 hover:bg-muted/30"
                  )}
                  onClick={() => toggleArrayField("gsPapers", paper)}
                  >
                    <Checkbox
                      id={paper}
                      checked={selectedGsPapers.includes(paper)}
                      onCheckedChange={() => toggleArrayField("gsPapers", paper)}
                      className="pointer-events-none"
                    />
                    <Label htmlFor={paper} className="cursor-pointer font-medium text-sm flex-1">
                      {paper}
                    </Label>
                  </div>
                </div>
              ))}
            </div>
            {errors.gsPapers && <p className="text-sm text-destructive mt-4 animate-slide-up">{errors.gsPapers.message}</p>}
          </CardContent>
        </Card>

        <Card className="backdrop-blur-xl bg-card/40 border-border/50 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]">
          <div className="absolute inset-0 bg-gradient-to-br from-accent/5 to-transparent rounded-3xl" />
          <CardHeader className="relative">
            <CardTitle className="text-2xl flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
              Static Syllabus Mapping
            </CardTitle>
          </CardHeader>
          <CardContent className="relative">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {STATIC_TOPICS.map((topic, idx) => (
                <div 
                  key={topic} 
                  className={cn(
                    "flex items-center space-x-3 p-3 rounded-xl border transition-all duration-300 cursor-pointer",
                    selectedStaticTopics.includes(topic)
                      ? "border-accent bg-accent/10 shadow-md"
                      : "border-border/30 bg-background/30 hover:border-accent/50 hover:bg-muted/20"
                  )}
                  onClick={() => toggleArrayField("staticTopics", topic)}
                  style={{ animationDelay: `${idx * 0.02}s` }}
                >
                  <Checkbox
                    id={topic}
                    checked={selectedStaticTopics.includes(topic)}
                    onCheckedChange={() => toggleArrayField("staticTopics", topic)}
                    className="pointer-events-none"
                  />
                  <Label htmlFor={topic} className="cursor-pointer text-sm flex-1">
                    {topic}
                  </Label>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="backdrop-blur-xl bg-card/40 border-border/50 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/5 rounded-3xl" />
          <CardHeader className="relative">
            <CardTitle className="text-2xl flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              Analysis & Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 relative">
            <div className="space-y-3 group">
              <Label htmlFor="detailedAnalysis" className="text-base font-medium">Detailed Analysis</Label>
              <Textarea
                id="detailedAnalysis"
                placeholder="Causes, implications, way forward..."
                rows={6}
                className="rounded-2xl border-border/50 bg-background/50 focus:ring-2 focus:ring-primary/50 transition-all resize-none"
                {...register("detailedAnalysis")}
              />
            </div>

            <div className="space-y-3 group">
              <Label htmlFor="conceptExplanation" className="text-base font-medium">Concept Explanation</Label>
              <Textarea
                id="conceptExplanation"
                placeholder="Explain key terms and concepts"
                rows={4}
                className="rounded-2xl border-border/50 bg-background/50 focus:ring-2 focus:ring-secondary/50 transition-all resize-none"
                {...register("conceptExplanation")}
              />
            </div>

            <div className="space-y-3 group">
              <Label htmlFor="prelimsPointers" className="text-base font-medium">Prelims Pointers</Label>
              <Textarea
                id="prelimsPointers"
                placeholder="Factual notes, data, schemes"
                rows={4}
                className="rounded-2xl border-border/50 bg-background/50 focus:ring-2 focus:ring-accent/50 transition-all resize-none"
                {...register("prelimsPointers")}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="backdrop-blur-xl bg-card/40 border-border/50 rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]">
          <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 via-accent/5 to-transparent rounded-3xl" />
          <CardHeader className="relative">
            <CardTitle className="text-2xl flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-secondary animate-pulse" />
              Tags & Rating
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-8 relative">
            <div className="space-y-4">
              <Label className="text-base font-medium">Tags / Keywords</Label>
              <div className="flex flex-wrap gap-3">
                {COMMON_TAGS.map((tag, idx) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleArrayField("tags", tag)}
                    className={cn(
                      "px-5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-300",
                      selectedTags.includes(tag)
                        ? "bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-primary/30 scale-105"
                        : "bg-muted/50 text-muted-foreground hover:bg-muted hover:scale-105 border border-border/50"
                    )}
                    style={{ animationDelay: `${idx * 0.03}s` }}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">Relevance Rating</Label>
                <div className="relative">
                  <span className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                    {relevanceRating}
                  </span>
                  <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full" />
                </div>
              </div>
              <div className="relative">
                <Slider
                  value={[relevanceRating]}
                  onValueChange={(value) => {
                    setRelevanceRating(value[0]);
                    setValue("relevanceRating", value[0]);
                  }}
                  min={1}
                  max={5}
                  step={1}
                  className="w-full"
                />
              </div>
              <div className="flex justify-between text-sm text-muted-foreground font-medium">
                <span>Low</span>
                <span>Medium</span>
                <span>High</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-6 pt-4">
          <Button 
            type="submit" 
            size="lg" 
            disabled={isSubmitting} 
            className="flex-1 gap-3 h-14 rounded-2xl text-base font-semibold bg-gradient-to-r from-primary via-accent to-secondary hover:shadow-2xl hover:shadow-primary/50 transition-all hover:scale-105"
          >
            <Save className="h-5 w-5" />
            Save Article
          </Button>
          <Link to="/" className="flex-1">
            <Button 
              type="button" 
              variant="outline" 
              size="lg" 
              className="w-full h-14 rounded-2xl text-base font-semibold border-2 hover:bg-muted/50 transition-all hover:scale-105"
            >
              Cancel
            </Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
