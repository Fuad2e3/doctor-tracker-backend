/**
 * Escape user-supplied strings before building a case-insensitive MongoDB regex.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Clamp pagination inputs into safe bounds.
 */
export function parsePagination(
  pageInput?: unknown,
  limitInput?: unknown
): { page: number; limit: number; skip: number } {
  const rawPage = Number(pageInput ?? 1);
  const rawLimit = Number(limitInput ?? 10);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), 100)
      : 10;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

/**
 * Parse optional fromDate/toDate strings into inclusive Date bounds.
 * `toDate` is extended to 23:59:59.999 UTC if provided as a date-only string.
 */
export function parseDateRange(
  fromDate?: string,
  toDate?: string
): { $gte?: Date; $lte?: Date } | undefined {
  const range: { $gte?: Date; $lte?: Date } = {};

  if (fromDate) {
    const start = new Date(fromDate);
    if (!Number.isNaN(start.getTime())) {
      range.$gte = start;
    }
  }

  if (toDate) {
    const end = new Date(toDate);
    if (!Number.isNaN(end.getTime())) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(toDate.trim())) {
        end.setUTCHours(23, 59, 59, 999);
      }
      range.$lte = end;
    }
  }

  return Object.keys(range).length > 0 ? range : undefined;
}
