import { z } from "zod";
import type { Article, GSPaper } from "../types/article.ts";

export const GS_PAPER_VALUES = ["GS1", "GS2", "GS3", "GS4"] as const;

export const STATIC_TOPIC_VALUES = [
  "Indian History",
  "Art and Culture",
  "Geography",
  "Society and Social Issues",
  "Constitution and Polity",
  "Governance",
  "International Relations",
  "Internal Security",
  "Science and Technology",
  "Economic Development",
  "Agriculture",
  "Environment and Biodiversity",
  "Disaster Management",
  "Ethics and Integrity",
] as const;

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const listArticlesInputSchema = z.object({
  query: z.string().trim().max(200).optional(),
  gsPaper: z.enum(GS_PAPER_VALUES).optional(),
  staticTopic: z.string().trim().max(120).optional(),
  source: z.string().trim().max(120).optional(),
  tag: z.string().trim().max(120).optional(),
  minRating: z.number().int().min(1).max(5).optional(),
  dateFrom: dateStringSchema.optional(),
  dateTo: dateStringSchema.optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export const getArticleInputSchema = z.object({
  id: z.string().trim().min(1, "Article id is required"),
});

export const createArticleInputSchema = z.object({
  date: dateStringSchema,
  source: z.string().trim().min(1, "Source is required").max(200),
  title: z.string().trim().min(1, "Title is required").max(400),
  summary: z.string().trim().min(1, "Summary is required").max(2000),
  gsPapers: z.array(z.enum(GS_PAPER_VALUES)).min(1, "At least one GS paper is required").max(4),
  staticTopics: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  detailedAnalysis: z.string().max(20000).optional().default(""),
  conceptExplanation: z.string().max(10000).optional().default(""),
  prelimsPointers: z.string().max(10000).optional().default(""),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  relevanceRating: z.number().int().min(1).max(5).optional().default(3),
});

export const updateArticleInputSchema = z
  .object({
    id: z.string().trim().min(1, "Article id is required"),
    date: dateStringSchema.optional(),
    source: z.string().trim().min(1).max(200).optional(),
    title: z.string().trim().min(1).max(400).optional(),
    summary: z.string().trim().min(1).max(2000).optional(),
    gsPapers: z.array(z.enum(GS_PAPER_VALUES)).min(1).max(4).optional(),
    staticTopics: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    detailedAnalysis: z.string().max(20000).optional(),
    conceptExplanation: z.string().max(10000).optional(),
    prelimsPointers: z.string().max(10000).optional(),
    tags: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
    relevanceRating: z.number().int().min(1).max(5).optional(),
  })
  .refine(
    (data) => Object.keys(data).some((k) => k !== "id" && data[k as keyof typeof data] !== undefined),
    { message: "Provide at least one field to update." }
  );

export const deleteArticleInputSchema = z.object({
  id: z.string().trim().min(1, "Article id is required"),
});

export type ListArticlesInput = z.infer<typeof listArticlesInputSchema>;
export type GetArticleInput = z.infer<typeof getArticleInputSchema>;
export type CreateArticleInput = z.infer<typeof createArticleInputSchema>;
export type UpdateArticleInput = z.infer<typeof updateArticleInputSchema>;
export type DeleteArticleInput = z.infer<typeof deleteArticleInputSchema>;

export function filterArticles(articles: Article[], input: ListArticlesInput): Article[] {
  const q = input.query?.toLowerCase();
  const limit = input.limit ?? 50;

  return articles
    .filter((a) => {
      if (q) {
        const hay = [
          a.title,
          a.summary,
          a.source,
          a.detailedAnalysis,
          a.conceptExplanation,
          a.prelimsPointers,
          ...a.tags,
          ...a.staticTopics,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (input.gsPaper && !a.gsPapers.includes(input.gsPaper as GSPaper)) return false;
      if (
        input.staticTopic &&
        !a.staticTopics.some((t) => t.toLowerCase() === input.staticTopic!.toLowerCase())
      ) {
        return false;
      }
      if (input.source && a.source.toLowerCase() !== input.source.toLowerCase()) return false;
      if (
        input.tag &&
        !a.tags.some((t) => t.toLowerCase() === input.tag!.toLowerCase())
      ) {
        return false;
      }
      if (input.minRating !== undefined && a.relevanceRating < input.minRating) return false;
      if (input.dateFrom && a.date < input.dateFrom) return false;
      if (input.dateTo && a.date > input.dateTo) return false;
      return true;
    })
    .slice(0, limit);
}

export const MCP_TOOL_DEFINITIONS = [
  {
    name: "list_articles",
    description:
      "Search and list UPSC current affairs articles with optional filters for text query, GS paper, static topic, source, tag, minimum rating, date range, and limit.",
    annotations: {
      readOnlyHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: { type: "string", description: "Case-insensitive search text across title, summary, source, notes, topics, and tags." },
        gsPaper: { type: "string", enum: [...GS_PAPER_VALUES], description: "Filter by GS paper (GS1-GS4)." },
        staticTopic: { type: "string", description: "Filter by exact static syllabus topic name." },
        source: { type: "string", description: "Filter by exact source name (e.g. The Hindu)." },
        tag: { type: "string", description: "Filter by exact tag name." },
        minRating: { type: "integer", minimum: 1, maximum: 5, description: "Minimum relevance rating (1-5)." },
        dateFrom: { type: "string", description: "Start date inclusive in YYYY-MM-DD format." },
        dateTo: { type: "string", description: "End date inclusive in YYYY-MM-DD format." },
        limit: { type: "integer", minimum: 1, maximum: 100, description: "Maximum number of articles to return (default 50)." },
      },
    },
  },
  {
    name: "get_article",
    description: "Fetch the full details of a single UPSC current affairs article by its ID.",
    annotations: {
      readOnlyHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        id: { type: "string", description: "The ID of the article to fetch." },
      },
      required: ["id"],
    },
  },
  {
    name: "create_article",
    description: "Create a new UPSC current affairs article with GS paper mapping, static syllabus topics, notes, tags, and relevance rating.",
    annotations: {
      readOnlyHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        date: { type: "string", description: "Article date in YYYY-MM-DD format." },
        source: { type: "string", description: "Publication or source name (e.g. The Hindu, Indian Express)." },
        title: { type: "string", description: "Article headline or main topic." },
        summary: { type: "string", description: "Concise summary of the article." },
        gsPapers: {
          type: "array",
          items: { type: "string", enum: [...GS_PAPER_VALUES] },
          minItems: 1,
          maxItems: 4,
          description: "Applicable UPSC GS papers (at least one of GS1, GS2, GS3, GS4).",
        },
        staticTopics: {
          type: "array",
          items: { type: "string" },
          description: `Static syllabus topics. Common values: ${STATIC_TOPIC_VALUES.join(", ")}.`,
        },
        detailedAnalysis: { type: "string", description: "Detailed analysis: causes, implications, way forward." },
        conceptExplanation: { type: "string", description: "Explanation of key terms and concepts." },
        prelimsPointers: { type: "string", description: "Factual pointers, data, and schemes for prelims." },
        tags: { type: "array", items: { type: "string" }, description: "Keywords or tags." },
        relevanceRating: { type: "integer", minimum: 1, maximum: 5, description: "Importance rating from 1 to 5 (default 3)." },
      },
      required: ["date", "source", "title", "summary", "gsPapers"],
    },
  },
  {
    name: "update_article",
    description: "Update an existing UPSC current affairs article by ID. Articles can only be modified within 24 hours of creation.",
    annotations: {
      readOnlyHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        id: { type: "string", description: "The ID of the article to update." },
        date: { type: "string", description: "Updated date in YYYY-MM-DD format." },
        source: { type: "string", description: "Updated publication or source name." },
        title: { type: "string", description: "Updated headline or main topic." },
        summary: { type: "string", description: "Updated summary." },
        gsPapers: {
          type: "array",
          items: { type: "string", enum: [...GS_PAPER_VALUES] },
          minItems: 1,
          maxItems: 4,
        },
        staticTopics: { type: "array", items: { type: "string" } },
        detailedAnalysis: { type: "string" },
        conceptExplanation: { type: "string" },
        prelimsPointers: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
        relevanceRating: { type: "integer", minimum: 1, maximum: 5 },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_article",
    description: "Delete a UPSC current affairs article by ID. Articles can only be deleted within 24 hours of creation.",
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        id: { type: "string", description: "The ID of the article to delete." },
      },
      required: ["id"],
    },
  },
] as const;
