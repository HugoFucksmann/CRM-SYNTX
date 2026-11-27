# Guía de diseño

Toda la apariencia de SYNTX CRM sale de [`src/index.css`](../src/index.css). Para ajustar el aspecto de **toda** la app se editan solo esos valores: los componentes no usan colores ni tamaños sueltos.

## Tema oscuro y claro

El tema se guarda en `localStorage` y se aplica con una clase en `<html>`: `dark` (por defecto) o `light`. Los valores de cada rol de color están en `:root` (dark) y en `html.light`.

## Paleta

Las clases de Tailwind se adaptan solas al tema, sin pares `dark:`.

| Rol | Clases | Se usa en |
| --- | --- | --- |
| `page` | `bg-page` | Fondo de la app, sidebar y cabeceras. |
| `surface` | `bg-surface` | Tarjetas, paneles y modales. |
| `inset` | `bg-inset` | Campos, filtros y bloques dentro de una tarjeta. |
| `raised` | `bg-raised` | Chips, pestañas activas y botones secundarios. |
| `surface-hover` | `hover:bg-surface-hover` | Hover de filas y botones. |
| `line` / `line-strong` | `border-line`, `border-line-strong` | Bordes y divisores / bordes de controles. |
| `muted` / `faint` | `text-muted`, `text-faint` | Texto secundario y terciario en dark. |
| `accent` | `bg-accent`, `hover:bg-accent-hover` | Botones y pestañas con texto blanco (naranja de marca, apagado). |

**Reglas:** no usar `bg-white`, `bg-slate-50/100/200` ni hex sueltos en `bg-[#…]` o `border-[#…]`. El test [`src/__tests__/paletteCentralized.test.ts`](../src/__tests__/paletteCentralized.test.ts) falla si reaparecen y si falta un token en alguno de los dos temas.

## Tipografía

Familia **Inter** (cargada en `index.html`, pesos 400 a 800). Escala definida en `@theme`:

| Clase | Tamaño |
| --- | --- |
| `text-3xs` | 11 px |
| `text-2xs` | 12 px |
| `text-xs` | 13 px |
| `text-sm` | 15 px (base del `body`) |
| `text-base` | 17 px |
| `text-lg` | 19 px |
| `text-xl` | 22 px |
| `text-2xl` | 26 px |

No usar tamaños sueltos como `text-[11px]`. Los gráficos (Recharts) toman su tamaño de [`src/constants/typography.ts`](../src/constants/typography.ts).

## Componentes

- **Badges:** texto de color con borde fino, sin relleno. Se definen en `tareasHelpers.ts`, `pipelines.ts` y `ChannelBadge.tsx`.
- **Colores de datos** (etapas y gráficos): están en `src/constants/pipelines.ts` y en los propios gráficos; funcionan en ambos temas.
- **Vista previa de mails:** [`src/lib/emailPreview.ts`](../src/lib/emailPreview.ts) replica el HTML que arma la Edge Function `send-email`. Si cambia la plantilla del servidor, hay que actualizar también esa función.
