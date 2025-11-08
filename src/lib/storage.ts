import { Article } from "@/types/article";

const STORAGE_KEY = "upsc_articles";

export const storageService = {
  getArticles: (): Article[] => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error("Error reading from localStorage:", error);
      return [];
    }
  },

  saveArticles: (articles: Article[]): void => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(articles));
    } catch (error) {
      console.error("Error saving to localStorage:", error);
    }
  },

  addArticle: (article: Omit<Article, "id" | "createdAt" | "updatedAt">): Article => {
    const articles = storageService.getArticles();
    const newArticle: Article = {
      ...article,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    articles.unshift(newArticle);
    storageService.saveArticles(articles);
    return newArticle;
  },

  updateArticle: (id: string, updates: Partial<Article>): Article | null => {
    const articles = storageService.getArticles();
    const index = articles.findIndex((a) => a.id === id);
    if (index === -1) return null;

    articles[index] = {
      ...articles[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    storageService.saveArticles(articles);
    return articles[index];
  },

  deleteArticle: (id: string): boolean => {
    const articles = storageService.getArticles();
    const filtered = articles.filter((a) => a.id !== id);
    if (filtered.length === articles.length) return false;
    storageService.saveArticles(filtered);
    return true;
  },
};
