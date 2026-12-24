import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { Article, GSPaper } from "@/types/article";
import { ARTICLE_CHANGE_WINDOW_MS } from "@/lib/article-change-window";

const ARTICLES_CHANGED_EVENT = "upsc-cakm:articles-changed";

function emitArticlesChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ARTICLES_CHANGED_EVENT));
  }
}

export function subscribeArticlesChanged(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(ARTICLES_CHANGED_EVENT, handler);
  return () => window.removeEventListener(ARTICLES_CHANGED_EVENT, handler);
}

// Helper to map DB row to Article type
function toArticle(row: Record<string, unknown>): Article {
  return {
    id: String(row.id ?? ""),
    date: String(row.date ?? ""),
    source: String(row.source ?? ""),
    title: String(row.title ?? ""),
    summary: String(row.summary ?? ""),
    gsPapers: (row.gs_papers as GSPaper[]) ?? [],
    staticTopics: (row.static_topics as string[]) ?? [],
    detailedAnalysis: typeof row.detailed_analysis === "string" ? row.detailed_analysis : "",
    conceptExplanation: typeof row.concept_explanation === "string" ? row.concept_explanation : "",
    prelimsPointers: typeof row.prelims_pointers === "string" ? row.prelims_pointers : "",
    tags: (row.tags as string[]) ?? [],
    relevanceRating: typeof row.relevance_rating === "number" ? row.relevance_rating : 3,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

export type ArticleInput = Omit<Article, "id" | "createdAt" | "updatedAt">;
export type ArticlePatch = Partial<ArticleInput>;

export const storageService = {
  subscribeArticlesChanged,

  getArticles: async (): Promise<Article[]> => {
    if (!isSupabaseConfigured) {
      try {
        const res = await fetch("/api/articles", {
          credentials: "include",
          headers: { "X-Requested-With": "fetch" },
        });
        if (!res.ok) return [];
        const json = (await res.json()) as { articles?: Article[] };
        return json.articles ?? [];
      } catch (err) {
        console.error("Error fetching articles:", err);
        return [];
      }
    }

    const { data, error } = await supabase
      .from("articles")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Error fetching articles:", error);
      return [];
    }
    return (data || []).map((row) => toArticle(row as unknown as Record<string, unknown>));
  },

  getArticleById: async (id: string): Promise<Article | null> => {
    if (!isSupabaseConfigured) {
      try {
        const res = await fetch(`/api/articles/${encodeURIComponent(id)}`, {
          credentials: "include",
          headers: { "X-Requested-With": "fetch" },
        });
        if (!res.ok) return null;
        const json = (await res.json()) as { article?: Article };
        return json.article ?? null;
      } catch (err) {
        console.error("Error fetching article:", err);
        return null;
      }
    }

    const { data, error } = await supabase
      .from("articles")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("Error fetching article:", error);
      return null;
    }
    return toArticle(data as unknown as Record<string, unknown>);
  },

  addArticle: async (article: ArticleInput): Promise<Article | null> => {
    if (!isSupabaseConfigured) {
      try {
        const res = await fetch("/api/articles", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "fetch",
          },
          body: JSON.stringify(article),
        });
        if (!res.ok) return null;
        const json = (await res.json()) as { article?: Article };
        if (json.article) emitArticlesChanged();
        return json.article ?? null;
      } catch (err) {
        console.error("Error adding article:", err);
        return null;
      }
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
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
    emitArticlesChanged();
    return toArticle(data as unknown as Record<string, unknown>);
  },

  updateArticle: async (
    id: string,
    patch: ArticlePatch
  ): Promise<{ article?: Article; error?: string }> => {
    if (!isSupabaseConfigured) {
      try {
        const res = await fetch(`/api/articles/${encodeURIComponent(id)}`, {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "fetch",
          },
          body: JSON.stringify(patch),
        });
        const json = (await res.json()) as { article?: Article; error?: string };
        if (!res.ok || !json.article) {
          return { error: json.error || "Failed to update article." };
        }
        emitArticlesChanged();
        return { article: json.article };
      } catch (err) {
        console.error("Error updating article:", err);
        return { error: err instanceof Error ? err.message : "Failed to update article." };
      }
    }

    const now = new Date().toISOString();
    const cutoff = new Date(Date.now() - ARTICLE_CHANGE_WINDOW_MS).toISOString();
    const dbPatch: Record<string, unknown> = {};
    if (patch.date !== undefined) dbPatch.date = patch.date;
    if (patch.source !== undefined) dbPatch.source = patch.source;
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.summary !== undefined) dbPatch.summary = patch.summary;
    if (patch.gsPapers !== undefined) dbPatch.gs_papers = patch.gsPapers;
    if (patch.staticTopics !== undefined) dbPatch.static_topics = patch.staticTopics;
    if (patch.detailedAnalysis !== undefined) dbPatch.detailed_analysis = patch.detailedAnalysis || null;
    if (patch.conceptExplanation !== undefined) dbPatch.concept_explanation = patch.conceptExplanation || null;
    if (patch.prelimsPointers !== undefined) dbPatch.prelims_pointers = patch.prelimsPointers || null;
    if (patch.tags !== undefined) dbPatch.tags = patch.tags;
    if (patch.relevanceRating !== undefined) dbPatch.relevance_rating = patch.relevanceRating;

    const { data, error } = await supabase
      .from("articles")
      .update(dbPatch)
      .eq("id", id)
      .gte("created_at", cutoff)
      .lte("created_at", now)
      .select()
      .maybeSingle();

    if (error) {
      console.error("Error updating article:", error);
      return { error: error.message };
    }
    if (!data) {
      return { error: "Article not found or outside the 24-hour change window." };
    }
    emitArticlesChanged();
    return { article: toArticle(data as unknown as Record<string, unknown>) };
  },

  deleteArticle: async (id: string): Promise<boolean> => {
    if (!isSupabaseConfigured) {
      try {
        const res = await fetch(`/api/articles/${encodeURIComponent(id)}`, {
          method: "DELETE",
          credentials: "include",
          headers: { "X-Requested-With": "fetch" },
        });
        if (!res.ok) return false;
        emitArticlesChanged();
        return true;
      } catch (err) {
        console.error("Error deleting article:", err);
        return false;
      }
    }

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
    if (data) emitArticlesChanged();
    return !!data;
  },
};
