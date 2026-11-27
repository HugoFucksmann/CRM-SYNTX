# Auditoría Técnica Completa — SYNTX CRM

**Fecha:** 2026-11-20  
**Alcance:** Inspección estática integral del código fuente del repositorio (esquema SQL, RLS, Edge Function, frontend React/TypeScript, estado con TanStack Query, capa de persistencia/caché, utilidades, configuración, CI y suite de tests).  
**Restricción de auditoría:** Análisis exclusivamente de solo lectura sobre los archivos del repositorio; no se ejecutaron consultas contra una instancia real de Supabase ni se accedió a secretos o variables de entorno de producción. Todo aspecto dependiente de entorno en ejecución se marca explícitamente como **`Requiere verificación en ejecución`**.

---

## 1. Resumen Ejecutivo

### Estado general
**SYNTX CRM** es una aplicación SPA orientada a escritorio/web (React 19 + TypeScript + Vite 6 + TanStack Query v5 + Tailwind CSS v4) respaldada directamente por **Supabase** (Auth, PostgreSQL con Row Level Security, Realtime, Storage privado) y una **Edge Function en Deno** (`send-email`) conectada a Resend.

En iteraciones previas (`V1`/`V2`, documentadas en el propio repositorio) se corrigieron aspectos base importantes: eliminación de credenciales por defecto en cliente, esquema SQL con RLS por roles (`admin`, `agent`, `viewer`), bucket privado con URLs firmadas, triggers de historial de etapas y limpieza básica de `localStorage` al cerrar sesión. Además, las verificaciones locales estáticas y unitarias actuales pasan sin errores bloqueantes:
- `npx tsc --noEmit`: **0 errores**
- `npm run lint`: **0 errores, 240 warnings** (`@typescript-eslint/no-explicit-any` y reglas de `eslint-plugin-react-hooks` rebajadas a `warn`)
- `npm test` (`vitest run`): **26 archivos de test, 84 tests aprobados** (todos mediante mocks in-memory/`jsdom`, sin pruebas de integración contra Supabase o Deno).

Sin embargo, el análisis del código actual revela **brechas críticas de seguridad en el canal de correo saliente, ausencia de autorización por rol en la interfaz, falta de atomicidad transaccional en flujos comerciales clave, inconsistencias de dominio entre Ventas/Desarrollo/Documentos y un modelo de carga completa en memoria sin paginación** que compromete seguridad y escalabilidad conforme crezca el volumen de datos.

### Los 5 riesgos principales
1. **[Crítico — Seguridad] Inyección HTML / XSS en correos salientes (`send-email` + `automations.ts` + `useMensajes.ts`):** La Edge Function `send-email` solo escapa HTML cuando no recibe `payload.html`, pero ambos clientes (`automations.ts` y `useMensajes.ts`) construyen e envían `html` mediante interpolación directa de strings sin escapar asunto, cuerpo ni nombres de contacto/proyecto.
2. **[Crítico — Seguridad] Edge Function `send-email` sin control de rol (RBAC), sin validación de destinatario y con CORS abierto (`*`):** Cualquier usuario autenticado —incluido un `viewer` de solo lectura en RLS— puede invocar `send-email` para enviar correos externos arbitrarios a cualquier dirección sin validación de pertenencia a un contacto del CRM ni rate limiting.
3. **[Alto — Seguridad] Enlaces externos `<a href={...}>` sin sanitizar protocolo (`javascript:`/`data:`) y ausencia total de RBAC en UI:** Aunque existe `openExternalUrl()`, múltiples vistas renderizan URLs almacenadas en base de datos directamente en atributos `href`, habilitando XSS almacenado al hacer clic; además el frontend ignora `perfiles.rol` y expone acciones restringidas (incluyendo purga y automatizaciones) a cualquier usuario.
4. **[Alto — Integridad y Bugs] Operaciones multi-tabla no atómicas, caché `localStorage` frágil sin `try/catch` y flujos divergentes Ventas → Desarrollo:** La conversión de negocio a proyecto desde Kanban (`useNegocios.changeEtapa`) produce un estado distinto a `Iniciar Desarrollo` (`useProyectos.iniciarDesarrollo`), las mutaciones multi-paso carecen de transacciones y pueden fallar *después* de escribir en PostgreSQL debido a llamadas desprotegidas a `localStorage.setItem` con closures obsoletos.
5. **[Alto — Rendimiento y Escalabilidad] Carga completa de todas las colecciones sin paginación + multiplicación por componentes globales:** `TopHeader` monta `GlobalSearch` y `NotificationCenter`, y `Sidebar` monta `useMensajes`/`useTareas`, disparando `select('*')` sin `.limit()`/`.range()` sobre ~12 tablas y almacenando las tablas completas en `localStorage` en texto plano.

### Valoración global
**Estado:** **Apto para entorno interno controlado con equipo pequeño, NO apto para producción abierta o alto volumen sin remediación P0/P1.**  
La base SQL (`supabase/schema.sql`) presenta una arquitectura sólida en integridad referencial y RLS para tablas principales, pero la capa de Edge Function y el acoplamiento cliente-BD (lógica de negocio distribuida en hooks/vistas, caches sin protección, falta de paginación y falta de validación de URLs/HTML) requieren intervención prioritaria antes de escalar usuarios o exponer datos sensibles de clientes.

---

## 2. Mapa de Arquitectura Observado

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND SPA (React 19 + Vite 6)                     │
│  src/pages/*  ──►  src/components/*  ──►  src/context/{Auth,CRM,Toast}     │
│                         │                                                  │
│                         ▼                                                  │
│         TanStack Query v5 + Hooks de Dominio (src/hooks/use*.ts)           │
│         • Cache en memoria + persistencia síncrona/manual en localStorage   │
│         • Suscripción Realtime global singleton (src/hooks/useRealtime.ts) │
│                         │                                                  │
│            ┌────────────┴───────────────────────────┐                      │
│            ▼                                        ▼                      │
│   src/lib/storeFallback.ts                src/lib/automations.ts           │
│   (CRUD dual/queries directas Supabase)   (Reglas de etapa en localStorage)│
└────────────┬──────────────────────────────┬────────────────────────────────┘
             │ HTTPS / WSS (Anon Key + JWT) │ HTTPS POST (Bearer JWT)
             ▼                              ▼
┌──────────────────────────────┐  ┌──────────────────────────────────────────┐
│     SUPABASE BACKEND         │  │ SUPABASE EDGE FUNCTION (Deno)            │
│ • Auth (JWT + onAuthChange)  │  │ supabase/functions/send-email/index.ts   │
│ • PostgreSQL (14 tablas,     │  │ • Valida JWT vía auth.getUser()          │
│   RLS por rol, triggers,     │  │ • Envía vía api.resend.com/emails        │
│   RPC purgar_registros_...)  │  └──────────────────────────────────────────┘
│ • Realtime (12 tablas)       │
│ • Storage privado:           │
│   bucket 'documentos'        │
└──────────────────────────────┘
```

- **Módulos funcionales:** Autenticación (`AuthContext`, `LoginPage`, `ProtectedRoute`), Directorio B2B (`Empresas`, `Contactos`), Pipelines (`Negocios` Ventas, `Proyectos` Desarrollo), Comunicaciones (`Inbox`, `Plantillas`, `PlantillasAutomaticas`), Operaciones (`Agenda`, `Tareas`, `Notas`, `Actividades`), Documentación (`Documentos`, generación local PDF con `jspdf`, ZIP con `jszip`, File System Access API) y Analíticas (`ChartsView`, `SLAPanelView`).
- **Patrón de datos dual:** Algunos hooks consultan `supabase` directamente (`useEmpresas`, `useContactos`, `useNegocios`, `useProyectos`, `useMensajes`, `usePerfiles`, `usePlantillasAutomaticas`) mientras otros delegan en `src/lib/storeFallback.ts` (`useTareas`, `useActividades`, `useNotas`, `useReuniones`, `useDocumentos`, `usePlantillas`, `useHistorial`).

---

## 3. Hallazgos Agrupados por Categoría

---

### 3.1 Seguridad (SEC)

#### SEC-01 — Inyección de HTML / XSS en correos salientes
- **Severidad:** Crítica
- **Estado:** Confirmado
- **Ubicación:**
  - `supabase/functions/send-email/index.ts:35-42, 115, 138-140, 153`
  - `src/lib/automations.ts:236-247, 262`
  - `src/hooks/useMensajes.ts:68-74`
- **Descripción:** La Edge Function `send-email` define `escapeHtml()` (líneas 35-42), pero solo la aplica cuando `payload.html` está vacío (líneas 138-140). Si el cliente envía `html`, se reenvía íntegro a Resend sin sanitización (línea 153). Tanto `automations.ts` como `useMensajes.ts` construyen `html` interpolando directamente `${subject}`, `${body}`, `${contacto.nombre}`, `${asunto}`, `${contenido}` y `${resolvedNombreProyecto}` sin escapar caracteres HTML.
- **Impacto:** Un atacante o contacto que introduzca payloads HTML en su nombre, nombre de empresa, asunto o cuerpo de mensaje puede inyectar contenido arbitrario (formularios falsos, enlaces de phishing, píxeles de rastreo o suplantación visual de marca) en correos enviados desde el dominio oficial `RESEND_FROM_EMAIL`.
- **Evidencia:**
  - `supabase/functions/send-email/index.ts:138-140`: `const finalHtml = htmlContent || \`<div ...>${escapeHtml(textContent)}</div>\`;`
  - `src/lib/automations.ts:241-245`: interpola `${subject}`, `${body}` y `${contacto.nombre}` sin escape alguno.
  - `src/hooks/useMensajes.ts:69-71`: interpola `${asunto.trim()}`, `${contenido.trim().replace(/\n/g, '<br/>')}` y `${resolvedNombreProyecto}` directamente en HTML.
- **Corrección recomendada:**
  1. En `send-email/index.ts`, eliminar la confianza en `payload.html` arbitrario o aplicar una allowlist estricta / construir la plantilla HTML exclusivamente en el servidor pasando siempre todos los campos dinámicos por `escapeHtml()`.
  2. Escapar en el frontend (`escapeHtml`) antes de interpolar en cualquier plantilla HTML, dejando de enviar HTML crudo desde cliente si el servidor ya renderiza la plantilla oficial.

---

#### SEC-02 — `send-email` carece de validación de rol (RBAC), pertenencia de destinatario, rate limit y tiene CORS abierto (`*`)
- **Severidad:** Crítica
- **Estado:** Confirmado
- **Ubicación:** `supabase/functions/send-email/index.ts:3-7, 70-93, 112-122, 148-194`
- **Descripción:**
  1. `corsHeaders` establece `'Access-Control-Allow-Origin': '*'` (línea 4).
  2. La autenticación verifica únicamente que el JWT sea válido vía `supabaseClient.auth.getUser()` (líneas 83-93), sin consultar `public.perfiles.rol` ni verificar que el usuario sea `admin` o `agent`.
  3. Acepta cualquier dirección en `to/email/recipient` sin verificar que pertenezca a un registro real en `public.contactos` (ni validar UUIDs de `contacto_id`/`negocio_id`/`proyecto_id`), sin límite de longitud de `subject`/`text`/`html` ni control de tasa (rate limiting).
  4. Expone literalmente `resendData.message` (líneas 165-168) y `err.message` (líneas 192-193) al cliente.
- **Impacto:** Un usuario con rol `viewer` (bloqueado para escritura en toda la BD por RLS) puede usar su JWT para utilizar el endpoint como relay de correo saliente arbitrario contra terceros con la reputación del dominio corporativo, consumiendo la cuota de Resend o facilitando abuso/spam.
- **Evidencia:**
  - `supabase/functions/send-email/index.ts:4`: `'Access-Control-Allow-Origin': '*'`
  - `supabase/functions/send-email/index.ts:83-93`: valida `user`, pero no existe ninguna consulta a `perfiles` ni llamada a `es_admin_o_agente()`.
- **Corrección recomendada:**
  1. Consultar `public.perfiles` con el cliente autenticado (o RPC `es_admin_o_agente()`) dentro de `send-email` y devolver HTTP `403` si el usuario es `viewer` o no tiene perfil activo.
  2. Si se provee `contacto_id`, resolver el email destino desde `public.contactos` en servidor en lugar de confiar ciegamente en `payload.to`; restringir o auditar envíos sin `contacto_id`.
  3. Restringir `Access-Control-Allow-Origin` al dominio permitido mediante variable de entorno (`ALLOWED_ORIGIN`), imponer límites de tamaño en `subject`/`contenido` y retornar mensajes genéricos de error en producción sin detalles internos de Resend/Deno.

---

#### SEC-03 — Enlaces `<a href={...}>` dinámicos sin validación de protocolo (`javascript:` / `data:`) y `rel` incompleto
- **Severidad:** Alta
- **Estado:** Confirmado
- **Ubicación:**
  - `src/components/documentos/DocumentosView.tsx:554`
  - `src/components/documentos/PDFPreviewModal.tsx:246`
  - `src/components/negocios/NegocioDetalle.tsx:621, 1173, 1195, 1213, 1231, 1561`
  - `src/components/negocios/NegocioCard.tsx:133, 146, 159, 172, 210`
  - `src/components/negocios/NegociosTableView.tsx:353`
  - `src/components/notifications/NotificationCenter.tsx:219`
  - `src/components/dashboard/DashboardView.tsx:593`
  - `src/components/agenda/AgendaView.tsx:326, 495`
  - `src/components/contactos/ContactoDetalle.tsx:992, 1112`
  - `src/components/inbox/InboxView.tsx:858, 1044`
  - `src/components/empresas/EmpresasList.tsx:578`
  - `src/components/empresas/EmpresaDetalleModal.tsx:289`
- **Descripción:** Aunque `src/lib/utils.ts:255-274` provee `openExternalUrl()` con allowlist `/^(https?:|blob:|mailto:|tel:)/i`, al menos 23 renderizados JSX en 12 componentes enlazan campos editables por el usuario (`url_externa`, `link_reunion`, `link`, `figma_url`, `repositorio_url`, `staging_url`, `produccion_url`, `dominio`, `sitio_web`) directamente en `<a href={campo}>`. Adicionalmente, varios de esos enlaces (`NegocioDetalle.tsx:1563`, `NegociosTableView.tsx:355`, `NotificationCenter.tsx:220`, `EmpresasList.tsx:580`) solo usan `rel="noreferrer"` omitiendo `noopener`. En `EmpresasList.tsx:578` y `NegocioCard.tsx:210`, `.startsWith('http')` no valida `http://` o `https://` estrictamente (ej. `httpX:...` o `javascript:` si se antepone/bypasea; por ejemplo `javascript:alert(1)//http` falla `startsWith`, pero `httpfoo:...` o un `url_externa` directo con `javascript:alert(document.cookie)` en `DocumentosView.tsx:554` o `AgendaView.tsx:326` ejecuta JS en el origen de la aplicación).
- **Impacto:** XSS almacenado por interacción de usuario (1 clic) con acceso completo a `localStorage` (donde además residen el token JWT de Supabase y las cachés PII de clientes).
- **Evidencia:**
  - `src/components/documentos/DocumentosView.tsx:554`: `<a href={doc.url_externa} ...>`
  - `src/components/negocios/NegocioCard.tsx:133,146,159,172`: `href={negocio.repositorio_url}`, `href={negocio.staging_url}`, etc.
  - `src/components/agenda/AgendaView.tsx:326,495`: `href={r.link}`, `href={selectedMeeting.link}`.
- **Corrección recomendada:** Crear un helper compartido `sanitizeExternalUrl(url): string | null` (usando `new URL(...)` y permitiendo solo `https:`/`http:`, o `mailto:`/`tel:` según campo) y un componente `<SafeExternalLink>` que siempre fije `rel="noopener noreferrer"` y no renderice enlace cuando la URL sea inválida. Añadir validación equivalente en formulario/BD (`CHECK (url ~ '^https?://')`).

---

#### SEC-04 — Control de acceso basado en roles (RBAC) ausente en el frontend
- **Severidad:** Alta
- **Estado:** Confirmado
- **Ubicación:**
  - `src/context/AuthContext.tsx:26-33, 61-94`
  - `src/components/mantenimiento/MantenimientoArchivadosModal.tsx:34-52`
  - `src/components/plantillas/PlantillasAutomaticasTab.tsx` (controles de edición/reset admin)
- **Descripción:** `AuthContext` gestiona `session` y `user` de Supabase Auth, pero jamás consulta `public.perfiles` ni expone el `rol` (`admin`, `agent`, `viewer`) ni funciones de autorización en la UI. Como resultado, cualquier usuario autenticado (incluso `viewer` o `agent`) visualiza y puede activar todos los botones de creación, edición, borrado, envío de emails, configuración de plantillas automáticas (restringidas a `admin` en RLS) y purga irreversible de registros (`purgar_registros_archivados`, restringida a `admin` en BD).
- **Impacto:** Degradación de experiencia operativa (fallos 42501/RLS tardíos al pulsar guardar/purgar) y exposición de flujos administrativos a perfiles que no deberían verlos; en el caso específico de `send-email` (SEC-02), el fallo se convierte en bypass efectivo por ausencia de RBAC en servidor.
- **Evidencia:** `src/context/AuthContext.tsx:26-33`: la interfaz `AuthContextType` no incluye `perfil` ni `rol`.
- **Corrección recomendada:** Cargar el perfil actual desde `public.perfiles` dentro de `AuthContext` (expuesto como `perfil`, `rol`, `isAdmin`, `canWrite`), deshabilitar u ocultar acciones de escritura para `viewer` y acciones administrativas (`purgarArchivados`, edición de `crm_plantillas`/`crm_plantillas_automaticas`) para no-`admin`.

---

#### SEC-05 — Exposición de PII en texto plano en `localStorage` y de trazas internas en `ErrorBoundary`
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:**
  - `src/hooks/useEmpresas.ts:28`, `src/hooks/useContactos.ts:39`, `src/hooks/useNegocios.ts:41`, `src/hooks/useProyectos.ts:50`, `src/hooks/useMensajes.ts:160`, `src/lib/storeFallback.ts:90, 109, 717, 828, 945`
  - `src/components/shared/ErrorBoundary.tsx:57-66`
- **Descripción:**
  1. Todas las colecciones del CRM (emails, teléfonos, CIF/NIF, montos, mensajes, notas, documentos) se duplican completas en texto plano en `localStorage` tras cada fetch. Aunque `clearCrmClientStorage()` (`AuthContext.tsx:15-24`) las borra al hacer `signOut` explícito, si el usuario cierra la pestaña sin cerrar sesión o sufre un XSS (SEC-03), toda la base operativa queda accesible en disco/navegador.
  2. `ErrorBoundary` renderiza `this.state.error.toString()` y `this.state.errorInfo.componentStack` en pantalla para cualquier usuario final sin comprobar `import.meta.env.DEV`.
- **Impacto:** Persistencia indebida de datos personales de clientes en equipos compartidos/navegadores y filtración de estructura interna de componentes en producción ante errores de renderizado.
- **Evidencia:**
  - `src/hooks/useContactos.ts:39`: `localStorage.setItem(CONTACTOS_LOCAL_KEY, JSON.stringify(merged));`
  - `src/components/shared/ErrorBoundary.tsx:59-64`: muestra error y `componentStack` sin guarda de entorno.
- **Corrección recomendada:** Eliminar los espejos de colecciones en `localStorage` (TanStack Query ya provee caché en memoria y `storeFallback.ts` ya exige `assertSupabaseReady()`), conservando en `localStorage` únicamente preferencias de UI (`crm_theme`, `crm_sidebar_collapsed`) y eventualmente las reglas síncronas si no se migran a lectura desde QueryClient. Condicionar el detalle técnico de `ErrorBoundary` a `import.meta.env.DEV`.

---

#### SEC-06 — Inyección de fórmulas CSV (CSV Injection) en exportaciones
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:**
  - `src/components/analytics/SLAPanelView.tsx:217-228`
  - `src/components/empresas/EmpresasList.tsx:252-272`
- **Descripción:** Ambas exportaciones a CSV escapan comillas dobles (`"` -> `""`), pero no neutralizan valores que comienzan por `=`, `+`, `-`, `@`, `\t` o `\r` provenientes de campos libres (`nombre_proyecto`, `contacto.nombre`, `empresa.nombre`, `responsable`, `industria`, etc.).
- **Impacto:** Al abrir el archivo `.csv` en Microsoft Excel o LibreOffice Calc, fórmulas maliciosas almacenadas en nombres de cliente/empresa/proyecto pueden ejecutarse en el equipo del operador.
- **Evidencia:** `src/components/analytics/SLAPanelView.tsx:218-220`: `` `"${d.nombre_proyecto.replace(/"/g, '""')}"` ``.
- **Corrección recomendada:** Crear una función `escapeCsvCell(value)` que anteponga un apóstrofe (`'`) si el texto recortado inicia con `/^[=+\-@\t\r]/` antes de envolver en comillas dobles.

---

#### SEC-07 — Sobre-permisos en RLS para `crm_historial_etapas` y actualización de `email` en `perfiles` + interpolación en `.or()` PostgREST
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:**
  - `supabase/schema.sql:1126-1130, 1142-1172`
  - `src/lib/storeFallback.ts:319, 360, 367, 423, 466, 473, 898, 910, 1065, 1083, 1316`
- **Descripción:**
  1. En `schema.sql:1145`, `crm_historial_etapas` está incluida dentro del bucle `op_tbls` (líneas 1142-1172), otorgando a cualquier `agent` permisos directos de `INSERT` y `UPDATE` (sobre cualquier fila, sin restricción de propiedad) y `DELETE` sobre filas con `created_by = auth.uid()`. Sin embargo, la línea 248 declara que es una tabla de auditoría *"gestionada por triggers en BD"* (`SECURITY DEFINER`).
  2. En `schema.sql:1127-1130`, `perfiles_update_admin_or_self` protege el cambio de `rol` vía trigger `trg_fn_protect_perfil_rol` (`611-627`), pero permite al propio usuario alterar su columna `email` en `perfiles`, desincronizándola de `auth.users.email` (usado luego en sincronización de `responsable` en triggers `652, 686`).
  3. En `storeFallback.ts`, varios IDs se interpolan directamente en filtros PostgREST `.or(\`negocio_id.eq.${targetId},proyecto_id.eq.${targetId}\`)` sin pasar previamente por `isValidUUID`/`sanitizeUUID`. Si por URL o parámetro entra un valor con `,` o `.`, altera la sintaxis del filtro PostgREST.
- **Impacto:** Manipulación/falsificación de métricas SLA históricas por parte de agentes vía API REST y vulnerabilidad a manipulación de filtros PostgREST en cliente.
- **Evidencia:**
  - `supabase/schema.sql:1145`: `'crm_historial_etapas'` en `op_tbls`.
  - `src/lib/storeFallback.ts:898`: `query = query.or(\`negocio_id.eq.${targetId},proyecto_id.eq.${targetId}\`);`
- **Corrección recomendada:**
  1. Extraer `crm_historial_etapas` de `op_tbls`: permitir únicamente `SELECT` para usuarios autenticados (las inserciones/actualizaciones las realizan los triggers `SECURITY DEFINER`, o `DELETE` solo `admin`).
  2. En `trg_fn_protect_perfil_rol`, impedir también que un usuario no-`admin` modifique `perfiles.email`.
  3. Validar todo ID con `isValidUUID()` en `storeFallback.ts` antes de interpolarlo en `.or(...)`.

---

### 3.2 Errores y Bugs (BUG)

#### BUG-01 — Tareas con estado `'cancelada'` tratadas como pendientes/vencidas en notificaciones y métricas
- **Severidad:** Alta
- **Estado:** Confirmado
- **Ubicación:**
  - `src/hooks/useNotifications.ts:57`
  - `src/components/dashboard/DashboardView.tsx:107`
  - `src/components/charts/ChartsView.tsx:201, 321-324`
  - `src/components/tareas/TareasView.tsx:97, 153, 156, 812`
  - `src/components/contactos/ContactoDetalle.tsx:207, 266`
- **Descripción:** El modelo y la BD definen cuatro estados de tarea: `'pendiente'`, `'en_progreso'`, `'completada'` y `'cancelada'` (`crm.ts:237`, `schema.sql:184`). Sin embargo, los filtros de "tareas activas/pendientes/vencidas" comprueban únicamente `t.estado !== 'completada'`. Como resultado, toda tarea cancelada con fecha vencida sigue disparando notificaciones de *"Tarea vencida"*, inflando contadores de pendientes en Dashboard, Analíticas y fichas de contacto.
- **Impacto:** Falsos positivos constantes en el Centro de Notificaciones y distorsión en KPIs operativos de cumplimiento de tareas.
- **Evidencia:**
  - `src/hooks/useNotifications.ts:57`: `if (t.estado !== 'completada' && t.fecha_vencimiento)`
  - `src/components/charts/ChartsView.tsx:201`: `const tareasPendientes = filteredTareas.filter(t => t.estado !== 'completada');`
- **Corrección recomendada:** Centralizar un predicado `isTaskOpen(t)` (`t.estado === 'pendiente' || t.estado === 'en_progreso'`) y `isTaskClosed(t)` (`t.estado === 'completada' || t.estado === 'cancelada'`) en `src/lib/utils.ts` o `constants` y reutilizarlo en todos los hooks y vistas.

---

#### BUG-02 — `useReuniones` sintetiza reuniones erróneas desde `proyectos` y mezcla `negocio` con `proyecto`
- **Severidad:** Alta
- **Estado:** Confirmado
- **Ubicación:** `src/hooks/useReuniones.ts:43-44, 97-125`
- **Descripción:**
  1. En las líneas 43-44, al enriquecer reuniones manuales, `const negocio = projId ? allNegocios.find(n => n.id === projId) : null;` busca por `projId` (cuando `r.proyecto_id` puede diferir de `r.negocio_id` en proyectos legacy), y acto seguido `const proyecto = r.negocio || ...` asigna `r.negocio` a la propiedad `proyecto` aunque no sea un `Proyecto`.
  2. En las líneas 97-125, `projectMeetings` intenta crear reuniones "Cal.com" a partir de la tabla `proyectos` comprobando `p.link_reunion || p.etapa === 'reunion_agendada' || p.titulo_reunion`, campos y etapa que pertenecen a `negocios` y **no existen** en la tabla `proyectos` (`schema.sql:116-157`). Además, en la línea 114 asigna `negocio_id: p.id` incluso si `p.negocio_id` es distinto o nulo.
- **Impacto:** Código muerto/inconsistente en el enriquecimiento de reuniones y pérdida de trazabilidad cuando `r.proyecto_id !== r.negocio_id`.
- **Evidencia:** `src/hooks/useReuniones.ts:44`: `const proyecto = r.negocio || (projId ? allProyectos.find(p => p.id === projId) || negocio : null) || null;` y líneas `98-114`.
- **Corrección recomendada:** Resolver por separado `r.negocio_id` contra `allNegocios` y `r.proyecto_id` contra `allProyectos`, y eliminar `projectMeetings` (o leer reuniones únicamente desde `reuniones` y `negocios`).

---

#### BUG-03 — Mutaciones llaman `localStorage.setItem()` sin `try/catch` tras escribir en Supabase y con closures obsoletos
- **Severidad:** Media (Alta en navegadores con almacenamiento limitado o Safari/iFrames restringidos)
- **Estado:** Confirmado
- **Ubicación:**
  - `src/hooks/useNegocios.ts:41, 148, 212-213, 329-330, 378-379`
  - `src/hooks/useProyectos.ts:50, 172, 250-251, 330-331, 523-524`
  - `src/hooks/useEmpresas.ts:28, 94, 147-148, 173-174`
  - `src/hooks/useContactos.ts:39, 210-214`
  - `src/hooks/useMensajes.ts:160`
  - `src/hooks/useNotifications.ts:32, 40`
  - `src/hooks/usePlantillasAutomaticas.ts:421, 426, 556`
  - `src/lib/storeFallback.ts:90, 109, 130, 202, 217, 262, 717, 737, 828, 945`
  - `src/lib/localFileSystem.ts:91`
- **Descripción:** Mientras que `storeFallback.ts:53-77` usa `try/catch` en `upsertArrayCache`/`removeFromArrayCache`, más de 25 llamadas en los hooks y en `storeFallback.ts` invocan `localStorage.setItem(...)` (y `JSON.parse` en `useContactos.ts:212`) sin `try/catch` *después* de completar `INSERT`/`UPDATE`/`DELETE` en Supabase. Además, hooks como `useNegocios`, `useProyectos` y `useEmpresas` leen los arrays del closure del render (`allNegocios`, `allProyectos`, `empresas`) dentro de `mutationFn`.
- **Impacto:**
  1. Si `localStorage` excede su cuota (`QuotaExceededError`, ~5 MB típico, muy probable dado que se cachean todas las tablas completas con joins) o está deshabilitado por privacidad, la mutación lanza excepción **después de haber persistido en Postgres**, mostrando error falso al usuario o provocando reintentos duplicados.
  2. Usar el array del closure sobrescribe la caché local con un snapshot potencialmente obsoleto o vacío si la mutación se ejecuta antes de resolverse la query o de forma concurrente.
- **Evidencia:** `src/hooks/useNegocios.ts:148`: `localStorage.setItem(NEGOCIOS_LOCAL_KEY, JSON.stringify([created, ...allNegocios]));` (inmediatamente tras `supabase.from('negocios').insert(...)`).
- **Corrección recomendada:** Eliminar la persistencia redundante en `localStorage` (o encapsularla en un helper seguro `safeSetStorage` con `try/catch` que nunca haga fallar una mutación ya confirmada en servidor, leyendo de `queryClient.getQueryData()` en lugar de closures).

---

#### BUG-04 — `renderTemplateText` vulnerable a re-interpolación en cadena y secuencias especiales `$&`/`$$`
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:** `src/hooks/usePlantillas.ts:20-43`
- **Descripción:** `renderTemplateText` itera sobre `Object.entries({ ...defaultVars, ...vars })` mutando `result` paso a paso con `result = result.replace(regex, val)`.
  1. Si un valor previo (por ejemplo `nombre` o `proyecto`) contiene `{{empresa}}`, la iteración posterior sustituirá esa cadena involuntariamente.
  2. `String.prototype.replace(regex, string)` interpreta secuencias especiales en `val` (`$$`, `$&`, `` $` ``, `$'`, `$1`). Por ejemplo, un proyecto con valor o texto `"Plan $$100"` o `"A $& B"` corrompe el mensaje final.
  3. `key` se inserta sin escapar metacaracteres en `new RegExp(...)`.
- **Impacto:** Corrupción de textos en presupuestos/emails (especialmente montos o cadenas con `$`) y posible sustitución inesperada de variables entre campos.
- **Evidencia:** `src/hooks/usePlantillas.ts:35-40`: `result = result.replace(regex, val);` dentro de `.forEach(...)`.
- **Corrección recomendada:** Reemplazar en una única pasada usando un mapa normalizado y función de reemplazo:
  `templateText.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (full, k) => resolvedMap[k.toLowerCase()] ?? full)`.

---

#### BUG-05 — `useRealtime` singleton retiene el `callbacksRef` de la primera instancia suscriptora
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:** `src/hooks/useRealtime.ts:88-153, 185-432`
- **Descripción:** `useRealtime` usa un canal singleton de módulo (`activeChannel`) y `sharedCallbacks`. Sin embargo, las 12 suscripciones `channel.on('postgres_changes', ...)` definidas cuando se crea el canal (líneas 175-432) leen `callbacksRef.current` (ref **por instancia** del componente que creó `activeChannel`), NO `sharedCallbacks`. Si la primera instancia que creó el canal se desmonta mientras permanece montada otra instancia (`subscriberCount > 0`), `activeChannel` sigue vivo pero ejecutando handlers con `callbacksRef` de una instancia desmontada (que deja de actualizarse ante cambios de `info` o `QueryClient`).
- **Impacto:** Riesgo de usar referencias obsoletas si `useRealtime` se monta desde múltiples componentes o se re-monta condicionalmente durante la vida de la app.
- **Evidencia:** `src/hooks/useRealtime.ts:151-153` retorna temprano si `activeChannel` ya existe, mientras `185-186, 226-227, 258-259, 285-286...` leen `callbacksRef.current` en lugar de `sharedCallbacks`.
- **Corrección recomendada:** Usar exclusivamente `sharedCallbacks` (verificando nulidad) dentro de todos los callbacks de `channel.on(...)`, o mantener `useRealtime` montado una sola vez en el nivel raíz autenticado (`Layout.tsx`) prohibiendo múltiples instancias concurrentes.

---

#### BUG-06 — Botón `+ Nuevo Proyecto` en Pipeline de Desarrollo abre el formulario en modo Ventas y `useMensajes.vincularProyectoMutation` lee closure obsoleto
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:**
  - `src/pages/PipelineDesarrolloPage.tsx:78`
  - `src/components/shared/QuickCreateModal.tsx:58, 123-128`
  - `src/components/shared/quick-create/QuickCreateDealForm.tsx:28`
  - `src/hooks/useMensajes.ts:486-492`
- **Descripción:**
  1. En `PipelineDesarrolloPage.tsx:78`, el botón **"Nuevo Proyecto"** llama `openQuickCreate('negocio')`. Aunque `QuickCreateModal` también tiene una pestaña `"Proyecto"` (`openQuickCreate('proyecto')`), `<QuickCreateDealForm>` no recibe ningún prop inicial de pipeline y siempre inicializa `useState<PipelineTipo>('ventas')` (línea 28). Si el usuario no cambia manualmente el selector interno, crea un negocio en Ventas en lugar de un proyecto en Desarrollo.
  2. En `src/hooks/useMensajes.ts:486`, `vincularProyectoMutation` busca `allMensajes.find(m => m.id === mensajeId)` desde el closure de render para fusionar `metadata`, en lugar de consultar `queryClient.getQueryData(['mensajes'])` o la fila actual en BD.
- **Impacto:** Creación accidental de registros en el pipeline equivocado desde la vista de Desarrollo y posible pérdida de claves en `mensajes.metadata` al vincular proyectos si la lista en memoria no está fresca.
- **Evidencia:** `src/pages/PipelineDesarrolloPage.tsx:78` (`openQuickCreate('negocio')`) y `src/components/shared/quick-create/QuickCreateDealForm.tsx:28` (`useState<PipelineTipo>('ventas')`).
- **Corrección recomendada:** Pasar `initialPipeline={quickCreateType === 'proyecto' ? 'desarrollo' : 'ventas'}` desde `QuickCreateModal` a `QuickCreateDealForm` y cambiar `PipelineDesarrolloPage.tsx:78` a `openQuickCreate('proyecto')`. En `vincularProyectoMutation`, leer `metadata` actual desde `queryClient.getQueryData` o desde Supabase antes de actualizar.

---

### 3.3 Inconsistencias (INC)

#### INC-01 — Dos flujos divergentes para convertir Negocio → Proyecto y colisión de identidad `proyecto.id = negocio.id`
- **Severidad:** Alta
- **Estado:** Confirmado
- **Ubicación:**
  - `src/hooks/useNegocios.ts:287-326` (`changeEtapaMutation` hacia `'ganado'`)
  - `src/hooks/useProyectos.ts:352-461` (`iniciarDesarrollo`)
  - `src/lib/storeFallback.ts:1302-1392` (`convertirNegocioAProyectoStorage`)
  - `src/hooks/useProyectos.ts:608-669` (`useProyectoDetalle`)
  - `src/App.tsx:120-121`
- **Descripción:**
  1. Mover un negocio a `'ganado'` vía Kanban (`useNegocios.changeEtapa`) llama `convertirNegocioAProyectoStorage` con `progresoInicial: 0`, dispara automatización con `pipeline: 'ventas'` y `etapa: 'ganado'`, y **no crea** las 3 tareas de kickoff de ingeniería. En cambio, pulsar **"Iniciar Desarrollo"** (`useProyectos.iniciarDesarrollo`) marca el negocio como `'ganado'`, convierte con `progresoInicial: 5`, crea **3 tareas hardcoded** (`423-427`) y dispara automatización de `pipeline: 'desarrollo'` (`etapa: 'inicio_proyecto'`, `443-451`).
  2. `convertirNegocioAProyectoStorage` asigna `id: deal.id` y `negocio_id: deal.id` (`storeFallback.ts:1346-1348`). Al mismo tiempo, tanto `/negocios/:id` como `/proyectos/:id` (`App.tsx:120-121`) renderizan `NegocioDetallePage`, que usa `useProyectoDetalle(id)`. Como `useProyectoDetalle` consulta primero `proyectos` (`619-623`), una vez convertido el negocio deja de ser accesible la vista comercial `/negocios/:id` como entidad separada.
- **Impacto:** Comportamiento incoherente según el camino de usuario (drag-and-drop vs botón de kickoff), duplicación de reglas de creación de tareas (hardcoded + plantillas automáticas) y mezcla de identidad entre `negocios` y `proyectos`.
- **Evidencia:** `useNegocios.ts:304` (`progresoInicial: 0`) vs `useProyectos.ts:418,423-437` (`progresoInicial: 5` + 3 tareas fijas).
- **Corrección recomendada:** Unificar ambos flujos en una sola función/RPC transaccional de conversión y delegar la creación de tareas iniciales exclusivamente en `crm_plantillas_automaticas` (eliminando el array hardcoded). Si se mantiene `id = deal.id`, diferenciar explícitamente en ruta si se visualiza la ficha comercial o de delivery.

---

#### INC-02 — Estados de Documentos (`'aceptado'`) y métricas financieras inconsistentes entre Schema, Hook y Vistas
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:**
  - `supabase/schema.sql:325-327` y `src/types/crm.ts:507`
  - `src/hooks/useDocumentos.ts:122, 138-144`
  - `src/components/documentos/DocumentosView.tsx:46-71, 141-154`
  - `src/components/charts/ChartsView.tsx:167-178, 238-265`
- **Descripción:**
  1. El esquema SQL y `crm.ts` admiten 5 estados (`borrador`, `enviado`, `aprobado`, `rechazado`, `aceptado`), pero `useDocumentos.updateEstado` solo acepta 4 (omitiendo `'aceptado'`), `DocumentosView.ESTADOS_CONFIG` tampoco define `'aceptado'`, y `ChartsView.quotationStatusData` acumula `'aceptado'` en `statusCounts` (líneas 248-252) pero luego lo descarta en el array devuelto (líneas 258-264). Además, `updateEstadoMutation` (`useDocumentos.ts:125`) re-envía todo el documento vía `saveDocumentoStorage({ ...target, estado })` en vez de un `UPDATE` parcial de `estado`.
  2. El cálculo de **"Total Cotizado"** difiere en los 3 sitios: `useDocumentos.ts:139` filtra `['presupuesto', 'propuesta']` y suma montos directamente sin distinguir monedas (`USD`/`EUR`/`ARS`); `DocumentosView.tsx:141` filtra `['presupuesto', 'propuesta', 'factura']` usando `formatCurrencyTotals`; y `ChartsView.tsx:167` incluye **todos** los tipos de documento (contratos, NDAs, briefs, enlaces).
- **Impacto:** Cifras económicas contradictorias entre el módulo de Documentos y el panel de Analíticas, y pérdida visual de documentos en estado `'aceptado'`.
- **Evidencia:** `useDocumentos.ts:138-140` vs `DocumentosView.tsx:141` vs `ChartsView.tsx:167-169, 258-264`.
- **Corrección recomendada:** Estandarizar si `'aceptado'` se unifica con `'aprobado'` (o se soporta completamente en UI/hook/gráficos) y extraer una única función pura de métricas documentales en `src/lib/` compartida por `useDocumentos`, `DocumentosView` y `ChartsView`, siempre agrupando por moneda.

---

#### INC-03 — Criterio de purga usa `created_at` en lugar de fecha de archivado, y defaults contradictorios en plantillas
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:**
  - `supabase/schema.sql:885, 890, 895`
  - `src/lib/storeFallback.ts:571, 580, 588`
  - `src/components/mantenimiento/MantenimientoArchivadosModal.tsx:136-140`
  - `src/hooks/usePlantillasAutomaticas.ts:450 vs 482`
  - `src/lib/automations.ts:50` vs `src/hooks/usePlantillasAutomaticas.ts:492-524`
- **Descripción:**
  1. Ni `negocios`, `proyectos` ni `tareas` tienen columna `archived_at`. Tanto la RPC SQL (`schema.sql:885-895`) como el fallback y la previsualización en `MantenimientoArchivadosModal` determinan si un registro archivado se purga comparando **`created_at <= cutoffDate`**. Un proyecto activo durante 120 días que se archive hoy será candidato inmediato a borrado permanente con una retención de 90 días.
  2. En `usePlantillasAutomaticas.ts`, `mapDbRowToPlantilla` asigna `tarea_activa` por defecto a `false` si falta en `condiciones` (línea 450), mientras `buildDbPayloadFromPlantilla` lo serializa con `plantilla.tarea_activa !== false` (`true` por defecto, línea 482).
  3. `automations.ts:50` lee reglas síncronamente desde `localStorage` (`getPlantillasAutomaticasStorage()`); si un usuario inicia sesión en un navegador limpio y avanza una etapa antes de haber abierto la pantalla de Plantillas (o antes de que `usePlantillasAutomaticas` haya poblado `localStorage`), ejecutará las reglas hardcoded `DEFAULT_PLANTILLAS_AUTOMATICAS` ignorando la configuración guardada en Supabase.
- **Impacto:** Riesgo de borrado prematuro de registros recién archivados y comportamiento no determinista de automatizaciones según caché local del navegador.
- **Evidencia:** `supabase/schema.sql:885`: `WHERE archivado = true AND created_at <= v_cutoff;` y `src/lib/automations.ts:50`: `getPlantillasAutomaticasStorage()`.
- **Corrección recomendada:** Agregar columna `archived_at timestamptz` actualizada por trigger cuando `archivado` pase a `true` y basar la purga en `archived_at <= v_cutoff`. En `automations.ts`, consultar Supabase (`fetchPlantillasAutomaticasStorage()`) cuando no exista caché fresca en `QueryClient` antes de ejecutar la automatización.

---

#### INC-04 — Contador de tareas en `Sidebar` omite `'en_progreso'` y desajuste de nombre de proyecto en ZIP/PDF
- **Severidad:** Baja
- **Estado:** Confirmado
- **Ubicación:**
  - `src/components/layout/Sidebar.tsx:31`
  - `src/lib/localFileSystem.ts:209`
  - `src/lib/pdfGenerator.ts:115`
  - `src/pages/PipelineVentasPage.tsx:98`
- **Descripción:**
  1. `Sidebar.tsx:31` llama `useTareas({ estado: 'pendiente' })`, excluyendo tareas `'en_progreso'` del badge lateral (mientras el resto del CRM cuenta `pendiente` + `en_progreso`).
  2. `localFileSystem.ts:209` (exportación ZIP) y `pdfGenerator.ts:115` (generación PDF) resuelven el nombre del proyecto usando `doc.negocio?.nombre_proyecto` e ignoran `doc.proyecto?.nombre` cuando el documento pertenece directamente a un proyecto de Desarrollo sin `negocio` cargado.
  3. `PipelineVentasPage.tsx:98` pasa `defaultTab="proyectos"` (correcto según la unión `'proyectos' | 'tareas' | 'purga'`, aunque la etiqueta en UI y título dicen "proyectos archivados" cuando en Ventas son oportunidades).
- **Impacto:** Badges inconsistentes con la vista de Tareas y carpetas/PDFs de proyectos de desarrollo etiquetados como `'General'` o `'Desarrollo de Software SYNTX'`.
- **Evidencia:** `src/components/layout/Sidebar.tsx:31` (`useTareas({ estado: 'pendiente' })`), `src/lib/pdfGenerator.ts:115` (`doc.negocio?.nombre_proyecto || ...`).
- **Corrección recomendada:** Ajustar el filtro del badge a tareas abiertas (`pendiente` + `en_progreso`) y usar `doc.proyecto?.nombre || doc.negocio?.nombre_proyecto || ...` en PDF/ZIP.

---

### 3.4 Fugas de Memoria y Recursos (MEM)

#### MEM-01 — Lista `crm_read_notifications_ids_v1` en `localStorage` crece sin cota (sin poda)
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:** `src/hooks/useNotifications.ts:19-48`
- **Descripción:** Cada notificación marcada como leída (`overdue-task-${id}`, `today-task-${id}`, `today-meeting-${id}`, `stagnant-deal-${id}`, `auto-log-${id}`) se añade de forma acumulativa al array persistido en `crm_read_notifications_ids_v1` (líneas 28-43). No existe límite máximo ni limpieza de IDs correspondientes a tareas completadas/eliminadas, reuniones pasadas o logs antiguos que ya rotaron de `crm_automation_logs_v1` (el cual sí recorta a 50 en `automations.ts:38`).
- **Impacto:** Crecimiento continuo indefinido de `localStorage` a lo largo del tiempo (contribuyendo al riesgo de `QuotaExceededError` señalado en BUG-03) y comprobaciones `O(n)` crecientes en `readIds.includes(...)` dentro de `useMemo` en cada render.
- **Evidencia:** `src/hooks/useNotifications.ts:31-41`: `const next = [...prev, id];` y `Array.from(new Set([...prev, ...ids]))` sin poda ni límite.
- **Corrección recomendada:** Utilizar un `Set` en memoria para lookup `O(1)` y podar periódicamente `readIds` conservando únicamente IDs presentes en `allAlertas` o un tope máximo (p. ej. últimas 500 entradas).

---

#### MEM-02 — Uso repetido de `useQuery` sin aislamiento de carga por componente global y recarga en cascada desde `useRealtime`
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:**
  - `src/components/layout/TopHeader.tsx:54, 60`
  - `src/components/search/GlobalSearch.tsx:201-210`
  - `src/hooks/useNotifications.ts:14-17`
  - `src/hooks/useRealtime.ts:188-431`
- **Descripción:** `TopHeader` renderiza simultáneamente `GlobalSearch` (que suscribe a 10 hooks de colección: contactos, empresas, negocios, proyectos, documentos, tareas, notas, mensajes, reuniones y plantillas) y `NotificationCenter` (vía `useNotifications`, que invoca 4 hooks adicionales y estos a su vez invocan otros). A esto se suma `useRealtime`, donde un único cambio en `mensajes` o `negocios` invalida hasta **8–9 `queryKey` distintos** simultáneamente (líneas 188-195, 229-237), disparando múltiples peticiones `SELECT` completas concurrentes y re-enriquecimientos O(N²) en JS aunque las vistas afectadas no estén abiertas.
- **Impacto:** Consumo elevado de ancho de banda, re-renderizados frecuentes en componentes pesados (`InboxView` 1840 líneas, `NegocioDetalle` 1734 líneas) y latencia perceptible ante eventos concurrentes de múltiples usuarios.
- **Evidencia:** `src/hooks/useRealtime.ts:188-195`: cada `INSERT`/`UPDATE` en `mensajes` invalida 8 query keys (`mensajes`, `actividades`, `notas`, `inbox`, `dashboard`, `contactos`, `contacto`, `charts`), muchos de los cuales además re-ejecutan `select('*')` completos.
- **Corrección recomendada:** Actualizar la caché de React Query de forma granular mediante `queryClient.setQueryData` cuando el payload de Realtime traiga el registro modificado, o invalidar únicamente la `queryKey` de la tabla afectada manteniendo `staleTime` adecuados y lazy-loading de datos en `GlobalSearch` (solo al enfocar/abrir Spotlight).

---

### 3.5 Arquitectura (ARQ)

#### ARQ-01 — Operaciones multi-tabla ejecutadas desde el cliente sin transacciones atómicas
- **Severidad:** Alta
- **Estado:** Confirmado
- **Ubicación:**
  - `src/lib/storeFallback.ts:348-412` (`archivarProyectoEnCascadaStorage`)
  - `src/lib/storeFallback.ts:414-451` (`deleteMultiplesProyectosStorage`)
  - `src/lib/storeFallback.ts:453-507` (`setMultiplesProyectosArchivadoStorage`)
  - `src/lib/storeFallback.ts:566-632` (fallback no transaccional de `purgarRegistrosArchivadosStorage`)
  - `src/hooks/useProyectos.ts:381-438` (`iniciarDesarrollo`)
  - `src/hooks/useNegocios.ts:251-306` (`changeEtapaMutation`)
  - `src/hooks/useMensajes.ts:405-432` (`registerLlamadaMutation`)
- **Descripción:** Flujos críticos que modifican 2 a 4 tablas dependientes (`negocios` -> `crm_documentos` -> `proyectos` -> `tareas`; o `mensajes` -> `actividades`) se orquestan mediante llamadas REST secuenciales desde el navegador. Si falla el paso 2 o 3 por red, timeout o permiso RLS (p. ej., un `agent` puede tener permiso de borrar sus tareas pero no un negocio ajeno), los cambios previos quedan confirmados en Postgres sin rollback.
- **Impacto:** Estados huérfanos o parcialmente actualizados en BD (ej.: negocio marcado como `'ganado'` sin proyecto creado, proyecto archivado sin sus tareas archivadas, o llamada registrada en `mensajes` pero ausente en `actividades`).
- **Evidencia:** `src/hooks/useProyectos.ts:381-437` ejecuta 4 escrituras independientes (`negocios.update`, `crm_documentos.update`, `proyectos.insert`, `tareas.upsert` ×3) sin transacción ni compensación.
- **Corrección recomendada:** Mover las operaciones compuestas (`iniciar_desarrollo_desde_negocio`, `archivar_en_cascada`, `registrar_llamada_y_actividad`) a funciones RPC PL/pgSQL (`SECURITY INVOKER` o `DEFINER` con validación estricta de `es_admin_o_agente()`) para garantizar atomicidad ACID en PostgreSQL.

---

#### ARQ-02 — Capa de datos dual fragmentada (`hooks` directos vs `storeFallback.ts`) y "God Components"
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:**
  - `src/lib/storeFallback.ts` (1392 líneas)
  - `src/components/inbox/InboxView.tsx` (1840 líneas)
  - `src/components/negocios/NegocioDetalle.tsx` (1734 líneas)
  - `src/components/contactos/ContactoDetalle.tsx` (1162 líneas)
  - `src/components/actividades/ActividadesView.tsx` (1071 líneas)
  - `src/components/tareas/TareasView.tsx` (1070 líneas)
- **Descripción:** La lógica de acceso a datos está dividida de forma heterogénea entre `storeFallback.ts` (que conserva su nombre histórico aunque ya no tiene fallback offline real y falla con `assertSupabaseReady()`) y llamadas directas a `supabase.from(...)` en hooks como `useNegocios.ts`, `useProyectos.ts`, `useContactos.ts`, `useEmpresas.ts`, `useMensajes.ts` y `usePlantillasAutomaticas.ts`. Adicionalmente, existe fuerte lógica de negocio y formato mezclada en vistas monolíticas >1000 líneas (`InboxView`, `NegocioDetalle`, `ContactoDetalle`) y duplicación de `invokeSendEmailEdge` / envío de correo entre `useMensajes.ts:31-75` y `automations.ts:236-297`.
- **Impacto:** Alta superficie de regresión al modificar reglas de negocio, inconsistencias al invalidar queries y dificultad para probar componentes aislados.
- **Evidencia:** Conteo de líneas verificado en el repositorio (`28,782` líneas entre `src/components`, `src/hooks` y `src/lib`; 6 archivos superan las 1000 líneas).
- **Corrección recomendada:** Unificar la capa de repositorios/servicios (`src/services/*.ts` por dominio), unificar el cliente de envío de emails en un único servicio y descomponer `InboxView`, `NegocioDetalle` y `ContactoDetalle` en subcomponentes presentacionales y hooks de vista.

---

#### ARQ-03 — Dependencia síncrona de `localStorage` como fuente de verdad para automatizaciones
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:** `src/lib/automations.ts:50, 157` y `src/hooks/usePlantillasAutomaticas.ts:372-403, 517-522`
- **Descripción:** `getStageEmailDetails` y `runStageAutomations` obtienen la configuración de automatizaciones de forma síncrona desde `localStorage` (`getPlantillasAutomaticasStorage()`), confiando en que `usePlantillasAutomaticas` la haya descargado previamente de `crm_plantillas_automaticas`. En sesiones nuevas o tras limpiar almacenamiento, `localStorage` está vacío y el motor de automatización inicializa y ejecuta las plantillas por defecto hardcoded (`DEFAULT_PLANTILLAS_AUTOMATICAS`) en lugar de consultar las configuradas en BD.
- **Impacto:** Un cambio de etapa ejecutado antes de visitar Plantillas (o desde una sesión nueva) puede enviar correos con textos por defecto o con estados `activa` desactualizados respecto a Supabase.
- **Evidencia:** `src/hooks/usePlantillasAutomaticas.ts:517`: `// Write-through cache solely for synchronous readers (automations.ts)` y `src/lib/automations.ts:157`: `const allTemplates = getPlantillasAutomaticasStorage();`.
- **Corrección recomendada:** Hacer `getStageEmailDetails` asíncrono o precargar `['plantillas_automaticas']` al inicializar la sesión autenticada (`fetchPlantillasAutomaticasStorage()` dentro de `runStageAutomations` / `StageGateModal`).

---

### 3.6 Rendimiento y Base de Datos (PERF)

#### PERF-01 — Ausencia total de paginación (`.range()` / `.limit()`) en todas las consultas y joins en memoria
- **Severidad:** Alta
- **Estado:** Confirmado
- **Ubicación:**
  - `src/hooks/useEmpresas.ts:18-21`
  - `src/hooks/useContactos.ts:15-18`
  - `src/hooks/useNegocios.ts:22-25`
  - `src/hooks/useProyectos.ts:29-32`
  - `src/hooks/useMensajes.ts:115-118`
  - `src/lib/storeFallback.ts:97-100, 704-707, 813-816, 892-895, 1058-1061`
- **Descripción:** Ninguna consulta del CRM aplica `.limit()` ni paginación por cursor/rango. Además, el filtro por búsqueda, contacto, negocio o estado se realiza casi siempre descargando el dataset entero de Supabase y filtrando en arrays de JavaScript (incluso cuando los hooks aceptan filtros como `useActividades({ contactoId })`, `useNotas({ contactoId })` o `useTareas({ contactoId })`, llaman `getActividadesStorage()` / `getTareasStorage()` sin argumentos!). Peor aún, `useContactos.createMutation` (`useContactos.ts:75`) vuelve a descargar **todos los contactos** solo para validar si un email ya existe antes de hacer `INSERT`, y `storeFallback.ts:200, 214, 246` vuelve a descargar **todas las tareas** después de cada actualización de estado o archivado.
- **Impacto:** Degradación progresiva de tiempos de carga, saturación de memoria del navegador y superación de límites de fila por defecto de PostgREST en Supabase (típicamente 1000 filas por respuesta si no se pagina, truncando silenciosamente registros antiguos sin advertencia al usuario). **Nota:** el límite exacto de `max_rows` configurado en PostgREST **`Requiere verificación en ejecución`**.
- **Evidencia:**
  - `src/hooks/useActividades.ts:17`: `queryFn: () => getActividadesStorage()` (ignora `filters`).
  - `src/hooks/useTareas.ts`: descarga todas las tareas; `storeFallback.ts:200,214,246` re-llama `getTareasStorage()` tras cada `UPDATE`.
  - `src/hooks/useContactos.ts:75`: `const existingList = await fetchContactos();` en cada alta.
- **Corrección recomendada:**
  1. Implementar paginación servidor (`.range(from, to)` + búsqueda con `.ilike`/FTS) en tablas de alto crecimiento (`mensajes`, `actividades`, `tareas`, `crm_documentos`, `crm_historial_etapas`, `contactos`).
  2. Pasar los filtros (`contactoId`, `negocioId`, `proyectoId`) a la query SQL cuando el hook los reciba en vistas de detalle.
  3. Reemplazar la validación previa de email en `useContactos.createMutation` por una consulta puntual `.eq('email', emailNormalized).limit(1)` o capturar el error `23505` de Postgres.
  4. Eliminar los re-fetches completos dentro de `setTareaArchivadoStorage`, `setMultiplesTareasArchivadoStorage` y `updateMultiplesTareasStorage`.

---

#### PERF-02 — Índices compuestos faltantes y unicidad case-sensitive de `contactos.email` en PostgreSQL
- **Severidad:** Media
- **Estado:** Confirmado (impacto real **`Requiere verificación en ejecución`** según volumen)
- **Ubicación:** `supabase/schema.sql:54, 456-505`
- **Descripción:**
  1. `contactos.email text NOT NULL UNIQUE` (`schema.sql:54`) crea restricción sensible a mayúsculas/minúsculas. Aunque `useContactos.ts:72` normaliza a minúsculas en cliente, inserciones externas (webhooks, Cal.com, SQL directo) pueden crear duplicados como `Juan@Empresa.com` y `juan@empresa.com`.
  2. El esquema crea índices de una sola columna (`archivado`, `etapa`, `negocio_id`, `fecha_inicio`), pero faltan índices compuestos para las consultas reales del CRM y triggers:
     - `crm_historial_etapas (negocio_id, pipeline) WHERE fecha_fin IS NULL` y `(proyecto_id, pipeline) WHERE fecha_fin IS NULL` (usados por los triggers `trg_fn_log_cambio_etapa_negocio:762-764` y `trg_fn_log_cambio_etapa_proyecto:800-802` en cada cambio de etapa).
     - Índices parciales sobre registros activos `(archivado, created_at DESC) WHERE archivado = false` en `negocios`, `proyectos`, `tareas`, `contactos`.
     - Índice único funcional `CREATE UNIQUE INDEX idx_contactos_email_lower ON public.contactos (lower(email));`.
- **Impacto:** Mayor latencia en cambios de etapa y listados activos al crecer el historial, y posible duplicidad de contactos por capitalización en integraciones externas.
- **Evidencia:** `supabase/schema.sql:54, 456-505, 762-764, 800-802`.
- **Corrección recomendada:** Añadir migración idempotente con índices parciales para `archivado = false`, índices parciales sobre `fecha_fin IS NULL` en `crm_historial_etapas`, e índice único sobre `lower(btrim(email))` en `contactos` (previa deduplicación si ya existieran datos).

---

#### PERF-03 — Fallback de joins en `storeFallback.ts` silencia errores de relación y dobla latencia de red
- **Severidad:** Baja
- **Estado:** Confirmado
- **Ubicación:** `src/lib/storeFallback.ts:106-132, 713-739, 900-916, 1071-1093`, `src/hooks/useContactos.ts:15-32, 256-269`
- **Descripción:** Varias funciones ejecutan una primera consulta con joins embebidos (`select('*, contacto:contactos(*), ...')`) y, ante **cualquier error** (incluidos timeouts, 401 de sesión expirada o errores de red transitorios, no solo `PGRST200` de relación ausente), vuelven a lanzar una segunda consulta sin joins (`select('*')`).
- **Impacto:** Duplica peticiones fallidas ante caídas de red/auth y puede devolver listas sin objetos relacionados (`contacto`, `negocio`, `proyecto`) si falló la primera petición de forma intermitente, ocultando el motivo real del primer fallo.
- **Evidencia:** `src/lib/storeFallback.ts:106-127` y `src/hooks/useContactos.ts:21-31`.
- **Corrección recomendada:** Reintentar sin joins únicamente cuando el código de error PostgREST indique ausencia de relación/columna (`PGRST200` / `42703`), propagando inmediatamente errores de red, auth (`401`) o permisos (`42501`).

---

### 3.7 Calidad y Mantenibilidad (CAL)

#### CAL-01 — Cobertura de tests dependiente de mocks y zonas críticas sin pruebas automatizadas
- **Severidad:** Media
- **Estado:** Confirmado
- **Ubicación:** `src/**/__tests__/*` (26 suites / 84 tests) y `supabase/functions/send-email/index.ts`
- **Descripción:** La suite de Vitest cubre bien reglas puras (`utils`, `automations`, `pdfGenerator`, `supabaseStorage`, `StageGateModal`, `AuthContext` limpieza de storage), pero:
  1. **No existen tests** para la Edge Function `supabase/functions/send-email/index.ts` (ni unitarios en Deno ni de seguridad XSS/RBAC).
  2. **No existen tests de integración ni SQL/RLS** contra PostgreSQL/Supabase real (triggers de historial de etapas, `calcular_totales_documento`, `purgar_registros_archivados`, políticas por rol `admin`/`agent`/`viewer`).
  3. **No existen tests** para `useReuniones`, `useNotifications`, `useEmpresas`, `useContactos`, `useDocumentos`, `GlobalSearch`, `localFileSystem`, ni del bug de ciclo de vida multi-instancia en `useRealtime` (`BUG-05`).
- **Impacto:** Regresiones en SQL/RLS, en la Edge Function de correo o en hooks no cubiertos solo se detectan manualmente en ejecución.
- **Evidencia:** Resultado verificado de `npm test`: `26 passed (26)`, `84 passed (84)`; ausencia total de archivos `.test.*` en `supabase/` y para los módulos mencionados.
- **Corrección recomendada:** Añadir tests Deno para `send-email` (validando RBAC, escape HTML, validación de payloads), ampliar tests Vitest para `useNotifications`, `useReuniones`, `useDocumentos` y `renderTemplateText` con caracteres `$`/re-interpolación, y automatizar validación SQL/RLS en CI con Supabase CLI local o entorno de staging.

---

#### CAL-02 — Configuración de lint permisiva (240 warnings), `metadata.json` desfasado y bundle/dependencias a revisar
- **Severidad:** Baja
- **Estado:** Confirmado
- **Ubicación:**
  - `eslint.config.js:27-37`
  - `metadata.json:2, 5-7`
  - `package.json:15-52`
- **Descripción:**
  1. `eslint.config.js` mantiene rebajadas a `warn` reglas críticas de React 19 / React Hooks v7 (`react-hooks/set-state-in-effect`, `static-components`, `refs`, `preserve-manual-memoization`, `exhaustive-deps`) y `@typescript-eslint/no-explicit-any`, acumulando **240 warnings** que `npm run lint` deja pasar con código de salida `0`.
  2. `metadata.json` conserva el nombre placeholder `"Remix mix Remix CRMff"` y declara la capacidad `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"`, pese a no existir ninguna llamada ni dependencia de Gemini en todo el proyecto.
  3. En `package.json`, `index.html` y `GlobalSearch.tsx`/`README.md` se menciona *"vinculación con Google Drive"*, cuando en realidad la implementación soporta únicamente guardar URLs externas (`url_externa`) y subida a Supabase Storage / File System Access API local (no hay SDK ni OAuth de Google Drive).
- **Impacto:** Acumulación silenciosa de deuda técnica de tipos (`any`) y anti-patrones de efectos en React, además de metadatos/documentación que inducen a error sobre integraciones reales del producto.
- **Evidencia:** Salida de `npm run lint`: `✖ 240 problems (0 errors, 240 warnings)`; `metadata.json:2,6`: `"name": "Remix mix Remix CRMff"` y `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"`.
- **Corrección recomendada:** Corregir el nombre en `metadata.json` y eliminar la capability inexistente de Gemini (o documentar correctamente las integraciones reales); fijar un presupuesto decreciente de warnings en ESLint hasta promover gradualmente `@typescript-eslint/no-explicit-any` y `react-hooks/set-state-in-effect` a `error`.

---

## 4. Plan de Remediación Priorizado

| Fase | Prioridad | Ítems a resolver | Esfuerzo estimado | Objetivo |
| :--- | :---: | :--- | :---: | :--- |
| **Fase 0 — Seguridad Crítica Inmediata** | **P0** | **SEC-01** (escape HTML en `send-email`, `automations.ts`, `useMensajes.ts`), **SEC-02** (RBAC `es_admin_o_agente()`, validación de destinatario/límites y CORS restringido en `send-email`), **SEC-03** (`<SafeExternalLink>` / sanitización `https?://` en los 23 `<a href>`). | **Bajo / Medio** (1–2 días) | Cerrar vectores activos de XSS almacenado, phishing saliente y abuso del endpoint de email por usuarios `viewer`. |
| **Fase 1 — Integridad de Datos y Errores Funcionales** | **P1** | **SEC-04** (cargar `perfiles.rol` en `AuthContext` y proteger UI por rol), **SEC-07** (restringir RLS de `crm_historial_etapas` y proteger `perfiles.email` + `sanitizeUUID` en `.or()`), **BUG-01** (excluir `'cancelada'` con `isTaskOpen`), **BUG-03** (`try/catch` en `localStorage` y eliminar lectura de closures), **BUG-04** (fix `renderTemplateText`), **BUG-06** (`initialPipeline` en `QuickCreateDealForm`). | **Medio** (3–4 días) | Evitar fallos post-escritura, eliminar falsos positivos/corrupción en plantillas y alinear permisos UI/BD. |
| **Fase 2 — Consistencia de Negocio y Atomicidad** | **P2** | **INC-01** y **ARQ-01** (RPC transaccional única para conversión Negocio→Proyecto, cascada de archivado y registro llamada+actividad), **INC-02** (unificar estados `'aceptado'` y métricas multi-moneda), **INC-03** (columna `archived_at` para purga y carga async en `automations.ts`), **BUG-02** (corregir `useReuniones`), **SEC-05** y **SEC-06** (retirar cachés PII de `localStorage`, ocultar stack en `ErrorBoundary` prod, neutralizar fórmulas CSV). | **Medio / Alto** (5–7 días) | Garantizar atomicidad ACID, métricas financieras consistentes y purga segura. |
| **Fase 3 — Escalabilidad, Arquitectura y Calidad** | **P3** | **PERF-01** (paginación `.range()` + filtros server-side), **PERF-02** (índices compuestos/parciales y unicidad `lower(email)`), **MEM-01** y **MEM-02** (poda de `readIds`, optimizar invalidaciones de `useRealtime` y `BUG-05`), **ARQ-02** (modularizar vistas >1000 líneas y unificar capa de servicios), **CAL-01** y **CAL-02** (tests Deno para `send-email`, tests de integración SQL/RLS, resolver warnings ESLint y `metadata.json`). | **Alto** (2–3 semanas) | Soportar miles de registros sin degradación, reducir deuda técnica y elevar cobertura E2E/integración. |

---

## 5. Puntos No Verificados (Requiere Verificación en Ejecución)

Por tratarse de una auditoría exclusivamente sobre código fuente estático sin conexión a infraestructura ni entorno de ejecución, los siguientes puntos **no pudieron comprobarse** y deben verificarse en el entorno real de Supabase/despliegue:

1. **Estado real de la base de datos en Supabase:** No es posible confirmar si `supabase/schema.sql` fue aplicado íntegramente o en su última versión sobre el proyecto Supabase activo (tablas, columnas `archived_at` o `updated_at`, triggers `on_auth_user_created`, funciones `mi_rol`/`es_admin`/`es_admin_o_agente` y RPC `purgar_registros_archivados`).
2. **Políticas RLS y permisos efectivos en runtime:** Aunque las políticas están bien definidas en `schema.sql`, su comportamiento real frente a JWTs emitidos por Supabase Auth (`admin`, `agent`, `viewer`, `anon`) y la ausencia de políticas heredadas residuales solo puede validarse ejecutando pruebas contra Postgres/PostgREST activo.
3. **Despliegue y secretos de la Edge Function `send-email`:** No se puede verificar si la función está desplegada con la versión del código analizado, si `verify_jwt` está habilitado en `config.toml`/Dashboard, ni si los secretos `RESEND_API_KEY` y `RESEND_FROM_EMAIL` están configurados y con dominio verificado (SPF/DKIM/DMARC) en Resend.
4. **Configuración de Supabase Auth y URLs de redirección:** El flujo de recuperación de contraseña (`LoginPage.tsx` / `PASSWORD_RECOVERY` en `AuthContext.tsx`) y la deshabilitación o aprobación de registro público (`handle_new_user` asigna `'admin'` al primer perfil y `'agent'` a los siguientes) requieren revisión directa en el panel de Supabase Auth (`Site URL`, `Redirect URLs`, *Enable signups*).
5. **Configuración real de Supabase Storage (`documentos`):** No es verificable desde el código si el bucket `documentos` está marcado como privado (`public = false`) en producción y si las políticas sobre `storage.objects` permiten exactamente las operaciones esperadas por rol.
6. **Publicación de Supabase Realtime bajo RLS:** Aunque `schema.sql` añade 12 tablas a `supabase_realtime`, la entrega efectiva de eventos `postgres_changes` con payloads `old`/`new` (p. ej. `REPLICA IDENTITY` para comparar `payload.old?.etapa` en `useRealtime.ts:241`) y el filtrado RLS en WebSockets requieren comprobación en ejecución.
7. **Límites de filas de PostgREST (`max_rows`), cuotas y planes de ejecución SQL:** El impacto real de `PERF-01` (truncamiento silencioso al superar `max_rows`, por defecto 1000) y de `PERF-02` depende del tamaño actual de las tablas y la configuración del proyecto Supabase.
8. **Variables de entorno de build/despliegue y comportamiento CORS en navegador:** No existen archivos `.env` con valores reales en el repositorio; la correcta inyección de `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DEFAULT_*` y las cabeceras HTTP/CSP del hosting de producción deben validarse en el entorno desplegado.
