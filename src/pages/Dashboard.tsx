import { useEffect, useState } from "react";
import { storageService } from "@/lib/storage";
import { Article } from "@/types/article";
import { StatCard } from "@/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, FileText, TrendingUp, Calendar, Plus, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

export default function Dashboard() {
  const [articles, setArticles] = useState<Article[]>([]);

  useEffect(() => {
    setArticles(storageService.getArticles());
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
      ? (articles.reduce((sum, a) => sum + a.relevanceRating, 0) / articles.length).toFixed(1)
      : "0";

  const gsPaperData = ["GS1", "GS2", "GS3", "GS4"].map((paper) => ({
    name: paper,
    count: articles.filter((a) => a.gsPapers.includes(paper as any)).length,
  }));

  const recentArticles = articles.slice(0, 5);

  const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))"];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Track your current affairs learning journey</p>
        </div>
        <Link to="/add">
          <Button size="lg" className="gap-2">
            <Plus className="h-4 w-4" />
            Add New Article
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Articles"
          value={totalArticles}
          icon={BookOpen}
          description="All time"
          variant="primary"
        />
        <StatCard
          title="This Week"
          value={last7Days}
          icon={Calendar}
          description="Last 7 days"
          variant="secondary"
        />
        <StatCard
          title="Avg Relevance"
          value={avgRelevance}
          icon={TrendingUp}
          description="Out of 5"
          variant="accent"
        />
        <StatCard
          title="Coverage"
          value={`${new Set(articles.flatMap((a) => a.staticTopics)).size}`}
          icon={FileText}
          description="Unique topics"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>GS Paper Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {articles.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={gsPaperData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, count }) => `${name}: ${count}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                  >
                    {gsPaperData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">
                No data available. Add your first article!
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Articles</CardTitle>
          </CardHeader>
          <CardContent>
            {recentArticles.length > 0 ? (
              <div className="space-y-4">
                {recentArticles.map((article) => (
                  <div key={article.id} className="flex items-start gap-4 pb-4 last:pb-0 border-b last:border-0">
                    <div className="flex-1 space-y-1">
                      <p className="font-medium leading-tight line-clamp-1">{article.title}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{article.source}</span>
                        <span>•</span>
                        <span>{new Date(article.date).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {article.gsPapers.map((paper) => (
                        <span
                          key={paper}
                          className="inline-flex items-center rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
                        >
                          {paper}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                <Link to="/articles">
                  <Button variant="ghost" className="w-full gap-2">
                    View All Articles <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="flex h-[300px] flex-col items-center justify-center gap-4 text-center">
                <FileText className="h-12 w-12 text-muted-foreground" />
                <div>
                  <p className="font-medium">No articles yet</p>
                  <p className="text-sm text-muted-foreground">Start by adding your first article</p>
                </div>
                <Link to="/add">
                  <Button className="gap-2">
                    <Plus className="h-4 w-4" />
                    Add Article
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
