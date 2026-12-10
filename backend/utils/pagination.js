/** Parse ?page & ?limit into safe integers. */
export function getPagination(q, defLimit = 10, maxLimit = 100) {
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(q.limit, 10) || defLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export const pageMeta = ({ page, limit }, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

/** Pick an ORDER BY clause from a whitelist (never interpolate user input directly). */
export function pickSort(value, allowed, fallback) {
  return allowed[value] || allowed[fallback];
}
