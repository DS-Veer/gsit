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
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-4">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Add New Article</h1>
          <p className="text-muted-foreground">Systematically document your newspaper reading</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="date">Date *</Label>
                <Input id="date" type="date" {...register("date")} />
                {errors.date && <p className="text-sm text-destructive">{errors.date.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="source">Source *</Label>
                <Input id="source" placeholder="e.g., The Hindu, Indian Express" {...register("source")} />
                {errors.source && <p className="text-sm text-destructive">{errors.source.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Title / Topic *</Label>
              <Input id="title" placeholder="Headline or main theme" {...register("title")} />
              {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="summary">One-line Summary *</Label>
              <Textarea
                id="summary"
                placeholder="Core summary of the article"
                rows={2}
                {...register("summary")}
              />
              {errors.summary && <p className="text-sm text-destructive">{errors.summary.message}</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>GS Paper Mapping *</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {GS_PAPERS.map((paper) => (
                <div key={paper} className="flex items-center space-x-2">
                  <Checkbox
                    id={paper}
                    checked={selectedGsPapers.includes(paper)}
                    onCheckedChange={() => toggleArrayField("gsPapers", paper)}
                  />
                  <Label htmlFor={paper} className="cursor-pointer font-medium">
                    {paper}
                  </Label>
                </div>
              ))}
            </div>
            {errors.gsPapers && <p className="text-sm text-destructive mt-2">{errors.gsPapers.message}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Static Syllabus Mapping</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {STATIC_TOPICS.map((topic) => (
                <div key={topic} className="flex items-center space-x-2">
                  <Checkbox
                    id={topic}
                    checked={selectedStaticTopics.includes(topic)}
                    onCheckedChange={() => toggleArrayField("staticTopics", topic)}
                  />
                  <Label htmlFor={topic} className="cursor-pointer text-sm">
                    {topic}
                  </Label>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Analysis & Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="detailedAnalysis">Detailed Analysis</Label>
              <Textarea
                id="detailedAnalysis"
                placeholder="Causes, implications, way forward..."
                rows={6}
                {...register("detailedAnalysis")}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="conceptExplanation">Concept Explanation</Label>
              <Textarea
                id="conceptExplanation"
                placeholder="Explain key terms and concepts"
                rows={4}
                {...register("conceptExplanation")}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="prelimsPointers">Prelims Pointers</Label>
              <Textarea
                id="prelimsPointers"
                placeholder="Factual notes, data, schemes"
                rows={4}
                {...register("prelimsPointers")}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tags & Rating</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <Label>Tags / Keywords</Label>
              <div className="flex flex-wrap gap-2">
                {COMMON_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleArrayField("tags", tag)}
                    className={`px-3 py-1 rounded-full text-sm transition-colors ${
                      selectedTags.includes(tag)
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Relevance Rating</Label>
                <span className="text-2xl font-bold text-primary">{relevanceRating}</span>
              </div>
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
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Low</span>
                <span>Medium</span>
                <span>High</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-4">
          <Button type="submit" size="lg" disabled={isSubmitting} className="flex-1 gap-2">
            <Save className="h-4 w-4" />
            Save Article
          </Button>
          <Link to="/" className="flex-1">
            <Button type="button" variant="outline" size="lg" className="w-full">
              Cancel
            </Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
