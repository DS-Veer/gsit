export const ARTICLE_CHANGE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isArticleWithinChangeWindow(createdAt: string, now = Date.now()): boolean {
  const createdAtMs = Date.parse(createdAt);
  return Number.isFinite(createdAtMs)
    && createdAtMs <= now
    && createdAtMs >= now - ARTICLE_CHANGE_WINDOW_MS;
}