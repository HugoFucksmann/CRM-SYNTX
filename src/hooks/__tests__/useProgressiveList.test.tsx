import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useProgressiveList, DEFAULT_LIST_WINDOW_SIZE } from '../useProgressiveList';

function makeItems(count: number): number[] {
  return Array.from({ length: count }, (_, idx) => idx + 1);
}

describe('useProgressiveList', () => {
  it('returns the exact array reference when items.length <= initialLimit', () => {
    const items = makeItems(12);
    const { result } = renderHook(() => useProgressiveList(items, { initialLimit: 20 }));

    expect(result.current.visibleItems).toBe(items);
    expect(result.current.visibleCount).toBe(12);
    expect(result.current.totalCount).toBe(12);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.remainingCount).toBe(0);
  });

  it('slices to initialLimit by default and expands incrementally on showMore', () => {
    const items = makeItems(125);
    const { result } = renderHook(() => useProgressiveList(items));

    expect(result.current.visibleCount).toBe(DEFAULT_LIST_WINDOW_SIZE);
    expect(result.current.visibleItems[0]).toBe(1);
    expect(result.current.visibleItems[DEFAULT_LIST_WINDOW_SIZE - 1]).toBe(DEFAULT_LIST_WINDOW_SIZE);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.remainingCount).toBe(125 - DEFAULT_LIST_WINDOW_SIZE);

    act(() => {
      result.current.showMore();
    });

    expect(result.current.visibleCount).toBe(100);
    expect(result.current.remainingCount).toBe(25);
    expect(result.current.hasMore).toBe(true);

    act(() => {
      result.current.showMore();
    });

    expect(result.current.visibleCount).toBe(125);
    expect(result.current.remainingCount).toBe(0);
    expect(result.current.hasMore).toBe(false);
  });

  it('supports custom initialLimit, step, showAll, and reset', () => {
    const items = makeItems(60);
    const { result } = renderHook(() =>
      useProgressiveList(items, { initialLimit: 10, step: 15 })
    );

    expect(result.current.visibleCount).toBe(10);

    act(() => {
      result.current.showMore();
    });
    expect(result.current.visibleCount).toBe(25);

    act(() => {
      result.current.showAll();
    });
    expect(result.current.visibleCount).toBe(60);
    expect(result.current.hasMore).toBe(false);

    act(() => {
      result.current.reset();
    });
    expect(result.current.visibleCount).toBe(10);
    expect(result.current.hasMore).toBe(true);
  });

  it('automatically resets to initialLimit when resetKey changes', () => {
    const items = makeItems(80);
    const { result, rerender } = renderHook(
      ({ filterKey }: { filterKey: string }) =>
        useProgressiveList(items, { initialLimit: 20, step: 20, resetKey: filterKey }),
      { initialProps: { filterKey: 'tab-a' } }
    );

    act(() => {
      result.current.showMore();
    });
    expect(result.current.visibleCount).toBe(40);

    rerender({ filterKey: 'tab-b' });
    expect(result.current.visibleCount).toBe(20);
    expect(result.current.remainingCount).toBe(60);
  });

  it('slices from the end in chronological order when fromEnd is true', () => {
    const items = makeItems(75);
    const { result } = renderHook(() =>
      useProgressiveList(items, { initialLimit: 25, step: 25, fromEnd: true })
    );

    expect(result.current.visibleItems).toEqual(makeItems(75).slice(50));
    expect(result.current.visibleItems[0]).toBe(51);
    expect(result.current.visibleItems[24]).toBe(75);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.remainingCount).toBe(50);

    act(() => {
      result.current.showMore();
    });

    expect(result.current.visibleItems).toEqual(makeItems(75).slice(25));
    expect(result.current.visibleItems[0]).toBe(26);
    expect(result.current.remainingCount).toBe(25);
  });

  it('pageSize sets window and step, and loadMoreProps is ready for LoadMoreBar', () => {
    const items = makeItems(25);
    const { result } = renderHook(() => useProgressiveList(items, { pageSize: 10 }));

    expect(result.current.visibleCount).toBe(10);
    expect(result.current.loadMoreProps).toMatchObject({
      loadedCount: 10,
      totalCount: 25,
      hasMore: true,
    });

    act(() => {
      result.current.loadMoreProps.onLoadMore();
    });

    expect(result.current.visibleCount).toBe(20);
    expect(result.current.loadMoreProps.loadedCount).toBe(20);
  });
});
