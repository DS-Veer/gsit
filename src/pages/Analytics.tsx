import { useEffect, useState } from "react";
import { storageService } from "@/lib/storage";
import { Article } from "@/types/article";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { StatCard } from "@/components/StatCard";
import { TrendingUp, BookOpen, Target, Calendar } from "lucide-react";

export default function Analytics() {
  const [articles, setArticles] = useState<Article[]>([]);

  useEffect(() => {
    const load = () => storageService.getArticles().then(setArticles);
    load();
    return storageService.subscribeArticlesChanged(load);
  }, []);

  const gsPaperData = ["GS1", "GS2", "GS3", "GS4"].map((paper) => ({
    name: paper,
    count: articles.filter((a) => a.gsPapers.includes(paper as any)).length,
  }));

  const topicFrequency = articles
    .flatMap((a) => a.staticTopics)
    .reduce((acc, topic) => {
      acc[topic] = (acc[topic] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

  const topTopics = Object.entries(topicFrequency)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([name, count]) => ({ name, count }));

  const tagFrequency = articles
    .flatMap((a) => a.tags)
    .reduce((acc, tag) => {
      acc[tag] = (acc[tag] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

  const topTags = Object.entries(tagFrequency)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }));

  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (29 - i));
    return date.toISOString().split("T")[0];
  });

  const activityData = last30Days.map((date) => ({
    date: new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    count: articles.filter((a) => a.date === date).length,
  }));

  const avgRelevance =
    articles.length > 0
      ? Number((articles.reduce((sum, a) => sum + a.relevanceRating, 0) / articles.length).toFixed(2))
      : 0;

  const uniqueTopics = new Set(articles.flatMap((a) => a.staticTopics)).size;
  const totalPrelimsNotes = articles.filter((a) => a.prelimsPointers).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Analytics Dashboard</h1>
        <p className="text-muted-foreground mt-1">Deep insights into your learning patterns</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Articles"
          value={articles.length}
          icon={BookOpen}
          description="All time"
        />
        <StatCard
          title="Avg Relevance"
          value={avgRelevance}
          icon={TrendingUp}
          description="Out of 5"
        />
        <StatCard
          title="Topics Covered"
          value={uniqueTopics}
          icon={Target}
          description="Unique static topics"
        />
        <StatCard
          title="Prelims Notes"
          value={totalPrelimsNotes}
          icon={Calendar}
          description="Articles with notes"
        />
      </div>

      <Card className="border-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Activity Trend (Last 30 Days)</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={activityData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(210, 15%, 90%)" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="hsl(210, 85%, 45%)" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">GS Paper Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={gsPaperData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(210, 15%, 90%)" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(210, 85%, 45%)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Top 10 Static Topics</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topTopics} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(210, 15%, 90%)" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(170, 60%, 45%)" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Most Used Tags</CardTitle>
        </CardHeader>
        <CardContent>
          {topTags.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {topTags.map((tag) => (
                <div
                  key={tag.name}
                  className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20"
                  style={{
                    fontSize: `${Math.max(0.875, Math.min(1.5, tag.count / 3))}rem`,
                  }}
                >
                  <span className="font-medium">{tag.name}</span>
                  <span className="text-sm text-muted-foreground">({tag.count})</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">No tags data available</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}