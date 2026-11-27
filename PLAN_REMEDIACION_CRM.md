# Plan de Remediación y Lista Única de Pendientes — SYNTX CRM

> Este documento reúne **todo lo que falta** tras el cierre de la Fase 1: lista única consolidada, Fase 2 (decisiones), Fase 3 (BD y arquitectura), Fase 4 (verificación remota) y Backlog funcional v1.0.
>
> Documentos vivos del repositorio: `PLAN_REMEDIACION_CRM.md` · `PROGRESO_REMEDIACION.md` · `PREGUNTAS_PENDIENTES.md` · `AUDITORIA_CRM.md` *(conservado para revisión)* · `README.md` *(operación del proyecto)*.

---

## Revisión pendiente de auditoría (próxima sesión)

- [ ] **Revisar `AUDITORIA_CRM.md` ítem por ítem contra este plan:** `AUDITORIA_CRM.md` se conserva sin cambios para verificar en la próxima sesión que cada hallazgo y recomendación de su texto figura correctamente reflejado aquí.

---

## Reglas de trabajo

1. Commits pequeños por hallazgo (`fix(SEC-02): ...`), leyendo siempre el código real antes de editar.
2. Tras cada bloque: `npx tsc --noEmit`, `npm run lint` (`tsc --noEmit && eslint . --max-warnings=0`) y `npm test`. Mantener **0 errores y 0 warnings**.
3. No aplicar cambios SQL/RLS directo en producción: diseñar migraciones idempotentes con rollback para probar primero en staging.
4. Registrar avances en `PROGRESO_REMEDIACION.md` y dudas nuevas en `PREGUNTAS_PENDIENTES.md`.

---

## Lista Única de Pendientes Consolidada

> **Nota sobre equivalencias `V2-xx`:** Los documentos previos con prefijos `V2-xx` no declaraban una tabla formal frente a los códigos `SEC-xx`/`BUG-xx`/`INC-xx`/`PERF-xx`/`ARQ-xx`; las equivalencias indicadas abajo son inferencias verificadas por archivos y síntomas coincidentes.
> **Ítem descartado:** `V2-M7` (*Descartado: aparecía listado sin definición propia tras eliminarse las auditorías V2; el bloque de sanitización HTML/URLs/CSV quedó cubierto en Fase 1.A*).

### 1. Seguridad, Bugs, Consistencia, Arquitectura y Rendimiento

| ID (y alias V2 inferido) | Estado | Evidencia / Situación actual | Encaje en Plan |
|---|---|---|---|
| **`INC-03.a`** — Fallback global de `tarea_activa` en automatizaciones | **hecho** | Decisión tomada (`false`). `automations.ts`, `PlantillasAutomaticasTab.tsx`, `PlantillaAutomaticaModal.tsx` y `usePlantillasAutomaticas.ts` requieren `tarea_activa === true` (`automations.test.ts`). | Fase 2 (cerrado) |
| **`INC-03.b`** *(parte de `V2-A6`)* — Columna `archived_at` para purga | **hecho** *(en repo)* | Migración `202611240002_inc03b_archived_at_and_purge.sql`, `supabase/schema.sql`, `mantenimientoService.ts`, `tareasService.ts` y `MantenimientoArchivadosModal.tsx` (`purgarArchivados.test.ts`, `sqlMigrationsSync.test.ts`). Falta ejecutar en staging (Fase 4). | Fase 3.2 (listo) |
| **`CAL-01.a`** — Refactor mínimo de `send-email` para habilitar `deno test` | **hecho** | Lógica extraída a `supabase/functions/send-email/handler.ts`, `index.ts` delega sin alterar el envío, `index.test.ts` habilitado y cubierto en Vitest (`sendEmailHandler.test.ts`). | Fase 2 (cerrado) |
| **`CAL-01.b`** — Tests automáticos SQL/RLS contra Postgres | **hecho** *(en repo)* | Suite `supabase/tests/rls_and_triggers.test.sql` y `supabase/tests/README.md` (`sqlMigrationsSync.test.ts`). Falta ejecutar contra Postgres/Supabase CLI en staging (Fase 4). | Fase 3.7 (listo) |
| **`CAL-02.a`** — Corrección manual de `metadata.json` | **pendiente** *(usuario)* | `index.html`, `README.md`, `links.ts`, `DocumentoModal.tsx` y `PDFPreviewModal.tsx` actualizados. `metadata.json` queda para ajuste manual del usuario (texto exacto en `PREGUNTAS_PENDIENTES.md`). | Manual del usuario |
| **`CAL-02.b`** — Reducción progresiva de warnings ESLint (`D-06`) | **hecho** | Todas las reglas del plan promovidas a `error` en `eslint.config.js` y fijado `--max-warnings=0` en `package.json` (**0 errores, 0 warnings**). | Fase 2 (`D-06`, cerrado) |
| **`SEC-02`** + **`SEC-01` (servidor)** *(≈ `V2-C2` srv, `V2-C3`, `V2-M6`)* | **parcial** | `D-01.1` (solo `admin`/`agent`), `D-01.2` (cualquier email válido), `D-01.4` (sin rate limit), `D-01.5` (HTML construido y escapado exclusivamente en servidor) y `V2-M6` (errores sanitizados) **hechos** en `handler.ts`, `automations.ts` y `useMensajes.ts` (`sendEmailHandler.test.ts`, `automations.test.ts`). Solo falta **`D-01.3`** (CORS diferido a lo último). | Fase 2 (`D-01`) |
| **`SEC-04`** *(≈ `V2-A7`)* — RBAC por rol en frontend | **hecho** | `D-02.1` (`perfil`, `rol`, `isAdmin`, `isAgent`, `isViewer`, `canWrite`, `canDeleteRecord` propio para `agent`), `D-02.2` (modo `Mixto` en toda la UI) y `D-02.3` (bloqueo/signOut automático si falta fila en `perfiles`) **hechos** (`AuthContext.test.tsx`, `RbacMixto.test.tsx`). | Fase 2 (`D-02`, cerrado) |
| **`INC-01`** + **`ARQ-01`** *(≈ `V2-A2`)* — Conversión Negocio→Proyecto y RPC transaccionales | **hecho** *(en repo)* | Fase 2 (`D-03.1..D-03.4`) hecha (`projectConversion.test.ts`). Fase 3 (`ARQ-01`): migración `202611240003_arq01_inc01_v2a6b_cascades_and_rpcs.sql` + `proyectosService.ts`, `mantenimientoService.ts`, `actividadesService.ts` y `projectConversion.ts` (`rpcAndCascades.test.ts`, `sqlMigrationsSync.test.ts`). Falta aplicar en staging (Fase 4). | Fase 3.3 (listo) |
| **`INC-02`** — Estado `'aceptado'` y métricas documentales | **hecho** | `D-04.1` (fusionar `'aceptado'` con `'aprobado'`), `D-04.2` (`presupuesto` + `propuesta` unificado en *"Total Cotizado"* y tasa de aprobación), `D-04.3` (agrupación por moneda) y `D-04.4` (excluir `'cancelada'` con `isTaskOpen`) **hechos** en `src/lib/documentMetrics.ts`, `useDocumentos.ts`, `DocumentosView.tsx`, `ChartsView.tsx` y `ContactoDetalle.tsx` (`documentMetrics.test.ts`). | Fase 2 (`D-04`, cerrado) |
| **`SEC-05.a`** — Ocultar stack trace en producción (`ErrorBoundary`) | **hecho** | Condicionado a `import.meta.env.DEV` y verificado en `ErrorBoundary.test.tsx`. | Fase 1.A (cerrado) |
| **`SEC-05.b`** *(≈ parte pendiente de `V2-A1`)* — Retiro de espejos PII en `localStorage` | **hecho** | `D-05.1`: retirados los espejos de tablas PII en `localStorage` (`storeFallback.ts`, `useNegocios.ts`, `useProyectos.ts`); solo persisten preferencias de UI en `CRMContext.tsx` (`useNegocios.test.tsx`, `taskCompletionReset.test.ts`). | Fase 2 (`D-05`, cerrado) |
| **`ARQ-03`** *(≈ parte pendiente de `V2-A4`)* — Automatizaciones dependientes de `localStorage` | **hecho** | `D-05.2`: `plantillas_automaticas` precargadas en memoria desde Supabase (`AuthContext.tsx`, `ensurePlantillasAutomaticasLoaded()` en `automations.ts` y `projectConversion.ts`, cubierto en `usePlantillasAutomaticas.test.tsx`). | Fase 2 (`D-05`, cerrado) |
| **`SEC-07.a`** — Validación UUID antes de filtros `.or()` | **hecho** | `sanitizeUUID` en `storeFallback.ts` (`storeFallbackOrValidation.test.ts`). | Fase 1.A (cerrado) |
| **`SEC-07.b`** — RLS `crm_historial_etapas` y protección `perfiles.email` | **hecho** *(en repo)* | Migración `202611240001_sec07b_historial_rls_and_perfiles_email.sql` y `supabase/schema.sql` (`crm_historial_etapas` solo lectura + triggers `SECURITY DEFINER`, bloqueo de edición de `perfiles.email`; `sqlMigrationsSync.test.ts`). Falta aplicar en staging (Fase 4). | Fase 3.1 (listo) |
| **`V2-A6.a`** — Bloquear fallback destructivo de purga ante error `42501` | **hecho** | `purgarRegistrosArchivadosStorage` propaga `42501` (`purgarArchivados.test.ts`). | Pre-Fase 1 (V2) |
| **`V2-A6.b`** — Migración SQL `ON DELETE CASCADE` → `ON DELETE SET NULL` | **hecho** *(en repo)* | Migración `202611240003_arq01_inc01_v2a6b_cascades_and_rpcs.sql` y `supabase/schema.sql` pasan `negocio_id` de `tareas`, `actividades`, `crm_historial_etapas` y `crm_documentos` a `ON DELETE SET NULL` (`sqlMigrationsSync.test.ts`). Falta aplicar en staging (Fase 4). | Fase 3.3 (listo) |
| **`V2-A6.c`** — Estado real de `schema.sql`, RLS, triggers y columnas en BD remota | **por verificar** | No comprobable desde el código; requiere verificación directa en Supabase. | Fase 4 (#1, #2) |
| **`PERF-02`** — Índices compuestos/parciales y unicidad `lower(btrim(email))` | **hecho** *(en repo)* | Migración `202611240004_perf02_indexes_and_unique_email.sql`, `supabase/checks/check_duplicate_emails_contactos.sql` y `supabase/schema.sql` (`sqlMigrationsSync.test.ts`). Impacto runtime y ejecución en staging **por verificar** en Fase 4. | Fase 3.4 (listo) |
| **`PERF-01.a`** — Push-down filtros SQL, chequeo puntual email/`23505`, caché granular tareas | **hecho** | Verificado en `taskCompletionReset.test.ts`, `useTareas.test.tsx` y `criticalHooks.test.tsx`. | Fase 1.D (cerrado) |
| **`PERF-01.b`** *(≈ `V2-M4`)* — Paginación servidor `.range()` y búsqueda `ilike`/FTS | **hecho** | Paginación servidor `.range(from, to)` + búsqueda SQL `ilike` + `LoadMoreBar` en `contactos`, `crm_documentos`, `tareas`, `actividades` y `mensajes` (`serverPagination.test.tsx`). | Fase 3.5 (cerrado) |
| **`ARQ-02`** *(≈ `V2-B6`, `V2-M8`)* — Modularización God Components, servicio único de email y retiro `storeFallback.ts` | **hecho** | `emailService.ts` único, 14 módulos en `src/services/*` (`storeFallback.ts` reducido a barrel `@deprecated`) y descomposición de `InboxView`, `NegocioDetalle`, `ContactoDetalle`, `ActividadesView` y `TareasView`. | Fase 3.6 (cerrado) |

### 2. Verificación en ejecución / Supabase / Hosting (Fase 4)

| Ítem | Estado | Qué validar en remoto |
|---|---|---|
| Schema SQL y políticas RLS activas (`V2-A6.c`) | **por verificar** | Ejecución completa de `supabase/schema.sql` en el proyecto destino (`mynlrzaxlthwsctdvbwa`), ausencia de `"Acceso total publico"` en `pg_policies`, triggers `on_auth_user_created`, `trg_proyectos_log_etapa_change`, `trg_documentos_calcular_totales`, RPC `purgar_registros_archivados` y columnas extendidas de `empresas`. |
| Edge Function `send-email` y Resend | **por verificar** | Despliegue con `verify_jwt`, secrets `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ALLOWED_ORIGINS` y dominio verificado en Resend (SPF/DKIM/DMARC). |
| Supabase Auth | **por verificar** | *Enable signups*, asignación `admin`/`agent` en `perfiles`, `Site URL` y `Redirect URLs` (`/login` local y producción para `PASSWORD_RECOVERY`). |
| Storage privado (`documentos`) | **por verificar** | Bucket `public = false` y políticas por rol sobre `storage.objects`. |
| Realtime y `REPLICA IDENTITY` | **por verificar** | Publicación `supabase_realtime` en las 12 tablas, recepción de valores `old` y filtrado RLS por WebSocket. |
| PostgREST `max_rows` y volumen | **por verificar** | Límite real de filas por respuesta (1000 por defecto) y tamaño actual de tablas. |
| Variables `.env` y cabeceras hosting | **por verificar** | Valores reales de `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DEFAULT_CALCOM_LINK`, `VITE_DEFAULT_MEETING_LINK`, `VITE_DEFAULT_DRIVE_LINK` y CSP/HTTPS en producción. |

---

## FASE 2 — Ejecución tras responder `PREGUNTAS_PENDIENTES.md`

### 2.1 `D-01` — `send-email` (`SEC-02` + `SEC-01` servidor + `CAL-01.a`) · **Parcial**
- **Hecho:** validación de rol `admin`/`agent` contra `public.perfiles` (`D-01.1`), destinatario abierto con formato válido (`D-01.2`), sin rate limit (`D-01.4`), construcción y escape HTML exclusivamente en el servidor (`D-01.5`), errores sanitizados (`V2-M6`) y refactor testeable en `supabase/functions/send-email/handler.ts` (`CAL-01.a`) + tests Deno y Vitest.
- **Diferido al último paso antes del deploy:** aplicar `D-01.3` (`ALLOWED_ORIGINS` CORS).

### 2.2 `D-02` — RBAC en frontend (`SEC-04`) · **Hecho**
- **Hecho:** `AuthContext` (`perfil`, `rol`, `isAdmin`, `isAgent`, `isViewer`, `canWrite`, `canDeleteRecord` en `D-02.1`), bloqueo/signOut automático sin fila en `perfiles` (`D-02.3`), y modo `Mixto` completo en botones y modales administrativos (`D-02.2`, cubierto en `AuthContext.test.tsx` y `RbacMixto.test.tsx`).

### 2.3 `D-03` — Flujo Negocio → Proyecto (`INC-01` lado frontend) · **Hecho**
- **Hecho:** unificado en `src/lib/projectConversion.ts` para Kanban `"Ganado"` e `"Iniciar Desarrollo"` (`D-03.1`), progreso inicial `5%` (`D-03.2`), tareas de kickoff configurables desde `crm_plantillas_automaticas` (`D-03.3`) y UUID independiente vinculado por `negocio_id` (`D-03.4`), cubierto en `projectConversion.test.ts`. *(La migración a RPC SQL transaccional pasa a Fase 3.3).*

### 2.4 `D-04` — Estados de documentos, métricas y KPIs (`INC-02` + complemento `BUG-01`) · **Hecho**
- **Hecho:** fusión de `'aceptado'` con `'aprobado'` (`D-04.1`), unificación de *"Total Cotizado"* y tasa de cierre sobre `presupuesto` + `propuesta` (`D-04.2`), módulo compartido `src/lib/documentMetrics.ts` (`calculateDocumentMetrics`) con agrupación por moneda sin conversiones automáticas (`D-04.3`, `documentMetrics.test.ts`), y exclusión de tareas `'cancelada'` en KPIs (`D-04.4`).

### 2.5 `D-05` — Cachés PII en `localStorage` (`SEC-05.b`) y automatizaciones (`ARQ-03`) · **Hecho**
- **Hecho:** retirados los espejos PII de `localStorage` dejando solo preferencias de UI (`D-05.1`), y precarga en memoria de `plantillas_automaticas` desde Supabase al iniciar sesión y antes de disparar automatizaciones (`D-05.2`).

### 2.6 `D-06` — Estrictitud ESLint (`CAL-02.b`) · **Hecho**
- **Completado (`--max-warnings=0`):** Promovidas a **`error`** todas las reglas del plan (`react-hooks/static-components`, `react-hooks/refs`, `react-hooks/preserve-manual-memoization`, `react-hooks/exhaustive-deps`, `react-hooks/set-state-in-effect`, `react-refresh/only-export-components`, `@typescript-eslint/no-explicit-any`) en `eslint.config.js` y fijado `--max-warnings=0` en `package.json` (**0 errores, 0 warnings**).

---

## FASE 3 — Base de datos y arquitectura (código y migraciones listos; ejecutar en staging)

- **3.1 `SEC-07.b` — RLS `crm_historial_etapas` y `perfiles.email` *(hecho en repo)*:** migración `202611240001_sec07b_historial_rls_and_perfiles_email.sql` + `schema.sql`.
- **3.2 `INC-03.b` — Purga por `archived_at` *(hecho en repo)*:** migración `202611240002_inc03b_archived_at_and_purge.sql` + `schema.sql`, `mantenimientoService.ts`, `tareasService.ts` y `MantenimientoArchivadosModal.tsx`.
- **3.3 `ARQ-01` + `INC-01` + `V2-A6.b` — RPC transaccionales y cascadas seguras *(hecho en repo)*:** migración `202611240003_arq01_inc01_v2a6b_cascades_and_rpcs.sql` (`iniciar_desarrollo_desde_negocio`, `archivar_en_cascada`, `registrar_llamada_y_actividad`, `ON DELETE SET NULL` en `negocio_id`) + `proyectosService.ts`, `mantenimientoService.ts`, `actividadesService.ts` y `projectConversion.ts`.
- **3.4 `PERF-02` — Índices y unicidad case-insensitive *(hecho en repo)*:** migración `202611240004_perf02_indexes_and_unique_email.sql` + `supabase/checks/check_duplicate_emails_contactos.sql`.
- **3.5 `PERF-01.b` — Paginación servidor *(hecho)*:** `.range(from, to)` + búsqueda `ilike` + `LoadMoreBar` en `contactos`, `crm_documentos`, `tareas`, `actividades` y `mensajes` (`serverPagination.test.tsx`).
- **3.6 `ARQ-02` — Modularización y capa de datos *(hecho)*:** `emailService.ts` unificado, migración a `src/services/*` (`storeFallback.ts` reducido a barrel `@deprecated`), y descomposición de `InboxView`, `NegocioDetalle`, `ContactoDetalle`, `ActividadesView` y `TareasView`.
- **3.7 `CAL-01.b` — Tests de integración SQL/RLS *(hecho en repo)*:** `supabase/tests/rls_and_triggers.test.sql` + `supabase/tests/README.md` para ejecutar contra Postgres/Supabase CLI en staging.

---

## Backlog Funcional v1.0 (íntegro, sin priorizar)

Funcionalidades de producto del backlog v1.0 (secciones 1 a 8 completas, sin priorizar; se anota estado actual cuando ya existe avance parcial verificado en código):

### 1. Módulo de Configuración, Perfil y Equipo (`/configuracion`)
Hoy no existe ruta `/configuracion` en `src/App.tsx`:
- **Mi Perfil:** edición de nombre completo, avatar, contraseña y firma personal para correos salientes desde `InboxView`.
- **Gestión de Equipo real (reemplazo de `TEAM_MEMBERS` fijo):** *(asignación por `usePerfiles` ya implementada en `QuickCreateContactForm`, `QuickCreateDealForm` y `QuickCreateTaskForm`; falta pantalla de administración de equipo y filtros rápidos tipo "Mis negocios" / "Mis tareas")*.
- **Datos de la Organización:** configurar nombre comercial, datos fiscales y logo/pie para los presupuestos PDF, además de la moneda principal de reportes.
- **Enlaces de trabajo editables en UI:** *(hoy configurables vía `VITE_DEFAULT_CALCOM_LINK`, `VITE_DEFAULT_MEETING_LINK` y `VITE_DEFAULT_DRIVE_LINK` en `.env`; falta pantalla para editarlos desde la app)*.
- **Configuración de Pipelines y SLAs:** ajustar desde UI los días límite de SLA por etapa y textos/requisitos de cada etapa.

### 2. Empresas y Contactos (Gestión y Calidad de Datos)
- **Detección de duplicados y fusión:** avisar si ya existe otro contacto/empresa por email, teléfono o dominio y ofrecer herramienta para fusionar registros conservando historial, negocios y documentos *(hoy solo hay validación de email duplicado al crear en `useContactos.ts`, sin fusión ni detección multi-campo)*.
- **Importación masiva (CSV / Excel):** asistente con mapeo de columnas, vista previa y omisión/actualización de duplicados.
- **Exportación CSV en todos los listados:** extender exportación (hoy en `EmpresasList` y `SLAPanelView`) a `ContactosList`, `NegociosTableView`, `TareasView` y `DocumentosView`.
- **Etiquetas (Tags) y segmentación:** etiquetar contactos/empresas (ej. *VIP*, *Recurrente*, *SaaS*, *Referido*) y guardar filtros rápidos.
- **Campos enriquecidos en Empresas:** *(ya implementado en código y `schema.sql`: `cif_nif`, `sector`, `tamano`, `direccion`, `ciudad`, `pais`, `sitio_web`, `email_general`; falta validar en BD remota)*.

### 3. Pipeline de Ventas y Negocios
- **Catálogo de Productos / Servicios reutilizables:** definir servicios o paquetes estándar (nombre, descripción, precio base, moneda) para agregarlos con 1 clic al crear negocios o presupuestos. *(Verificado: no existe aún en `src/` ni `schema.sql`)*.
- **Forecast ponderado y Objetivos comerciales:** calcular ingresos esperados según `valor * probabilidad` y definir metas mensuales/trimestrales con barra de cumplimiento en Dashboard/Analíticas.
- **Análisis de motivos de pérdida:** reporte y filtro sobre `motivo_perdida` para visualizar por qué se pierden ventas.
- **Cambio rápido de etapa en móvil:** botón/menú directo de cambio de etapa en `NegocioCard` para pantallas táctiles sin depender del drag & drop.
- **Duplicar oportunidad:** crear rápidamente una nueva oportunidad copiando contacto, empresa y datos base.

### 4. Cotizaciones, Presupuestos y Documentos PDF
- **Envío directo del presupuesto por email:** botón *"Enviar al cliente"* dentro de `DocumentosView` y `PDFPreviewModal` que envíe el documento por email, registre el mensaje en el Inbox del contacto y cambie el estado de `'borrador'` a `'enviado'`. *(Verificado: no existe aún en `src/components/documentos/`, coordinar con `D-01`)*.
- **Clonar / Versionar presupuestos:** generar `v2` de una cotización existente para negociar ajustes sin rehacer ítems.
- **Numeración correlativa configurable:** autogenerar códigos consistentes (`PRES-2026-0001`, `FACT-2026-0001`, etc.) con prefijos editables por tipo de documento.
- **Recordatorios de vencimiento y cobro:** destacar presupuestos próximos a vencer, seguimiento de estados y registro de pagos parciales/anticipos vinculados al proyecto.

### 5. Pipeline de Desarrollo y Seguimiento de Proyectos
- **Plantillas de checklist multipaso por etapa:** configurar listas de tareas/subtareas estándar para Kickoff, QA y Entrega.
- **Accesos rápidos técnicos en tarjeta/detalle:** *(ya implementado en `NegocioCard.tsx:130-177` con `<SafeExternalLink>` para Repo, Staging, Figma y Producción)*.
- **Módulo/Vista de Mantenimiento y Soporte post-entrega:** diferenciar proyectos en garantía o abono mensual recurrente con registro de tickets/incidencias o renovaciones.

### 6. Inbox, Agenda y Automatizaciones
- **Adjuntos y respuesta en hilo desde Inbox:** adjuntar documentos del CRM o archivos locales al redactar un correo en `InboxView` e indicar visualmente si el último mensaje fue respondido/abierto.
- **Selector `entrante`/`saliente` en llamadas rápidas:** *(ya implementado en `QuickCreateNoteForm.tsx` y `NotasView.tsx`)*.
- **Seguimientos diferidos por días (`dias_espera`):** completar el scheduler/ejecución diferida usando `dias_espera` de `crm_plantillas_automaticas` cuando una oportunidad/proyecto pase X días sin movimiento *(el campo ya se persiste separado en `usePlantillasAutomaticas.ts:449`, falta el motor de ejecución)*.
- **Monitor de automatizaciones ejecutadas:** vista legible dentro de `Plantillas` para ver correos/tareas disparados por etapa y reintentar fallos.
- **Flujo post-reunión en Agenda:** botón directo en reuniones pasadas de `AgendaView` para crear minuta/nota o tarea de seguimiento pre-vinculada.

### 7. Tareas, Productividad y Búsqueda
- **Subtareas / Checklists internos dentro de una tarea:** desglosar entregas sin llenar el tablero de micro-tareas sueltas.
- **Tareas recurrentes:** repetir automáticamente tareas semanales/mensuales (facturación, reportes, mantenimiento).
- **Vistas rápidas / Filtros guardados:** accesos como *"Mis tareas de hoy"*, *"Vencidas"*, *"Sin actividad reciente"* en Tareas, Contactos y Negocios.
- **Menciones / Notas colaborativas:** mencionar `@responsable` o asignar notas/minutas con notificación interna.

### 8. Dashboard y Analíticas
- **Conversión a moneda base en reportes:** mantener desglose por moneda (`USD · EUR · ARS`) y ofrecer total unificado en moneda principal con tasas configurables.
- **Embudos y tiempos reales de ciclo:** tasa de conversión paso a paso entre etapas, tiempo promedio de cierre de venta y duración media de proyectos, y rendimiento por fuente de lead y responsable.
