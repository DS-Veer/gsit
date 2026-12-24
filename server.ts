import crypto from "node:crypto";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import {
  MCP_TOOL_DEFINITIONS,
  createArticleInputSchema,
  deleteArticleInputSchema,
  filterArticles,
  getArticleInputSchema,
  listArticlesInputSchema,
  updateArticleInputSchema,
  type CreateArticleInput,
  type UpdateArticleInput,
} from "./src/lib/article-mcp-shared.ts";
import { ARTICLE_CHANGE_WINDOW_MS, isArticleWithinChangeWindow } from "./src/lib/article-change-window.ts";
import type { Article, GSPaper } from "./src/types/article.ts";

const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";
const SESSION_COOKIE = "upsc_cakm_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
const IS_SUPABASE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

interface StoredUser {
  id: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredSession {
  userId: string;
  expiresAt: number;
}

interface StoredMcpToken {
  id: string;
  userId: string;
  label: string;
  prefix: string;
  tokenHash: string;
  createdAt: string;
  lastUsedAt: string | null;
}

interface StoredArticle extends Article {
  userId: string;
}

interface PublicUser {
  id: string;
  email: string;
  aud: string;
  role: string;
  created_at: string;
}

const usersById = new Map<string, StoredUser>();
const usersByEmail = new Map<string, string>();
const sessions = new Map<string, StoredSession>();
const mcpTokensById = new Map<string, StoredMcpToken>();
const articlesById = new Map<string, StoredArticle>();

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    aud: "authenticated",
    role: "authenticated",
    created_at: user.createdAt,
  };
}

function toPublicArticle(article: StoredArticle): Article {
  const { userId: _owner, ...rest } = article;
  return rest;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAge}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

function getSessionUser(req: Request): StoredUser | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return usersById.get(session.userId) ?? null;
}

function hasValidCsrfCheck(req: Request): boolean {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return true;
  if (req.headers["x-requested-with"]) return true;
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = String(req.headers["x-forwarded-host"] || "").split(",")[0].trim();
    const expectedHost = forwardedHost || req.headers.host || "";
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

function requireCsrf(req: Request, res: Response, next: NextFunction): void {
  if (!hasValidCsrfCheck(req)) {
    res.status(403).json({ error: "Cross-site request blocked." });
    return;
  }
  next();
}

function requireSessionUser(req: Request, res: Response): StoredUser | null {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: "Authentication required." });
    return null;
  }
  return user;
}

function listLocalArticlesForUser(userId: string): Article[] {
  return Array.from(articlesById.values())
    .filter((a) => a.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .map(toPublicArticle);
}

function createLocalArticle(userId: string, input: CreateArticleInput): Article {
  const now = new Date().toISOString();
  const article: StoredArticle = {
    id: crypto.randomUUID(),
    userId,
    date: input.date,
    source: input.source,
    title: input.title,
    summary: input.summary,
    gsPapers: [...input.gsPapers] as GSPaper[],
    staticTopics: [...(input.staticTopics ?? [])],
    detailedAnalysis: input.detailedAnalysis ?? "",
    conceptExplanation: input.conceptExplanation ?? "",
    prelimsPointers: input.prelimsPointers ?? "",
    tags: [...(input.tags ?? [])],
    relevanceRating: input.relevanceRating ?? 3,
    createdAt: now,
    updatedAt: now,
  };
  articlesById.set(article.id, article);
  return toPublicArticle(article);
}

function updateLocalArticle(
  userId: string,
  input: UpdateArticleInput
): { article?: Article; error?: string; status?: number } {
  const existing = articlesById.get(input.id);
  if (!existing || existing.userId !== userId) {
    return { error: "Article not found.", status: 404 };
  }
  if (!isArticleWithinChangeWindow(existing.createdAt)) {
    return { error: "Articles can only be modified within 24 hours of creation.", status: 403 };
  }
  const updated: StoredArticle = {
    ...existing,
    ...(input.date !== undefined ? { date: input.date } : {}),
    ...(input.source !== undefined ? { source: input.source } : {}),
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.summary !== undefined ? { summary: input.summary } : {}),
    ...(input.gsPapers !== undefined ? { gsPapers: [...input.gsPapers] as GSPaper[] } : {}),
    ...(input.staticTopics !== undefined ? { staticTopics: [...input.staticTopics] } : {}),
    ...(input.detailedAnalysis !== undefined ? { detailedAnalysis: input.detailedAnalysis } : {}),
    ...(input.conceptExplanation !== undefined ? { conceptExplanation: input.conceptExplanation } : {}),
    ...(input.prelimsPointers !== undefined ? { prelimsPointers: input.prelimsPointers } : {}),
    ...(input.tags !== undefined ? { tags: [...input.tags] } : {}),
    ...(input.relevanceRating !== undefined ? { relevanceRating: input.relevanceRating } : {}),
    updatedAt: new Date().toISOString(),
  };
  articlesById.set(updated.id, updated);
  return { article: toPublicArticle(updated) };
}

function deleteLocalArticle(
  userId: string,
  id: string
): { deleted?: boolean; error?: string; status?: number } {
  const existing = articlesById.get(id);
  if (!existing || existing.userId !== userId) {
    return { error: "Article not found.", status: 404 };
  }
  if (!isArticleWithinChangeWindow(existing.createdAt)) {
    return { error: "Articles can only be deleted within 24 hours of creation.", status: 403 };
  }
  articlesById.delete(id);
  return { deleted: true };
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== "string") return null;
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  return match ? match[1].trim() : null;
}

function mapSupabaseRow(row: Record<string, unknown>): Article {
  return {
    id: String(row.id ?? ""),
    date: String(row.date ?? ""),
    source: String(row.source ?? ""),
    title: String(row.title ?? ""),
    summary: String(row.summary ?? ""),
    gsPapers: Array.isArray(row.gs_papers) ? (row.gs_papers as GSPaper[]) : [],
    staticTopics: Array.isArray(row.static_topics) ? (row.static_topics as string[]) : [],
    detailedAnalysis: typeof row.detailed_analysis === "string" ? row.detailed_analysis : "",
    conceptExplanation: typeof row.concept_explanation === "string" ? row.concept_explanation : "",
    prelimsPointers: typeof row.prelims_pointers === "string" ? row.prelims_pointers : "",
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    relevanceRating: typeof row.relevance_rating === "number" ? row.relevance_rating : 3,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

interface ArticleStore {
  list: () => Promise<Article[]>;
  get: (id: string) => Promise<Article | null>;
  create: (input: CreateArticleInput) => Promise<Article>;
  update: (input: UpdateArticleInput) => Promise<{ article?: Article; error?: string }>;
  remove: (id: string) => Promise<{ deleted?: boolean; error?: string }>;
}

function createLocalArticleStore(userId: string): ArticleStore {
  return {
    list: async () => listLocalArticlesForUser(userId),
    get: async (id) => {
      const found = articlesById.get(id);
      if (!found || found.userId !== userId) return null;
      return toPublicArticle(found);
    },
    create: async (input) => createLocalArticle(userId, input),
    update: async (input) => {
      const res = updateLocalArticle(userId, input);
      return res.error ? { error: res.error } : { article: res.article };
    },
    remove: async (id) => {
      const res = deleteLocalArticle(userId, id);
      return res.error ? { error: res.error } : { deleted: res.deleted };
    },
  };
}

async function createSupabaseArticleStore(jwt: string): Promise<ArticleStore | null> {
  const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
  const headers = {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${jwt}`,
    "Content-Type": "application/json",
  };

  const userRes = await fetch(`${baseUrl}/auth/v1/user`, { headers });
  if (!userRes.ok) return null;
  const userJson = (await userRes.json()) as { id?: string };
  if (!userJson.id) return null;
  const userId = userJson.id;

  return {
    list: async () => {
      const params = new URLSearchParams({ select: "*", order: "created_at.desc" });
      const res = await fetch(`${baseUrl}/rest/v1/articles?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`Failed to fetch articles (${res.status}).`);
      const rows = (await res.json()) as Record<string, unknown>[];
      return rows.map(mapSupabaseRow);
    },
    get: async (id) => {
      const params = new URLSearchParams({ select: "*", id: `eq.${id}`, limit: "1" });
      const res = await fetch(`${baseUrl}/rest/v1/articles?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`Failed to fetch article (${res.status}).`);
      const rows = (await res.json()) as Record<string, unknown>[];
      return rows[0] ? mapSupabaseRow(rows[0]) : null;
    },
    create: async (input) => {
      const res = await fetch(`${baseUrl}/rest/v1/articles`, {
        method: "POST",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify({
          user_id: userId,
          date: input.date,
          source: input.source,
          title: input.title,
          summary: input.summary,
          gs_papers: input.gsPapers,
          static_topics: input.staticTopics ?? [],
          detailed_analysis: input.detailedAnalysis || null,
          concept_explanation: input.conceptExplanation || null,
          prelims_pointers: input.prelimsPointers || null,
          tags: input.tags ?? [],
          relevance_rating: input.relevanceRating ?? 3,
        }),
      });
      if (!res.ok) throw new Error(`Failed to create article (${res.status}).`);
      const rows = (await res.json()) as Record<string, unknown>[];
      return mapSupabaseRow(rows[0] ?? {});
    },
    update: async (input) => {
      const now = new Date().toISOString();
      const cutoff = new Date(Date.now() - ARTICLE_CHANGE_WINDOW_MS).toISOString();
      const params = new URLSearchParams({
        id: `eq.${input.id}`,
        created_at: `gte.${cutoff}`,
      });
      const params2 = new URLSearchParams(params);
      params2.append("created_at", `lte.${now}`);

      const patch: Record<string, unknown> = {};
      if (input.date !== undefined) patch.date = input.date;
      if (input.source !== undefined) patch.source = input.source;
      if (input.title !== undefined) patch.title = input.title;
      if (input.summary !== undefined) patch.summary = input.summary;
      if (input.gsPapers !== undefined) patch.gs_papers = input.gsPapers;
      if (input.staticTopics !== undefined) patch.static_topics = input.staticTopics;
      if (input.detailedAnalysis !== undefined) patch.detailed_analysis = input.detailedAnalysis || null;
      if (input.conceptExplanation !== undefined) patch.concept_explanation = input.conceptExplanation || null;
      if (input.prelimsPointers !== undefined) patch.prelims_pointers = input.prelimsPointers || null;
      if (input.tags !== undefined) patch.tags = input.tags;
      if (input.relevanceRating !== undefined) patch.relevance_rating = input.relevanceRating;

      const res = await fetch(`${baseUrl}/rest/v1/articles?${params2.toString()}`, {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) return { error: `Failed to update article (${res.status}).` };
      const rows = (await res.json()) as Record<string, unknown>[];
      if (!rows[0]) {
        return { error: "Article not found or outside the 24-hour change window." };
      }
      return { article: mapSupabaseRow(rows[0]) };
    },
    remove: async (id) => {
      const now = new Date().toISOString();
      const cutoff = new Date(Date.now() - ARTICLE_CHANGE_WINDOW_MS).toISOString();
      const params = new URLSearchParams({ id: `eq.${id}` });
      params.append("created_at", `gte.${cutoff}`);
      params.append("created_at", `lte.${now}`);
      const res = await fetch(`${baseUrl}/rest/v1/articles?${params.toString()}`, {
        method: "DELETE",
        headers: { ...headers, Prefer: "return=representation" },
      });
      if (!res.ok) return { error: `Failed to delete article (${res.status}).` };
      const rows = (await res.json()) as Record<string, unknown>[];
      if (!rows[0]) {
        return { error: "Article not found or outside the 24-hour change window." };
      }
      return { deleted: true };
    },
  };
}

function resolveLocalMcpToken(rawToken: string): { userId: string } | null {
  const digest = hashToken(rawToken);
  for (const record of mcpTokensById.values()) {
    if (safeEqualStrings(record.tokenHash, digest)) {
      record.lastUsedAt = new Date().toISOString();
      return { userId: record.userId };
    }
  }

  const configuredApiKey = (process.env.MCP_API_KEY || "").trim();
  if (configuredApiKey && safeEqualStrings(rawToken, configuredApiKey)) {
    if (usersById.size === 1) {
      const onlyUserId = usersById.keys().next().value as string;
      return { userId: onlyUserId };
    }
    return null;
  }

  return null;
}

function formatZodIssues(err: z.ZodError): string {
  return err.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
}

function toolText(payload: unknown, isError = false) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    ...(isError ? { isError: true } : {}),
  };
}

async function executeMcpTool(
  store: ArticleStore,
  name: string,
  args: unknown
): Promise<{ content: Array<{ type: string; text: string }>; isError?: boolean }> {
  switch (name) {
    case "list_articles": {
      const parsed = listArticlesInputSchema.safeParse(args ?? {});
      if (!parsed.success) return toolText({ error: formatZodIssues(parsed.error) }, true);
      const all = await store.list();
      const articles = filterArticles(all, parsed.data);
      return toolText({ count: articles.length, total: all.length, articles });
    }
    case "get_article": {
      const parsed = getArticleInputSchema.safeParse(args ?? {});
      if (!parsed.success) return toolText({ error: formatZodIssues(parsed.error) }, true);
      const article = await store.get(parsed.data.id);
      if (!article) return toolText({ error: "Article not found." }, true);
      return toolText({ article });
    }
    case "create_article": {
      const parsed = createArticleInputSchema.safeParse(args ?? {});
      if (!parsed.success) return toolText({ error: formatZodIssues(parsed.error) }, true);
      const article = await store.create(parsed.data);
      return toolText({ created: true, article });
    }
    case "update_article": {
      const parsed = updateArticleInputSchema.safeParse(args ?? {});
      if (!parsed.success) return toolText({ error: formatZodIssues(parsed.error) }, true);
      const result = await store.update(parsed.data);
      if (result.error) return toolText({ error: result.error }, true);
      return toolText({ updated: true, article: result.article });
    }
    case "delete_article": {
      const parsed = deleteArticleInputSchema.safeParse(args ?? {});
      if (!parsed.success) return toolText({ error: formatZodIssues(parsed.error) }, true);
      const result = await store.remove(parsed.data.id);
      if (result.error) return toolText({ error: result.error }, true);
      return toolText({ deleted: true, id: parsed.data.id });
    }
    default:
      return toolText({ error: `Unknown tool: ${name}` }, true);
  }
}

const authCredentialsSchema = z.object({
  email: z.string().trim().email("Valid email is required").max(254),
  password: z.string().min(6, "Password must be at least 6 characters").max(200),
});

const createTokenSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(60).optional().default("MCP Client"),
});

async function startServer(): Promise<void> {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "1mb" }));

  // Clean JSON syntax error handling
  app.use((err: Error & { status?: number }, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      if (req.path === "/mcp") {
        res.status(400).json({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Invalid JSON payload." },
        });
        return;
      }
      res.status(400).json({ error: "Invalid JSON payload." });
      return;
    }
    next(err);
  });

  // ---- Local auth & article API (only active when Supabase env vars are not configured) ----
  const requireLocalMode = (_req: Request, res: Response, next: NextFunction): void => {
    if (IS_SUPABASE_CONFIGURED) {
      res.status(404).json({ error: "Not available when Supabase is configured." });
      return;
    }
    next();
  };

  app.get("/api/auth/me", requireLocalMode, (req, res) => {
    const user = getSessionUser(req);
    res.json({ user: user ? toPublicUser(user) : null });
  });

  app.post("/api/auth/signup", requireLocalMode, requireCsrf, (req, res) => {
    const parsed = authCredentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodIssues(parsed.error) });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    if (usersByEmail.has(email)) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email,
      passwordSalt: salt,
      passwordHash: hashPassword(parsed.data.password, salt),
      createdAt: new Date().toISOString(),
    };
    usersById.set(user.id, user);
    usersByEmail.set(email, user.id);

    const sessionToken = crypto.randomBytes(32).toString("base64url");
    sessions.set(sessionToken, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
    setSessionCookie(res, sessionToken);
    res.status(201).json({ user: toPublicUser(user) });
  });

  app.post("/api/auth/login", requireLocalMode, requireCsrf, (req, res) => {
    const parsed = authCredentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodIssues(parsed.error) });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const userId = usersByEmail.get(email);
    const user = userId ? usersById.get(userId) : undefined;
    if (!user || !verifyPassword(parsed.data.password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    const sessionToken = crypto.randomBytes(32).toString("base64url");
    sessions.set(sessionToken, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
    setSessionCookie(res, sessionToken);
    res.json({ user: toPublicUser(user) });
  });

  app.post("/api/auth/logout", requireLocalMode, requireCsrf, (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    if (token) sessions.delete(token);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // ---- Articles REST API (authenticated, single source of truth with /mcp in local mode) ----
  app.get("/api/articles", requireLocalMode, (req, res) => {
    const user = requireSessionUser(req, res);
    if (!user) return;
    res.json({ articles: listLocalArticlesForUser(user.id) });
  });

  app.get("/api/articles/:id", requireLocalMode, (req, res) => {
    const user = requireSessionUser(req, res);
    if (!user) return;
    const found = articlesById.get(req.params.id);
    if (!found || found.userId !== user.id) {
      res.status(404).json({ error: "Article not found." });
      return;
    }
    res.json({ article: toPublicArticle(found) });
  });

  app.post("/api/articles", requireLocalMode, requireCsrf, (req, res) => {
    const user = requireSessionUser(req, res);
    if (!user) return;
    const parsed = createArticleInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodIssues(parsed.error) });
      return;
    }
    const article = createLocalArticle(user.id, parsed.data);
    res.status(201).json({ article });
  });

  app.patch("/api/articles/:id", requireLocalMode, requireCsrf, (req, res) => {
    const user = requireSessionUser(req, res);
    if (!user) return;
    const parsed = updateArticleInputSchema.safeParse({ ...(req.body ?? {}), id: req.params.id });
    if (!parsed.success) {
      res.status(400).json({ error: formatZodIssues(parsed.error) });
      return;
    }
    const result = updateLocalArticle(user.id, parsed.data);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json({ article: result.article });
  });

  app.delete("/api/articles/:id", requireLocalMode, requireCsrf, (req, res) => {
    const user = requireSessionUser(req, res);
    if (!user) return;
    const result = deleteLocalArticle(user.id, req.params.id);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json({ deleted: true });
  });

  // ---- Personal MCP token management ----
  app.get("/api/mcp/tokens", (req, res) => {
    if (IS_SUPABASE_CONFIGURED) {
      res.json({ mode: "supabase", tokens: [] });
      return;
    }
    const user = requireSessionUser(req, res);
    if (!user) return;
    const tokens = Array.from(mcpTokensById.values())
      .filter((t) => t.userId === user.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .map(({ id, label, prefix, createdAt, lastUsedAt }) => ({
        id,
        label,
        prefix,
        createdAt,
        lastUsedAt,
      }));
    res.json({ mode: "local", tokens });
  });

  app.post("/api/mcp/tokens", requireCsrf, (req, res) => {
    if (IS_SUPABASE_CONFIGURED) {
      res.status(400).json({
        error: "When Supabase is connected, pass your Supabase access token directly as the Bearer token to /mcp.",
      });
      return;
    }
    const user = requireSessionUser(req, res);
    if (!user) return;
    const parsed = createTokenSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: formatZodIssues(parsed.error) });
      return;
    }
    const rawToken = `cakm_${crypto.randomBytes(24).toString("base64url")}`;
    const record: StoredMcpToken = {
      id: crypto.randomUUID(),
      userId: user.id,
      label: parsed.data.label,
      prefix: rawToken.slice(0, 12),
      tokenHash: hashToken(rawToken),
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };
    mcpTokensById.set(record.id, record);
    res.status(201).json({
      token: rawToken,
      meta: {
        id: record.id,
        label: record.label,
        prefix: record.prefix,
        createdAt: record.createdAt,
        lastUsedAt: record.lastUsedAt,
      },
    });
  });

  app.delete("/api/mcp/tokens/:id", requireCsrf, (req, res) => {
    if (IS_SUPABASE_CONFIGURED) {
      res.status(400).json({ error: "Not applicable in Supabase mode." });
      return;
    }
    const user = requireSessionUser(req, res);
    if (!user) return;
    const record = mcpTokensById.get(req.params.id);
    if (!record || record.userId !== user.id) {
      res.status(404).json({ error: "Token not found." });
      return;
    }
    mcpTokensById.delete(record.id);
    res.json({ deleted: true });
  });

  // ---- Stateless Streamable HTTP MCP Endpoint (JSON-RPC 2.0) ----
  app.all("/mcp", async (req, res) => {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      res.status(405).json({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32000, message: "Method not allowed. Use POST for MCP requests." },
      });
      return;
    }

    const rawToken = extractBearerToken(req);
    if (!rawToken) {
      res.setHeader("WWW-Authenticate", 'Bearer realm="upsc-cakm-mcp"');
      res.status(401).json({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32001, message: "Missing Authorization: Bearer token." },
      });
      return;
    }

    let store: ArticleStore | null = null;
    if (IS_SUPABASE_CONFIGURED) {
      try {
        store = await createSupabaseArticleStore(rawToken);
      } catch {
        store = null;
      }
    } else {
      const resolved = resolveLocalMcpToken(rawToken);
      if (resolved) {
        store = createLocalArticleStore(resolved.userId);
      }
    }

    if (!store) {
      res.setHeader("WWW-Authenticate", 'Bearer realm="upsc-cakm-mcp"');
      res.status(401).json({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32001, message: "Invalid or unauthorized bearer token." },
      });
      return;
    }

    const body = req.body as {
      jsonrpc?: string;
      id?: string | number | null;
      method?: string;
      params?: Record<string, unknown>;
    };

    if (!body || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
      res.status(400).json({
        jsonrpc: "2.0",
        id: body?.id ?? null,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 request." },
      });
      return;
    }

    const id = body.id;
    const isNotification = id === undefined;

    try {
      switch (body.method) {
        case "initialize": {
          res.json({
            jsonrpc: "2.0",
            id: id ?? null,
            result: {
              protocolVersion: "2025-03-26",
              capabilities: { tools: {} },
              serverInfo: {
                name: "upsc-cakm-mcp",
                version: "1.0.0",
              },
            },
          });
          return;
        }
        case "notifications/initialized": {
          res.status(202).end();
          return;
        }
        case "ping": {
          if (isNotification) {
            res.status(202).end();
            return;
          }
          res.json({ jsonrpc: "2.0", id, result: {} });
          return;
        }
        case "tools/list": {
          res.json({
            jsonrpc: "2.0",
            id: id ?? null,
            result: { tools: MCP_TOOL_DEFINITIONS },
          });
          return;
        }
        case "tools/call": {
          const toolName = typeof body.params?.name === "string" ? body.params.name : "";
          const toolArgs = body.params?.arguments;
          if (!toolName) {
            res.status(400).json({
              jsonrpc: "2.0",
              id: id ?? null,
              error: { code: -32602, message: "Missing params.name for tools/call." },
            });
            return;
          }
          const result = await executeMcpTool(store, toolName, toolArgs);
          res.json({
            jsonrpc: "2.0",
            id: id ?? null,
            result,
          });
          return;
        }
        default: {
          if (isNotification) {
            res.status(202).end();
            return;
          }
          res.status(404).json({
            jsonrpc: "2.0",
            id,
            error: { code: -32601, message: `Method not found: ${body.method}` },
          });
          return;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Internal MCP tool error.";
      res.status(500).json({
        jsonrpc: "2.0",
        id: id ?? null,
        error: { code: -32603, message },
      });
    }
  });

  // ---- Vite dev middleware or static dist serving ----
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/") || req.path === "/mcp") {
        next();
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
