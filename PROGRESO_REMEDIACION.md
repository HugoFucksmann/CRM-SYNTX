# Progreso de Remediación — SYNTX CRM

> Plan activo: `PLAN_REMEDIACION_CRM.md` · Decisiones abiertas: `PREGUNTAS_PENDIENTES.md`

---

## Línea base, cierre de Fase 1 y cierre de Fase 2 / Fase 3 en repo

| Chequeo | Línea base inicial | Cierre Fase 1 | Estado actual (Fase 2 cerrada + Fase 3 en repo) | Variación total |
|---|---|---|---|---|
| `npx tsc --noEmit` | 0 errores | **0 errores** | **0 errores** | Sin regresiones |
| `npm run lint` (`tsc --noEmit && eslint . --max-warnings=0`) | 0 errores, 240 warnings | **0 errores, 230 warnings** | **0 errores, 0 warnings** | **−240 warnings** |
| `npm test` (`vitest run`) | 84 tests | **114 tests en 34 archivos** | **145 tests en 41 archivos** | **+61 tests** |
| `npm run build` (`vite build`) | — | **Build exitoso** | **Build exitoso** | Verificado |

---

## Estado consolidado por Fase

### Pre-Fase 1 (ciclo V2 verificado en código)

| ID | Alcance | Estado | Notas / Evidencia |
|---|---|---|---|
| `V2-C1`, `V2-A1`, `V2-A3`, `V2-B4` | Bug `StageGateModal`, limpieza `signOut`, entrega real email/`retryEmail`, code-splitting Vite | `hecho` | Verificados en `StageGateModal.test.tsx`, `AuthContext.test.tsx`, `InboxViewDelivery.test.tsx`. |
| `V2-M7` | Listado histórico sin definición tras limpieza V2 | `descartado` | Sin definición propia en los `.md` vigentes; el bloque de sanitización HTML/URLs/CSV quedó cubierto en Fase 1.A. |

### Fase 1 — Remediación segura de código cliente

| Bloque / ID | Descripción | Estado | Evidencia / Sub-ítems pendientes |
|---|---|---|---|
| **1.A** `SEC-01` (cliente) | Escape HTML en correos armados en cliente (`automations.ts`, `useMensajes.ts`) | `hecho` | `utils.test.ts`, `automations.test.ts`, `useMensajesRetryAndCache.test.tsx`. *(Lado servidor pasa a Fase 2 `D-01`)*. |
| **1.A** `SEC-03` (`V2-A9`) | `<SafeExternalLink>` y `sanitizeExternalUrl` en enlaces externos | `hecho` | `utils.test.ts` + 12 componentes migrados. |
| **1.A** `SEC-06` (`V2-M1`) | Neutralización de fórmulas CSV (`escapeCsvCell`) | `hecho` | `SLAPanelView.tsx`, `EmpresasList.tsx`, `utils.test.ts`. |
| **1.A** `SEC-05` | `SEC-05.a` Stack trace solo en `DEV` (`ErrorBoundary`) · `SEC-05.b` Retiro de cachés PII en `localStorage` | **`hecho`** | `SEC-05.a` **hecho** (`ErrorBoundary.test.tsx`); `SEC-05.b` **hecho** en Fase 2 (`D-05.1`). |
| **1.A** `SEC-07` | `SEC-07.a` Validación UUID antes de `.or()` · `SEC-07.b` RLS `crm_historial_etapas` y `perfiles.email` en `schema.sql` | **`hecho`** *(en repo)* | `SEC-07.a` **hecho** (`storeFallbackOrValidation.test.ts`); `SEC-07.b` **hecho en repo** (Fase 3.1, falta aplicar en staging). |
| **1.B** `BUG-01`..`BUG-06` | Tareas canceladas (`isTaskOpen`), `useReuniones`, `safeSetStorage`, `renderTemplateText`, `useRealtime` multi-instancia, `PipelineDesarrolloPage` + `vincularProyecto` | `hecho` | Cubiertos por tests unitarios y hooks en Vitest. |
| **1.C** `INC-04` | Badge del sidebar (`isTaskOpen`) y `proyecto.nombre` en PDF/ZIP | `hecho` | `SidebarBadge.test.tsx`, `pdfGenerator.test.ts`. |
| **1.C** `INC-03` | `INC-03.a` Fallback global `tarea_activa = false` · `INC-03.b` Columna `archived_at` en purga | **`hecho`** *(en repo)* | `INC-03.a` **hecho** (`automations.test.ts`); `INC-03.b` **hecho en repo** (Fase 3.2, `purgarArchivados.test.ts`, `sqlMigrationsSync.test.ts`; falta aplicar en staging). |
| **1.D** `MEM-01`, `MEM-02`, `PERF-03` | Poda/`Set` en `useNotifications`, matriz Realtime + `GlobalSearch` lazy, fallback joins solo `PGRST200`/`42703` | `hecho` | `useNotifications.test.tsx`, `useRealtimeLifecycle.test.tsx`, `GlobalSearchLazyLoad.test.tsx`, `perfJoinFallback.test.ts`. |
| **1.D** `PERF-01` | `PERF-01.a` Push-down SQL, chequeo email/`23505`, caché granular tareas · `PERF-01.b` Paginación servidor `.range()` | **`hecho`** | `PERF-01.a` **hecho** (`taskCompletionReset.test.ts`, `useTareas.test.tsx`, `criticalHooks.test.tsx`); `PERF-01.b` **hecho** (Fase 3.5, `serverPagination.test.tsx`). |
| **1.D/BD** `V2-A6` | `V2-A6.a` Bloqueo fallback `42501` en purga cliente · `V2-A6.b` `ON DELETE CASCADE` → `SET NULL` + `archived_at` · `V2-A6.c` Verificación remota de `schema.sql`/RLS | **`parcial`** | `V2-A6.a` **hecho** (`purgarArchivados.test.ts`); `V2-A6.b` **hecho en repo** (Fase 3.3, falta aplicar en staging); `V2-A6.c` **por verificar** (Fase 4). |
| **1.E** `CAL-01` | `CAL-01.a` Tests cliente + refactor testeable de `send-email` · `CAL-01.b` Tests SQL/RLS | **`hecho`** *(en repo)* | `CAL-01.a` **hecho** (`supabase/functions/send-email/handler.ts`, `index.test.ts`, `sendEmailHandler.test.ts`). `CAL-01.b` **hecho en repo** (`supabase/tests/rls_and_triggers.test.sql`, falta ejecutar en staging). |
| **1.E** `CAL-02` | Alineación docs/UI sin capacidades inexistentes, ESLint (`0` warnings) y `metadata.json` | **`parcial`** | `index.html`, `README.md`, `links.ts`, `DocumentoModal.tsx`, `PDFPreviewModal.tsx` y `D-06` (`0` warnings) **hechos**; `metadata.json` queda **pendiente manual del usuario**. |

### Fase 2 — Decisiones e implementación

| Ítem | Estado | Qué se hizo / Qué falta |
|---|---|---|
| **`INC-03.a`** Fallback `tarea_activa` | **`hecho`** | Fijado a `false` por defecto en `automations.ts`, `PlantillasAutomaticasTab.tsx` y `PlantillaAutomaticaModal.tsx` (`automations.test.ts`). |
| **`D-01`** (`SEC-02`, `SEC-01` srv, `V2-C3`, `V2-M6`, `CAL-01.a`) | **`parcial`** | **Hecho:** solo roles `admin`/`agent` (`D-01.1`), destinatario libre válido (`D-01.2`), sin rate limit (`D-01.4`), HTML construido y escapado exclusivamente en servidor (`D-01.5`), errores sanitizados (`V2-M6`) y handler testeable (`CAL-01.a`, `sendEmailHandler.test.ts`, `automations.test.ts`). **Diferido:** `D-01.3` (CORS) al último tramo antes del deploy. |
| **`D-02`** (`SEC-04` / `V2-A7`) | **`hecho`** | `AuthContext` (`perfil`, `rol`, `isAdmin`, `isAgent`, `isViewer`, `canWrite`, `canDeleteRecord` propio `D-02.1`), bloqueo/signOut automático sin fila en `perfiles` (`D-02.3`) y modo `Mixto` completo en UI (`D-02.2`, `AuthContext.test.tsx`, `RbacMixto.test.tsx`). |
| **`D-03`** (`INC-01` / `V2-A2` lado frontend) | **`hecho`** | Flujo unificado en `projectConversion.ts` (`D-03.1`), progreso inicial `5%` (`D-03.2`), kickoff configurable en `crm_plantillas_automaticas` (`D-03.3`) y UUID independiente por `negocio_id` (`D-03.4`), cubierto en `projectConversion.test.ts` y `useNegocios.test.tsx`. *(RPC transaccional queda para Fase 3.3).* |
| **`D-04`** (`INC-02` + `BUG-01`) | **`hecho`** | Fusión de `'aceptado'` con `'aprobado'` (`D-04.1`), *"Total Cotizado"* y tasa de cierre unificados sobre `presupuesto` + `propuesta` (`D-04.2`), agrupación por moneda en `documentMetrics.ts` (`D-04.3`, `documentMetrics.test.ts`) y exclusión de tareas `'cancelada'` (`D-04.4`). |
| **`D-05`** (`SEC-05.b` + `ARQ-03` / `V2-A4`) | **`hecho`** | Retirados los espejos PII de `localStorage` (`D-05.1`) y precarga en memoria de `plantillas_automaticas` desde Supabase (`D-05.2`), cubierto en `usePlantillasAutomaticas.test.tsx`, `useNegocios.test.tsx` y `taskCompletionReset.test.ts`. |
| **`D-06`** (`CAL-02.b`) | **`hecho`** | Promovidas todas las reglas del plan (`static-components`, `refs`, `preserve-manual-memoization`, `exhaustive-deps`, `set-state-in-effect`, `only-export-components`, `no-explicit-any`) a `error` en `eslint.config.js` y fijado `--max-warnings=0` en `package.json` (**0 errores, 0 warnings**). |

### Fases 3, 4 y Backlog v1.0

| Bloque | Estado | Qué falta |
|---|---|---|
| Revisión `AUDITORIA_CRM.md` | **Pendiente** *(próxima sesión)* | Contrastar ítem por ítem `AUDITORIA_CRM.md` contra `PLAN_REMEDIACION_CRM.md`. |
| **Fase 3** (§3.1 a §3.7) | **Hecho en repo** *(falta staging)* | Servicios `src/services/*`, paginación `.range()` y vistas modularizadas listos (`ARQ-02`, `PERF-01.b`). Migraciones `202611240001..0004`, `check_duplicate_emails_contactos.sql` y `supabase/tests/rls_and_triggers.test.sql` listos para ejecutar en staging (`SEC-07.b`, `INC-03.b`, `V2-A6.b`, `ARQ-01`, `PERF-02`, `CAL-01.b`). |
| **Fase 4** (Infraestructura remota) | **Por verificar** | Validación manual en Supabase/Resend/hosting (`V2-A6.c`, ejecución migraciones `202611240001..0004`, secrets `send-email`, Auth `Redirect URLs`, bucket `documentos`, Realtime, `max_rows`, `.env`/CSP). |
| **Backlog funcional v1.0** | **Diferido** | Funcionalidades de producto integradas en el plan maestro (sin priorizar). |
