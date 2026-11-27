# Security Summary

**Reviewed Files**: 72
**Issues Resolved**: 1

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| URL Hostname Validation | `src/services/documentosService.ts` | 269 | External document links were classified as Figma attachments via substring matching (`url_externa?.includes('figma.com')`), allowing deceptive query strings, paths, or subdomains such as `https://evil.example/?ref=figma.com` or `https://figma.com.evil.example/file/abc` to spoof trusted cloud platform metadata. | Medium | Fixed | Replaced substring checks with `detectCloudServiceFromUrl`, which validates the URL through `sanitizeExternalUrl` (`http:`/`https:` only) and matches the parsed `URL.hostname` against exact domains and subdomains. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| External Link & Scheme Filtering | `src/lib/utils.ts` | `sanitizeExternalUrl` rejects control characters, protocol-relative URLs, and unsafe schemes (`javascript:`, `data:`), enforcing `http:`/`https:` on external links. |
| PostgREST Query Sanitization | `src/lib/utils.ts` | `sanitizePostgrestSearchTerm` strips filter operators and escapes wildcards before `.or(...ilike...)` interpolation, and `sanitizeUUID` validates all entity IDs before filtering. |
| Dependency Vulnerability Scan | `bun.lock` | `bun audit` scanned 408 packages and reported 0 known vulnerabilities. |
| Row-Level & RPC Access Control | `supabase/migrations/202611240003_arq01_inc01_v2a6b_cascades_and_rpcs.sql` | Transactional RPCs verify `auth.uid() IS NOT NULL AND public.es_admin_o_agente()` and use explicit `SET search_path = public, pg_temp`. |
| Type Safety & Regression Coverage | `src/lib/__tests__/auditRemediation.test.ts` | Full `tsc --noEmit`, ESLint (`--max-warnings=0`), and 165 automated Vitest checks pass across 45 test files (including `NegocioDetalleSwitch`, `useInboxComposer`, `StageGateModal`, and `AuditUiConsistency` suites). |

## PoC Verification

### Cloud Platform Spoofing via Unvalidated URL Substring Matching

#### Summary
| Field | Value |
|---|---|
| Issue Type | URL Hostname Spoofing |
| Impact | Medium |
| Affected File | `src/services/documentosService.ts:235` |
| Test Scenario | Spoofed URLs containing `figma.com` in query parameters (`https://evil.example/?ref=figma.com`), subdomain prefixes (`https://figma.com.evil.example/file/abc`), path segments (`https://evil.example/figma.com/login`), or script schemes (`javascript:alert(1)//figma.com`) |

#### How It Was Fixed
Added `detectCloudServiceFromUrl`, which first enforces `http:`/`https:` scheme and structural URL validity via `sanitizeExternalUrl`, then inspects `new URL(safeUrl).hostname.toLowerCase()` against exact hostname or subdomain boundaries (`figma.com`, `notion.so`, `notion.site`, `drive.google.com`, `docs.google.com`, `dropbox.com`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Untrusted `url_externa` enters `saveDocumentoStorage` / `detectCloudServiceFromUrl` (`src/services/documentosService.ts:235`). | Input enters classifier |
| 2 | `sanitizeExternalUrl(rawUrl)` rejects non-HTTP schemes (`javascript:alert(1)//figma.com`) and normalizes valid URLs (`src/services/documentosService.ts:238`). | Unsafe schemes blocked |
| 3 | `new URL(safeUrl).hostname.toLowerCase()` extracts only the authoritative host (`evil.example` or `figma.com.evil.example`), ignoring paths/queries, and fails `matchesHostnameOrSubdomain(host, 'figma.com')` (`src/services/documentosService.ts:242`). | **Classified Safely as `'otro'`** |

#### Conclusion
**Fix Verified** - Executed automated Vitest suite (`npm test` -> 45 files, 165 tests passed including `src/lib/__tests__/auditRemediation.test.ts`), confirming legitimate `figma.com` URLs classify as `'figma'` while spoofed query, path, subdomain, and script-scheme payloads safely resolve to `'otro'`.

---

## Functional & Architectural Audit Fixes Applied

- **Kickoff Task Due Dates in RPC Conversion (`src/lib/projectConversion.ts`)**: Preserved computed `dias_vencimiento` from stage automation templates when calling `iniciar_desarrollo_desde_negocio` instead of overwriting with `0`.
- **Realtime Deal Stage Toasts (`src/hooks/useRealtime.ts`)**: Resolved previous deal stage from `payload.old` or existing React Query cache before patching cache so non-stage updates no longer trigger false `"⚡ Cambio de Etapa"` notifications.
- **Cancelled Tasks Overdue Detection (`src/components/tareas/TareasCollection.tsx`)**: Passed `isTaskClosed(t)` to `isOverdue` across both list and grid views so cancelled tasks are not flagged as overdue.
- **Sequential SLA Stage Progression (`src/components/negocios/NegocioHeaderCard.tsx`)**: Replaced hardcoded backward stage targets on `"Avanzar Etapa"` with dynamic progression to the next stage in `currentStages`.
- **Clearing Deal/Project Value (`src/components/negocios/negocioEditHelpers.ts`)**: Converted cleared `valorEstimado` fields to `null` (with `Number.isFinite` validation) instead of `undefined` so clearing budget values persists in Supabase.
- **Combined Filters & Document Pipeline (`src/services/documentosService.ts`, `src/services/actividadesService.ts`, `src/services/tareasService.ts`, `src/hooks/useDocumentos.ts`, `src/lib/documentMetrics.ts`, `src/components/documentos/DocumentosView.tsx`)**: Preserved `searchTerm` alongside entity filters, aligned `supabase_storage` filtering with `storage_path.not.is.null`, added targeted `updateDocumentoEstadoStorage`, counted `adjunto_supabase` under `cloudLinksCount`, switched the attachments tab to `cloud_links`, and separated global KPI/tab summary data from paginated tab queries.
- **Modal State & Entity Synchronization (`src/components/documentos/DocumentoModal.tsx`, `src/components/plantillas/PlantillaAutomaticaModal.tsx`, `src/components/mantenimiento/MantenimientoArchivadosModal.tsx`, `src/components/empresas/EmpresaDetalleModal.tsx`, `src/components/shared/quick-create/QuickCreateDealForm.tsx`)**: Synchronized contact/project/company selections, added visible validation and async error handling in automation modal submissions, and keyed modals so internal tabs and selection state reset cleanly on reopen or record switch.
- **Search Routing, Clipboard & Metrics Cleanup (`src/components/search/GlobalSearch.tsx`, `src/components/inbox/InboxView.tsx`, `src/components/contactos/ContactoDetalle.tsx`, `src/components/actividades/ActividadesView.tsx`)**: Deep-linked inbox search results to `?contactoId=...`, required at least 3 characters for pipeline-name matches, handled clipboard promises safely, and simplified `estimatedTotalEvents`.
- **Cross-Pipeline Switch & Async Mutation Safety (`src/components/negocios/NegocioDetalle.tsx`, `src/components/negocios/NegocioHeaderCard.tsx`, `src/components/negocios/NegocioDetalleModals.tsx`)**: Replaced invalid cross-table `changeEtapa` calls during pipeline switching with `iniciarDesarrollo` delegation + navigation to `/negocios/${createdProyecto.id}` for `ventas` deals, hid the switch action on standalone `desarrollo` projects while linking `negocio_id` back to sales deals, and guarded async delete/save/transition handlers with `try/catch`.
- **Stage-Gate Budget Validation (`src/components/negocios/StageGateModal.tsx`)**: Prevented `null` document totals from stringifying to `'null'` on budget selection and enforced finite positive numeric checks across validation, submit payloads, and badge totals.
- **PDF Preview Async Error & Signed-URL Feedback (`src/components/documentos/PDFPreviewModal.tsx`)**: Keyed inner preview state by `documento.id`, awaited `downloadDocumentoPDF`, wrapped `printDocumento` and signed-URL resolution in `try/catch` with loading flags and visible inline error feedback.
- **Inbox Sales Deal Grouping, Call Fallback Dispatch & Template Sync (`src/hooks/useMensajes.ts`, `src/services/mensajesService.ts`, `src/components/plantillas/PlantillaModal.tsx`, `src/components/plantillas/PlantillasView.tsx`)**: Resolved `negocio_id` in conversation grouping so unconverted sales deals link in Inbox, dispatched `crm_store_change` for `mensajes` on `registrarLlamadaYActividad` manual fallback, guarded `PlantillaModal` async submission with `try/catch`, and synced the preview contact selector on async contact load.
