import { useMemo } from 'react';

export const CARD_HOVER_CLASS = 'card-hover';

export interface UseCardHoverOptions {
  /** Desactiva la expansión al pasar el cursor (ej. mientras se arrastra una card) */
  disabled?: boolean;
  /** Clases adicionales para combinar con la clase global de hover */
  className?: string;
}

/**
 * Hook global para aplicar el efecto uniforme de expansión sutil al hacer hover
 * sobre cualquier card del CRM (controlado centralmente desde `.card-hover` en index.css).
 */
export function useCardHover(options?: UseCardHoverOptions): string {
  const disabled = options?.disabled ?? false;
  const extraClass = options?.className ?? '';

  return useMemo(() => {
    const hoverClass = disabled ? '' : CARD_HOVER_CLASS;
    return `${hoverClass} ${extraClass}`.trim();
  }, [disabled, extraClass]);
}
