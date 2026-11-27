# Preguntas Pendientes y Decisiones — SYNTX CRM

Este archivo concentra las decisiones ya tomadas, las preguntas pendientes en lenguaje simple y las decisiones previas de Fase 3.

> Referencia del plan completo: `PLAN_REMEDIACION_CRM.md` · Seguimiento: `PROGRESO_REMEDIACION.md`

---

## 1. Decisiones ya tomadas e implementadas

### `INC-03.a` — Fallback global de `tarea_activa` en automatizaciones *(decisión tomada: `false`)*
- **Decisión del usuario:** **`false`** *(apagado por defecto para no crear tareas sorpresa en etapas no estándar o filas incompletas)*.
- **Estado:** Implementado en `src/lib/automations.ts`, `src/components/plantillas/PlantillasAutomaticasTab.tsx`, `src/components/plantillas/PlantillaAutomaticaModal.tsx` y cubierto en `src/lib/__tests__/automations.test.ts`.

### `CAL-01` — Tests de `supabase/functions/send-email/index.ts` *(decisión tomada e implementada)*
- **Decisión:** Refactorizar `send-email` en Fase 2 junto con `D-01` extrayendo `handler.ts` sin alterar el envío de correos.
- **Estado:** Implementado (`supabase/functions/send-email/handler.ts`, `index.ts`, `index.test.ts` y `src/lib/__tests__/sendEmailHandler.test.ts`).

### `CAL-02.a` — Corrección manual pendiente del usuario en `metadata.json`
- **Motivo:** Las reglas del entorno impiden que el agente modifique `"name"` o `"majorCapabilities"` en `metadata.json` (`index.html`, `README.md`, `links.ts`, `DocumentoModal.tsx` y `PDFPreviewModal.tsx` ya fueron corregidos en Fase 1).
- **Texto exacto actual en `/metadata.json`:**
```json
{
  "name": "Remix mix Remix CRMff",
  "description": "CRM interno completo para gestión de contactos, pipelines de ventas y desarrollo, inbox multicanal, agenda, tareas, plantillas dinámicas, presupuestos en PDF y vinculación con Google Drive.",
  "requestFramePermissions": [],
  "majorCapabilities": [
    "MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"
  ]
}
```
- **Texto exacto a corregir por el usuario en `/metadata.json`:**
```json
{
  "name": "SYNTX CRM",
  "description": "CRM interno completo para gestión de contactos, pipelines de ventas y desarrollo, inbox multicanal, agenda, tareas, plantillas dinámicas, presupuestos en PDF, Supabase Storage y enlaces externos.",
  "requestFramePermissions": [],
  "majorCapabilities": []
}
```

### `D-01` (parcial) — `send-email` (`SEC-02` + `SEC-01` servidor)
- **`D-01.1` (implementado):** Solo **`admin` y `agent`** pueden enviar correos (`403` para `viewer` o usuarios sin perfil).
- **`D-01.2` (implementado):** Puede enviar a **cualquier email válido** (empresas y clientes, como ya funciona).
- **`D-01.4` (cerrado):** **No se necesita límite de envíos** por usuario.
- **`D-01.5` (implementado):** El **servidor arma y escapa siempre la plantilla HTML** en `supabase/functions/send-email/handler.ts`; el navegador envía únicamente asunto y texto plano (`src/lib/automations.ts`, `src/hooks/useMensajes.ts`, cubierto en `sendEmailHandler.test.ts` y `automations.test.ts`).
- **`D-01.3` (diferido):** **CORS** (`ALLOWED_ORIGINS`) queda **para lo último** antes del despliegue final (se mantiene `*` por ahora).

### `D-02` — RBAC en el frontend (`SEC-04` / `V2-A7`) *(implementado)*
- **`D-02.1` (implementado):** `agent` puede crear/editar y **borrar únicamente registros creados por él (`created_by = user.id`)**; `admin` puede hacer todo; `viewer` solo lectura (`AuthContext`: `perfil`, `rol`, `isAdmin`, `isAgent`, `isViewer`, `canWrite`, `canDeleteRecord`).
- **`D-02.2` (implementado — `Mixto`):** Se ocultan por completo las acciones administrativas (`MantenimientoArchivadosModal`, edición/reseteo en `PlantillasAutomaticasTab` y `PlantillasView`) para quienes no son `admin`, y se muestran deshabilitados con aviso claro los botones de creación, edición y borrado sin permiso en `viewer`/`agent` (`RbacMixto.test.tsx`).
- **`D-02.3` (implementado):** Si alguien inicia sesión en Supabase Auth pero no tiene fila en `perfiles`, se bloquea el acceso y se cierra la sesión automáticamente (`AuthContext` + `ProtectedRoute` + `LoginPage`).

### `D-03` — Flujo Negocio → Proyecto (`INC-01` lado frontend Fase 2) *(implementado)*
- **`D-03.1` (implementado):** Arrastrar en Kanban a `"Ganado"` y pulsar `"Iniciar Desarrollo"` ejecutan exactamente el mismo workflow unificado (`convertDealToProjectWorkflow` en `src/lib/projectConversion.ts`).
- **`D-03.2` (implementado):** Progreso inicial del proyecto creado = **`5`** (5%).
- **`D-03.3` (implementado):** Las tareas iniciales de kickoff pasan a ser configurables desde `crm_plantillas_automaticas` (`tareas_kickoff` en `PlantillasAutomaticasTab` / `PlantillaAutomaticaModal`), con fallback por defecto cuando aún no se han personalizado.
- **`D-03.4` (implementado):** Cada proyecto convertido genera su propio UUID independiente vinculado mediante `negocio_id` al negocio de origen (`convertirNegocioAProyectoStorage` + `useNegocios` + `useProyectos`, cubierto en `projectConversion.test.ts`).

### `D-04` — Documentos, métricas y KPIs (`INC-02` + `BUG-01`) *(implementado)*
- **`D-04.1` (implementado):** Estado `'aceptado'` unificado con `'aprobado'` (`normalizeDocumentoEstado` y `getDocumentoEstadoLabel` en `src/lib/documentMetrics.ts`, `DocumentoModal.tsx`, `DocumentosView.tsx`, `PDFPreviewModal.tsx`, `ContactoDetalle.tsx`).
- **`D-04.2` (implementado — opción `a`):** *"Total Cotizado"* (y tasa de aprobación/cotizaciones) suma **`presupuesto` + `propuesta`** mediante `calculateDocumentMetrics` y `isCotizacionDocument` en `src/lib/documentMetrics.ts`, unificando `useDocumentos.ts`, `DocumentosView.tsx`, `ChartsView.tsx` y `ContactoDetalle.tsx` (`documentMetrics.test.ts`).
- **`D-04.3` (implementado):** Los montos se agrupan por moneda (`USD · EUR · ARS`) sin conversiones automáticas inventadas (`calculateDocumentMetrics` + `formatCurrencyTotals`, cubierto en `documentMetrics.test.ts`).
- **`D-04.4` (implementado):** Las tareas `'cancelada'` quedan excluidas de todos los KPIs de tareas pendientes (`isTaskOpen` en `src/lib/utils.ts`).

### `D-05` — Cachés PII en `localStorage` (`SEC-05.b`) y automatizaciones (`ARQ-03` / `V2-A4`) *(implementado)*
- **`D-05.1` (implementado):** Eliminados los espejos de tablas con datos PII en `localStorage` (`storeFallback.ts`, `useNegocios.ts`, `useProyectos.ts`); en `localStorage` solo quedan preferencias de interfaz (`crm_theme`, `crm_sidebar_collapsed`).
- **`D-05.2` (implementado):** `plantillas_automaticas` se precarga en memoria desde Supabase al iniciar sesión (`AuthContext.tsx`) y antes de ejecutar automatizaciones (`ensurePlantillasAutomaticasLoaded()` en `automations.ts` y `projectConversion.ts`), cubierto en `usePlantillasAutomaticas.test.tsx`.

### `D-06` — Estrictitud de ESLint (`CAL-02.b`) *(completado)*
- **Decisión del usuario:** **`a)`** Presupuesto decreciente semanal hasta promover reglas a `error`.
- **Estado final:** Limpiados todos los warnings (240 → **0**). Promovidas a **`error`** en `eslint.config.js` todas las reglas (`react-hooks/static-components`, `react-hooks/refs`, `react-hooks/preserve-manual-memoization`, `react-hooks/exhaustive-deps`, `react-hooks/set-state-in-effect`, `react-refresh/only-export-components`, `@typescript-eslint/no-explicit-any`) y fijado `--max-warnings=0` en `package.json`.

---

## 2. Preguntas pendientes de Fase 2 (explicadas en lenguaje simple)

### `D-01.3` — CORS en `send-email` *(diferido a lo último antes del despliegue)*
- **Situación actual:** Se mantiene `Access-Control-Allow-Origin: *` en `send-email` tal como pediste (*"CORS a lo último"*). Cuando tengas la URL definitiva de producción, configuraremos `ALLOWED_ORIGINS`.

> Todas las demás decisiones de Fase 2 han sido resueltas e implementadas.

---

## 3. Decisiones implementadas en Fase 3 (código y migraciones listos; ejecutar primero en staging)

1. **`SEC-07.b` (SQL):** `crm_historial_etapas` solo lectura (`SELECT`) para autenticados + escritura exclusiva vía triggers `SECURITY DEFINER` (`DELETE` solo `admin`) y bloqueo para que usuarios no-`admin` modifiquen `perfiles.email` (`202611240001`).
2. **`INC-03.b` (`archived_at`):** registros ya archivados sin fecha inicializados con `archived_at = COALESCE(updated_at, created_at, now())` y trigger automático al archivar/desarchivar (`202611240002`).
3. **`V2-A6.b` + `ARQ-01` (`ON DELETE SET NULL` + RPCs):** migración a `ON DELETE SET NULL` en `negocio_id` de `tareas`, `actividades`, `crm_historial_etapas` y `crm_documentos` más RPCs transaccionales `iniciar_desarrollo_desde_negocio`, `archivar_en_cascada` y `registrar_llamada_y_actividad` (`202611240003`).
4. **`PERF-02` (duplicados de email + índices):** script previo `supabase/checks/check_duplicate_emails_contactos.sql` + índice único `lower(btrim(email))` e índices parciales (`202611240004`).
5. **`PERF-01.b` (paginación):** patrón `"Cargar más"` con `.range()` de 50 ítems por página y búsqueda SQL `ilike` en `contactos`, `crm_documentos`, `tareas`, `actividades` y `mensajes`.
6. **`ARQ-02` (refactor):** `emailService.ts` único, migración a `src/services/*` (con `storeFallback.ts` como barrel `@deprecated`) y modularización de `InboxView`, `NegocioDetalle`, `ContactoDetalle`, `ActividadesView` y `TareasView`.
7. **Siguiente paso:** Verificar el checklist de **Fase 4** y aplicar/probar las migraciones `202611240001..0004` + `supabase/tests/rls_and_triggers.test.sql` en staging antes de producción.
