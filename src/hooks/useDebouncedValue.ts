import { useState, useEffect } from 'react';

export function useDebouncedValue<T>(value: T, delayMs: number = 250): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const effectiveDelay = typeof value === 'string' && value === '' ? 0 : delayMs;
    const timer = setTimeout(() => {
      setDebounced(value);
    }, effectiveDelay);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  if (typeof value === 'string' && value === '') {
    return value;
  }

  return debounced;
}
