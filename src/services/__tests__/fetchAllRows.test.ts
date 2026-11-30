import { describe, it, expect, vi } from 'vitest';
import { fetchAllRows } from '../serviceHelpers';

const makeRows = (n: number, offset = 0) => Array.from({ length: n }, (_, i) => i + offset);

describe('fetchAllRows', () => {
  it('pages past the 1000-row PostgREST cap and stops on a short page', async () => {
    const pages = [makeRows(1000), makeRows(1000, 1000), makeRows(5, 2000)];
    const fetchPage = vi.fn(async (from: number) => ({
      data: pages[from / 1000],
      error: null,
    }));
    const { data, error } = await fetchAllRows<number>(fetchPage);
    expect(error).toBeNull();
    expect(data).toHaveLength(2005);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage).toHaveBeenNthCalledWith(2, 1000, 1999);
  });

  it('does a single request when results fit in one page', async () => {
    const fetchPage = vi.fn(async () => ({ data: makeRows(3), error: null }));
    const { data } = await fetchAllRows<number>(fetchPage);
    expect(data).toEqual([0, 1, 2]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('propagates the first error without returning partial data', async () => {
    const boom = { message: 'boom' };
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: makeRows(1000), error: null })
      .mockResolvedValueOnce({ data: null, error: boom });
    const res = await fetchAllRows<number>(fetchPage);
    expect(res.data).toBeNull();
    expect(res.error).toBe(boom);
  });
});
