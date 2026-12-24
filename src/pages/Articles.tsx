import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { storageService } from "@/lib/storage";
import { Article, GS_PAPERS, STATIC_TOPICS } from "@/types/article";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Search, Calendar, BookOpen, Star, Filter, Trash2, Sparkles, CalendarIcon, ChevronDown, Newspaper } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

export default function Articles() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [articles, setArticles] = useState<Article[]>([]);
  const [filteredArticles, setFilteredArticles] = useState<Article[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGsPaper, setSelectedGsPaper] = useState<string>("all");
  const [selectedTopic, setSelectedTopic] = useState<string>("all");
  const [selectedSource, setSelectedSource] = useState<string>("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [minRating, setMinRating] = useState<string>("0");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [sortBy, setSortBy] = useState<string>("newest");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const uniqueSources = useMemo(
    () => Array.from(new Set(articles.map((a) => a.source).filter(Boolean))).sort(),
    [articles]
  );
  const uniqueTags = useMemo(
    () => Array.from(new Set(articles.flatMap((a) => a.tags).filter(Boolean))).sort(),
    [articles]
  );

  useEffect(() => {
    const load = () =>
      storageService.getArticles().then((data) => {
        setArticles(data);
        setFilteredArticles(data);
      });
    load();
    return storageService.subscribeArticlesChanged(load);
  }, []);

  useEffect(() => {
    let filtered = articles;

    if (searchQuery) {
      filtered = filtered.filter(
        (article) =>
          article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          article.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
          article.source.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedGsPaper !== "all") {
      filtered = filtered.filter((article) => article.gsPapers.includes(selectedGsPaper as any));
    }

    if (selectedTopic !== "all") {
      filtered = filtered.filter((article) => article.staticTopics.includes(selectedTopic));
    }

    if (selectedSource !== "all") {
      filtered = filtered.filter((article) => article.source === selectedSource);
    }

    if (selectedTag !== "all") {
      filtered = filtered.filter((article) => article.tags.includes(selectedTag));
    }

    const minR = parseInt(minRating, 10);
    if (minR > 0) {
      filtered = filtered.filter((article) => article.relevanceRating >= minR);
    }

    if (dateRange?.from) {
      const from = new Date(dateRange.from);
      from.setHours(0, 0, 0, 0);
      filtered = filtered.filter((a) => new Date(a.date) >= from);
    }
    if (dateRange?.to) {
      const to = new Date(dateRange.to);
      to.setHours(23, 59, 59, 999);
      filtered = filtered.filter((a) => new Date(a.date) <= to);
    }

    const sorted = [...filtered];
    switch (sortBy) {
      case "oldest":
        sorted.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        break;
      case "rating-high":
        sorted.sort((a, b) => b.relevanceRating - a.relevanceRating);
        break;
      case "rating-low":
        sorted.sort((a, b) => a.relevanceRating - b.relevanceRating);
        break;
      case "title":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        sorted.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    setFilteredArticles(sorted);
  }, [searchQuery, selectedGsPaper, selectedTopic, selectedSource, selectedTag, minRating, dateRange, sortBy, articles]);

  const hasActiveFilters =
    !!searchQuery ||
    selectedGsPaper !== "all" ||
    selectedTopic !== "all" ||
    selectedSource !== "all" ||
    selectedTag !== "all" ||
    minRating !== "0" ||
    !!dateRange?.from;

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedGsPaper("all");
    setSelectedTopic("all");
    setSelectedSource("all");
    setSelectedTag("all");
    setMinRating("0");
    setDateRange(undefined);
    setSortBy("newest");
  };

  const handleDelete = async (id: string, title: string) => {
    if (window.confirm(`Delete "${title}"?`)) {
      const success = await storageService.deleteArticle(id);
      if (success) {
        setArticles((prev) => prev.filter((a) => a.id !== id));
        toast({ title: "Article deleted", description: title });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Articles Library</h1>
        <p className="text-muted-foreground mt-1">Browse and search your collected articles</p>
      </div>

      <Card className="border-border shadow-sm">
        <CardContent className="p-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-10"
              />
            </div>

            <Select value={selectedGsPaper} onValueChange={setSelectedGsPaper}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="All GS Papers" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All GS Papers</SelectItem>
                {GS_PAPERS.map((paper) => (
                  <SelectItem key={paper} value={paper}>
                    {paper}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedTopic} onValueChange={setSelectedTopic}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="All Topics" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Topics</SelectItem>
                {STATIC_TOPICS.map((topic) => (
                  <SelectItem key={topic} value={topic}>
                    {topic}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAdvanced((s) => !s)}
              className="gap-2"
            >
              <Filter className="h-4 w-4" />
              Advanced filters
              <ChevronDown className={cn("h-4 w-4 transition-transform", showAdvanced && "rotate-180")} />
            </Button>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="h-9 w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="rating-high">Highest rating</SelectItem>
                <SelectItem value="rating-low">Lowest rating</SelectItem>
                <SelectItem value="title">Title (A–Z)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {showAdvanced && (
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4 pt-4 border-t border-border">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "h-10 justify-start text-left font-normal",
                      !dateRange?.from && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateRange?.from ? (
                      dateRange.to ? (
                        <>
                          {format(dateRange.from, "LLL d, y")} – {format(dateRange.to, "LLL d, y")}
                        </>
                      ) : (
                        format(dateRange.from, "LLL d, y")
                      )
                    ) : (
                      <span>Date range</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="range"
                    selected={dateRange}
                    onSelect={setDateRange}
                    numberOfMonths={2}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>

              <Select value={selectedSource} onValueChange={setSelectedSource}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="All Sources" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sources</SelectItem>
                  {uniqueSources.map((source) => (
                    <SelectItem key={source} value={source}>
                      {source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedTag} onValueChange={setSelectedTag}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="All Tags" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tags</SelectItem>
                  {uniqueTags.map((tag) => (
                    <SelectItem key={tag} value={tag}>
                      {tag}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={minRating} onValueChange={setMinRating}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Min Rating" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Any rating</SelectItem>
                  <SelectItem value="1">★ 1+</SelectItem>
                  <SelectItem value="2">★ 2+</SelectItem>
                  <SelectItem value="3">★ 3+</SelectItem>
                  <SelectItem value="4">★ 4+</SelectItem>
                  <SelectItem value="5">★ 5 only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {hasActiveFilters && (
            <div className="mt-4 flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {filteredArticles.length} article{filteredArticles.length !== 1 ? "s" : ""} found
              </span>
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4">
        {filteredArticles.length > 0 ? (
          filteredArticles.map((article) => {
            const isExpanded = expandedId === article.id;
            return (
              <Card key={article.id} className="border-border shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <h3 className="text-xl font-semibold leading-tight">{article.title}</h3>
                        <p className="text-muted-foreground">{article.summary}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 bg-accent/10 px-2 py-1 rounded-md">
                          <Star className="h-4 w-4 text-accent" />
                          <span className="font-semibold">{article.relevanceRating}</span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            const prompt = `Explain this news headline in the context of UPSC preparation: "${article.title}"`;
                            window.open(
                              `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`,
                              "_blank",
                              "noopener,noreferrer"
                            );
                          }}
                          title="Ask ChatGPT about this headline"
                        >
                          <Sparkles className="h-4 w-4" />
                          <span className="hidden sm:inline">Ask ChatGPT</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/newspapers?date=${encodeURIComponent(article.date.slice(0, 10))}`);
                          }}
                          title="Open the newspaper for this date"
                        >
                          <Newspaper className="h-4 w-4" />
                          <span className="hidden sm:inline">View Newspaper</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(article.id, article.title);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4" />
                        <span>{article.source}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        <span>{new Date(article.date).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {article.gsPapers.map((paper) => (
                        <Badge key={paper} className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/20">
                          {paper}
                        </Badge>
                      ))}
                      {article.staticTopics.slice(0, 3).map((topic) => (
                        <Badge key={topic} variant="secondary">
                          {topic}
                        </Badge>
                      ))}
                      {article.staticTopics.length > 3 && (
                        <Badge variant="outline">+{article.staticTopics.length - 3} more</Badge>
                      )}
                    </div>

                    {isExpanded && (
                      <div className="space-y-4 pt-4 border-t border-border">
                        {article.detailedAnalysis && (
                          <div>
                            <h4 className="font-semibold mb-2">Detailed Analysis</h4>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {article.detailedAnalysis}
                            </p>
                          </div>
                        )}
                        {article.conceptExplanation && (
                          <div>
                            <h4 className="font-semibold mb-2">Concept Explanation</h4>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {article.conceptExplanation}
                            </p>
                          </div>
                        )}
                        {article.prelimsPointers && (
                          <div>
                            <h4 className="font-semibold mb-2">Prelims Pointers</h4>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {article.prelimsPointers}
                            </p>
                          </div>
                        )}
                        {article.tags.length > 0 && (
                          <div>
                            <h4 className="font-semibold mb-2">Tags</h4>
                            <div className="flex flex-wrap gap-2">
                              {article.tags.map((tag) => (
                                <Badge key={tag} variant="outline">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setExpandedId(isExpanded ? null : article.id)}
                      className="w-full"
                    >
                      {isExpanded ? "Show Less" : "Show More"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card className="border-border shadow-sm">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <BookOpen className="h-16 w-16 text-muted-foreground mb-4 opacity-20" />
              <h3 className="text-xl font-semibold mb-2">No articles found</h3>
              <p className="text-muted-foreground">
                {searchQuery || selectedGsPaper !== "all" || selectedTopic !== "all"
                  ? "Try adjusting your filters"
                  : "Start adding articles to build your knowledge base"}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}