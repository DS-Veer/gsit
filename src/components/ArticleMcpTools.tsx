import { useWebMCP } from "use-webmcp-tool";
import { storageService } from "@/lib/storage";
import {
  MCP_TOOL_DEFINITIONS,
  createArticleInputSchema,
  deleteArticleInputSchema,
  filterArticles,
  getArticleInputSchema,
  listArticlesInputSchema,
  updateArticleInputSchema,
} from "@/lib/article-mcp-shared";
import type { GSPaper } from "@/types/article";

const [listDef, getDef, createDef, updateDef, deleteDef] = MCP_TOOL_DEFINITIONS;

function formatError(issues: Array<{ path: (string | number)[]; message: string }>): string {
  return issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
}

/**
 * Registers browser WebMCP tools (document.modelContext) while signed in,
 * allowing compatible browser agents to read and write articles directly.
 */
export function ArticleMcpTools() {
  useWebMCP({
    name: listDef.name,
    description: listDef.description,
    inputSchema: listDef.inputSchema,
    annotations: listDef.annotations,
    execute: async (args) => {
      const parsed = listArticlesInputSchema.safeParse(args ?? {});
      if (!parsed.success) {
        throw new Error(formatError(parsed.error.issues));
      }
      const all = await storageService.getArticles();
      const articles = filterArticles(all, parsed.data);
      return { count: articles.length, total: all.length, articles };
    },
  });

  useWebMCP({
    name: getDef.name,
    description: getDef.description,
    inputSchema: getDef.inputSchema,
    annotations: getDef.annotations,
    execute: async (args) => {
      const parsed = getArticleInputSchema.safeParse(args ?? {});
      if (!parsed.success) {
        throw new Error(formatError(parsed.error.issues));
      }
      const article = await storageService.getArticleById(parsed.data.id);
      if (!article) {
        throw new Error("Article not found.");
      }
      return { article };
    },
  });

  useWebMCP({
    name: createDef.name,
    description: createDef.description,
    inputSchema: createDef.inputSchema,
    annotations: createDef.annotations,
    execute: async (args) => {
      const parsed = createArticleInputSchema.safeParse(args ?? {});
      if (!parsed.success) {
        throw new Error(formatError(parsed.error.issues));
      }
      const created = await storageService.addArticle({
        date: parsed.data.date,
        source: parsed.data.source,
        title: parsed.data.title,
        summary: parsed.data.summary,
        gsPapers: parsed.data.gsPapers as GSPaper[],
        staticTopics: parsed.data.staticTopics,
        detailedAnalysis: parsed.data.detailedAnalysis,
        conceptExplanation: parsed.data.conceptExplanation,
        prelimsPointers: parsed.data.prelimsPointers,
        tags: parsed.data.tags,
        relevanceRating: parsed.data.relevanceRating,
      });
      if (!created) {
        throw new Error("Failed to create article. Ensure you are signed in.");
      }
      return { created: true, article: created };
    },
  });

  useWebMCP({
    name: updateDef.name,
    description: updateDef.description,
    inputSchema: updateDef.inputSchema,
    annotations: updateDef.annotations,
    execute: async (args) => {
      const parsed = updateArticleInputSchema.safeParse(args ?? {});
      if (!parsed.success) {
        throw new Error(formatError(parsed.error.issues));
      }
      const { id, ...patch } = parsed.data;
      const result = await storageService.updateArticle(id, {
        ...patch,
        ...(patch.gsPapers ? { gsPapers: patch.gsPapers as GSPaper[] } : {}),
      });
      if (result.error || !result.article) {
        throw new Error(result.error || "Failed to update article.");
      }
      return { updated: true, article: result.article };
    },
  });

  useWebMCP({
    name: deleteDef.name,
    description: deleteDef.description,
    inputSchema: deleteDef.inputSchema,
    annotations: deleteDef.annotations,
    execute: async (args) => {
      const parsed = deleteArticleInputSchema.safeParse(args ?? {});
      if (!parsed.success) {
        throw new Error(formatError(parsed.error.issues));
      }
      const deleted = await storageService.deleteArticle(parsed.data.id);
      if (!deleted) {
        throw new Error("Article not found or outside the 24-hour change window.");
      }
      return { deleted: true, id: parsed.data.id };
    },
  });

  return null;
}
