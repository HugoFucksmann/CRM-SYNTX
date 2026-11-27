export interface PaginatedPage<T> {
  items: T[];
  totalCount: number;
  hasMore: boolean;
}

export interface InfinitePaginatedCache<T> {
  pages: PaginatedPage<T>[];
  pageParams: unknown[];
}

export function isInfinitePaginatedCache<T>(data: unknown): data is InfinitePaginatedCache<T> {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as { pages?: unknown };
  return (
    Array.isArray(candidate.pages) &&
    candidate.pages.every(
      p => Boolean(p) && typeof p === 'object' && Array.isArray((p as PaginatedPage<T>).items)
    )
  );
}

export function flattenPaginatedPages<T extends { id: string }>(
  pages?: PaginatedPage<T>[]
): T[] {
  if (!Array.isArray(pages) || pages.length === 0) return [];
  const seen = new Set<string>();
  const result: T[] = [];
  for (const page of pages) {
    for (const item of page.items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        result.push(item);
      }
    }
  }
  return result;
}

export function getPaginatedTotalCount<T>(
  pages?: PaginatedPage<T>[],
  fallbackCount: number = 0
): number {
  if (!Array.isArray(pages) || pages.length === 0) return fallbackCount;
  const last = pages[pages.length - 1];
  return typeof last?.totalCount === 'number' ? last.totalCount : fallbackCount;
}

export function patchPaginatedCacheRecord<T extends { id: string }>(
  data: unknown,
  record: Partial<T> & { id: string }
): { matched: boolean; next: unknown } {
  if (Array.isArray(data)) {
    const idx = data.findIndex(item => item && typeof item === 'object' && (item as { id?: string }).id === record.id);
    if (idx < 0) return { matched: false, next: data };
    const next = data.slice();
    next[idx] = { ...next[idx], ...record };
    return { matched: true, next };
  }

  if (isInfinitePaginatedCache<T>(data)) {
    let matched = false;
    const nextPages = data.pages.map(page => {
      const idx = page.items.findIndex(item => item.id === record.id);
      if (idx < 0) return page;
      matched = true;
      const nextItems = page.items.slice();
      nextItems[idx] = { ...nextItems[idx], ...record };
      return { ...page, items: nextItems };
    });
    return matched ? { matched: true, next: { ...data, pages: nextPages } } : { matched: false, next: data };
  }

  return { matched: false, next: data };
}

export function removeFromPaginatedCacheRecord<T extends { id: string }>(
  data: unknown,
  id: string
): { removed: boolean; next: unknown } {
  if (Array.isArray(data)) {
    const exists = data.some(item => item && typeof item === 'object' && (item as { id?: string }).id === id);
    if (!exists) return { removed: false, next: data };
    return {
      removed: true,
      next: data.filter(item => !(item && typeof item === 'object' && (item as { id?: string }).id === id)),
    };
  }

  if (isInfinitePaginatedCache<T>(data)) {
    let removed = false;
    const nextPages = data.pages.map(page => {
      if (!page.items.some(item => item.id === id)) return page;
      removed = true;
      return {
        ...page,
        items: page.items.filter(item => item.id !== id),
        totalCount: Math.max(0, page.totalCount - 1),
      };
    });
    return removed ? { removed: true, next: { ...data, pages: nextPages } } : { removed: false, next: data };
  }

  return { removed: false, next: data };
}

export function mapPaginatedCacheItems<T extends { id: string }>(
  data: unknown,
  mapper: (items: T[]) => T[]
): unknown {
  if (Array.isArray(data)) {
    return mapper(data as T[]);
  }
  if (isInfinitePaginatedCache<T>(data)) {
    return {
      ...data,
      pages: data.pages.map(page => ({
        ...page,
        items: mapper(page.items),
      })),
    };
  }
  return data;
}
