import React, { useEffect, useRef, useState } from 'react';

export function renderMetricValueSegments(value: React.ReactNode): React.ReactNode {
  if (typeof value !== 'string' || !value.includes(' · ')) {
    return value;
  }
  const parts = value.split(' · ');
  return parts.map((part, idx) => (
    <React.Fragment key={`${idx}-${part}`}>
      {idx > 0 && ' · '}
      <span className={part.length <= 24 ? 'whitespace-nowrap' : undefined}>{part}</span>
    </React.Fragment>
  ));
}

export function useIsMetricMultiLine(value: React.ReactNode) {
  const shouldMeasure = typeof value === 'string' && value.trim().length >= 12;
  const textKey = typeof value === 'string' ? value : '';
  const containerRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const [compactState, setCompactState] = useState<{
    key: string;
    multiLine: boolean;
    wrappedWidth: number;
  }>({
    key: '',
    multiLine: false,
    wrappedWidth: 0,
  });

  const isMultiLine = shouldMeasure && compactState.key === textKey && compactState.multiLine;
  const stateRef = useRef(compactState);
  useEffect(() => {
    stateRef.current = compactState;
  }, [compactState]);

  useEffect(() => {
    if (!shouldMeasure || typeof window === 'undefined') return;
    const containerEl = containerRef.current;
    const valueEl = valueRef.current;
    if (!containerEl || !valueEl) return;

    const evaluate = () => {
      const current = stateRef.current;
      const width = containerEl.clientWidth;

      if (current.key === textKey && current.multiLine) {
        if (width > current.wrappedWidth + 24) {
          setCompactState({ key: textKey, multiLine: false, wrappedWidth: 0 });
        }
        return;
      }

      const style = window.getComputedStyle(valueEl);
      const parsedLineHeight = parseFloat(style.lineHeight);
      const parsedFontSize = parseFloat(style.fontSize) || 19;
      const lineHeight =
        Number.isFinite(parsedLineHeight) && parsedLineHeight > 0
          ? parsedLineHeight
          : parsedFontSize * 1.25;
      const rectHeight = valueEl.getBoundingClientRect().height;
      const measuredHeight = Math.max(rectHeight, valueEl.scrollHeight, valueEl.offsetHeight);
      if (measuredHeight > lineHeight * 1.4) {
        setCompactState({ key: textKey, multiLine: true, wrappedWidth: width });
      }
    };

    let rafId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const scheduleEvaluate = () => {
      if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      if (typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          evaluate();
        });
      } else {
        timeoutId = setTimeout(() => {
          timeoutId = null;
          evaluate();
        }, 0);
      }
    };

    scheduleEvaluate();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        scheduleEvaluate();
      });
      observer.observe(containerEl);
    }

    return () => {
      if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      observer?.disconnect();
    };
  }, [shouldMeasure, textKey, isMultiLine]);

  return {
    isMultiLine,
    containerRef,
    valueRef,
  };
}
