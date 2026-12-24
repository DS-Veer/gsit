import { useEffect, useState } from "react";
import { storageService } from "@/lib/storage";
import { Article } from "@/types/article";
import { StatCard } from "@/components/StatCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, FileText, TrendingUp, Calendar, Plus, Target } from "lucide-react";
import { Link } from "react-router-dom";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = ["hsl(210, 85%, 45%)", "hsl(170, 60%, 45%)", "hsl(210, 75%, 60%)", "hsl(170, 50%, 60%)"];

export default function Dashboard() {
  const [articles, setArticles] = useState<Article[]>([]);

  useEffect(() => {
    const load = () => storageService.getArticles().then(setArticles);
    load();
    return storageService.subscribeArticlesChanged(load);
  }, []);

  const totalArticles = articles.length;
  const last7Days = articles.filter((a) => {
    const date = new Date(a.date);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return date >= weekAgo;
  }).length;

  const avgRelevance =
    articles.length > 0
      ? Number((articles.reduce((sum, a) => sum + a.relevanceRating, 0) / articles.length).toFixed(1))
      : 0;

  const uniqueTopics = new Set(articles.flatMap((a) => a.staticTopics));

  const gsPaperData = ["GS1", "GS2", "GS3", "GS4"].map((paper) => ({
    name: paper,
    value: articles.filter((a) => a.gsPapers.includes(paper as any)).length,
  }));

  const recentArticles = articles.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Track your current affairs learning journey
          </p>
        </div>
        <Link to="/add">
          <Button size="lg" className="gap-2">
            <Plus className="h-5 w-5" />
            Add New Article
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Articles"
          value={totalArticles}
          description="All time"
          icon={BookOpen}
          trend={last7Days > 0 ? `+${last7Days} this week` : undefined}
        />
        <StatCard
          title="This Week"
          value={last7Days}
          description="Last 7 days"
          icon={Calendar}
        />
        <StatCard
          title="Avg Relevance"
          value={avgRelevance}
          description="Out of 5"
          icon={TrendingUp}
        />
        <StatCard
          title="Coverage"
          value={uniqueTopics.size}
          description="Unique topics"
          icon={Target}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <div className="p-1.5 rounded bg-primary/10">
                <BookOpen className="h-4 w-4 text-primary" />
              </div>
              GS Paper Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {totalArticles === 0 ? (
              <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
                <BookOpen className="h-12 w-12 mb-4 opacity-20" />
                <p className="text-sm">No data available. Add your first article!</p>
              </div>
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gsPaperData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value, percent }) => 
                        `${name}: ${value} (${(percent * 100).toFixed(0)}%)`
                      }
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {gsPaperData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <div className="p-1.5 rounded bg-secondary/10">
                <FileText className="h-4 w-4 text-secondary" />
              </div>
              Recent Articles
            </CardTitle>
            <CardDescription>Your latest additions</CardDescription>
          </CardHeader>
          <CardContent>
            {recentArticles.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
                <FileText className="h-12 w-12 mb-4 opacity-20" />
                <p className="text-sm mb-2">No articles yet</p>
                <p className="text-xs mb-4">Start by adding your first article</p>
                <Link to="/add">
                  <Button size="sm" className="gap-2">
                    <Plus className="h-4 w-4" />
                    Add Article
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                {recentArticles.map((article) => (
                  <div
                    key={article.id}
                    className="p-3 rounded-md border border-border bg-card hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium mb-1 truncate text-sm">{article.title}</h4>
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                          {article.summary}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {article.gsPapers.map((paper) => (
                            <Badge key={paper} variant="secondary" className="text-xs">
                              {paper}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(article.date).toLocaleDateString()}
                        </span>
                        <Badge variant="outline" className="text-xs whitespace-nowrap">
                          {article.relevanceRating}/5
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}