import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { KpiCard } from '../KpiCard';

describe('KpiCard multi-currency adaptive font sizing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders dual-currency segments with whitespace-nowrap and no duplicate text nodes', () => {
    const { getByText, container } = render(
      <KpiCard
        label="Total Presupuestado"
        value="US$ 1.250.000 · ARS 45.000.000"
      />
    );

    const usdChunk = getByText('US$ 1.250.000');
    const arsChunk = getByText('ARS 45.000.000');
    expect(usdChunk.className).toContain('whitespace-nowrap');
    expect(arsChunk.className).toContain('whitespace-nowrap');
    expect(container.querySelectorAll('span.whitespace-nowrap')).toHaveLength(2);
  });

  it('shrinks from text-lg to text-xs when dual-currency value wraps onto 2+ lines and recovers on widen', async () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      lineHeight: '23.75px',
      fontSize: '19px',
    } as CSSStyleDeclaration);

    let currentContainerWidth = 180;
    let currentHeight = 48; // > 23.75 * 1.4 (2 lines at text-lg)

    const { getByText } = render(
      <KpiCard
        label="Total Presupuestado"
        value="US$ 1.250.000 · ARS 45.000.000"
      />
    );

    const valueWrapper = getByText('US$ 1.250.000').parentElement as HTMLElement;
    const containerEl = valueWrapper.parentElement as HTMLElement;

    Object.defineProperty(containerEl, 'clientWidth', {
      configurable: true,
      get: () => currentContainerWidth,
    });
    vi.spyOn(valueWrapper, 'getBoundingClientRect').mockImplementation(
      () => ({ height: currentHeight } as DOMRect)
    );

    // Re-trigger ResizeObserver evaluation with mocked layout dimensions
    await act(async () => {
      resizeCallback?.([], {} as ResizeObserver);
    });

    expect(valueWrapper.className).toContain('text-xs');
    expect(valueWrapper.className).not.toContain('text-lg');

    // Widen container beyond hysteresis (+24px) and simulate single-line fit
    currentContainerWidth = 320;
    currentHeight = 24;

    await act(async () => {
      resizeCallback?.([], {} as ResizeObserver);
    });

    expect(valueWrapper.className).toContain('text-lg');
    expect(valueWrapper.className).not.toContain('text-xs');
  });

  it('keeps text-lg for single-line values', async () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      lineHeight: '23.75px',
      fontSize: '19px',
    } as CSSStyleDeclaration);

    const { getByText } = render(
      <KpiCard
        label="Presupuestos"
        value="US$ 120.000 · ARS 2.500"
      />
    );

    const valueWrapper = getByText('US$ 120.000').parentElement as HTMLElement;
    const containerEl = valueWrapper.parentElement as HTMLElement;

    Object.defineProperty(containerEl, 'clientWidth', {
      configurable: true,
      get: () => 260,
    });
    vi.spyOn(valueWrapper, 'getBoundingClientRect').mockImplementation(
      () => ({ height: 24 } as DOMRect)
    );

    await act(async () => {
      resizeCallback?.([], {} as ResizeObserver);
    });

    expect(valueWrapper.className).toContain('text-lg');
    expect(valueWrapper.className).not.toContain('text-xs');
  });
});
