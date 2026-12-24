import { supabase } from "@/integrations/supabase/client";
import { Article, GSPaper } from "@/types/article";
import { ARTICLE_CHANGE_WINDOW_MS } from "@/lib/article-change-window";

// Helper to map DB row to Article type
function toArticle(row: any): Article {
  return {
    id: row.id,
    date: row.date,
    source: row.source,
    title: row.title,
    summary: row.summary,
    gsPapers: row.gs_papers as GSPaper[],
    staticTopics: row.static_topics as string[],
    detailedAnalysis: row.detailed_analysis || "",
    conceptExplanation: row.concept_explanation || "",
    prelimsPointers: row.prelims_pointers || "",
    tags: row.tags as string[],
    relevanceRating: row.relevance_rating,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const storageService = {
  getArticles: async (): Promise<Article[]> => {
    const { data, error } = await supabase
      .from("articles")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Error fetching articles:", error);
      return [];
    }
    return (data || []).map(toArticle);
  },

  addArticle: async (
    article: Omit<Article, "id" | "createdAt" | "updatedAt">
  ): Promise<Article | null> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from("articles")
      .insert({
        user_id: user.id,
        date: article.date,
        source: article.source,
        title: article.title,
        summary: article.summary,
        gs_papers: article.gsPapers,
        static_topics: article.staticTopics,
        detailed_analysis: article.detailedAnalysis || null,
        concept_explanation: article.conceptExplanation || null,
        prelims_pointers: article.prelimsPointers || null,
        tags: article.tags,
        relevance_rating: article.relevanceRating,
      })
      .select()
      .single();

    if (error) {
      console.error("Error adding article:", error);
      return null;
    }
    return toArticle(data);
  },

  deleteArticle: async (id: string): Promise<boolean> => {
    const now = new Date().toISOString();
    const cutoff = new Date(Date.now() - ARTICLE_CHANGE_WINDOW_MS).toISOString();
    const { data, error } = await supabase
      .from("articles")
      .delete()
      .eq("id", id)
      .gte("created_at", cutoff)
      .lte("created_at", now)
      .select("id")
      .maybeSingle();
    if (error) {
      console.error("Error deleting article:", error);
      return false;
    }
    return !!data;
  },
};
