/** Visible composer count and API/DB checks all use this after newline folding. */
export const FEED_POST_BODY_MAX = 4000;
export const FEED_COMMENT_BODY_MAX = 500;

/** Multipart form-data turns textarea `\n` into `\r\n`, which inflated the server count. */
export function normalizeLineEndings(value: string) {
  return value.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function normalizeFeedBody(value: string) {
  return normalizeLineEndings(value).trim();
}
