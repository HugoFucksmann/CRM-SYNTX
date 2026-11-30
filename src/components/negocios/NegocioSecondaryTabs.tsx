import React from 'react';
import {
  Calendar,
  Edit2,
  Trash2,
  Plus,
  FileText,
  CheckCircle2,
  History,
  Video,
  ExternalLink,
  Download,
  Trophy,
} from 'lucide-react';
import { Documento, HistorialEtapa, Proyecto, Reunion, Tarea } from '../../types/crm';
import { getEtapaConfig } from '../../constants/pipelines';
import { formatCurrency, formatDate, formatDateTime, openExternalUrl } from '../../lib/utils';
import { normalizeDocumentoEstado } from '../../lib/documentMetrics';
import { getSignedStorageUrl } from '../../lib/supabaseStorage';
import { logger } from '../../lib/logger';
import { SafeExternalLink } from '../shared/SafeExternalLink';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { useProgressiveList } from '../../hooks/useProgressiveList';

interface NegocioDocumentosTabProps {
  negocio: Proyecto;
  documentos: Documento[];
  canWrite: boolean;
  isConvertingPresupuesto: boolean;
  canDeleteRecord: (createdBy?: string | null) => boolean;
  onNewDoc: () => void;
  onEditDoc: (doc: Documento) => void;
  onPreviewDoc: (doc: Documento) => void;
  onDeleteDoc: (doc: Documento) => void;
  onConvertBudgetToWon: (doc: Documento) => void;
}

export const NegocioDocumentosTab: React.FC<NegocioDocumentosTabProps> = React.memo(({
  negocio,
  documentos,
  canWrite,
  isConvertingPresupuesto,
  canDeleteRecord,
  onNewDoc,
  onEditDoc,
  onPreviewDoc,
  onDeleteDoc,
  onConvertBudgetToWon,
}) => {
  const {
    visibleItems: visibleDocumentos,
    visibleCount: visibleDocsCount,
    totalCount: totalDocsCount,
    hasMore: hasMoreDocs,
    showMore: showMoreDocs,
  } = useProgressiveList(documentos, {
    initialLimit: 24,
    step: 24,
    resetKey: negocio.id,
  });

  return (
  <div className="space-y-3">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-surface border border-line">
      <div>
        <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Presupuestos, propuestas y documentos</h3>
        <p className="text-2xs text-slate-500 dark:text-zinc-400">
          Genera presupuestos en PDF con desglose de ítems y descarga comprobantes.
        </p>
      </div>
      <button
        onClick={onNewDoc}
        disabled={!canWrite}
        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
        className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Crear documento</span>
      </button>
    </div>

    {documentos.length === 0 ? (
      <div className="p-4 rounded-lg bg-surface border border-dashed border-line text-center space-y-2.5">
        <FileText className="w-6 h-6 text-slate-400 dark:text-faint mx-auto" />
        <p className="text-xs text-slate-500 dark:text-zinc-400">No hay presupuestos ni documentos asociados a este proyecto.</p>
        <button
          onClick={onNewDoc}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
          className="px-3 py-1.5 rounded-md bg-raised dark:bg-inset border border-line text-xs font-medium text-slate-700 dark:text-white hover:border-line-strong transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Crear el primer presupuesto
        </button>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleDocumentos.map(doc => {
          const docEstado = normalizeDocumentoEstado(doc.estado);
          return (
            <div
              key={doc.id}
              className="p-3 rounded-lg bg-surface border border-line hover:border-line-strong transition-colors flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-raised dark:bg-inset border border-line text-3xs text-slate-600 dark:text-zinc-300 font-medium tabular-nums">
                    {doc.numero_documento}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-3xs font-medium capitalize ${
                      docEstado === 'aprobado'
                        ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                        : docEstado === 'enviado'
                        ? 'bg-blue-500/10 border border-blue-500/25 text-blue-700 dark:text-blue-300'
                        : docEstado === 'rechazado'
                        ? 'bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300'
                        : 'bg-raised dark:bg-inset border border-line text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    {docEstado}
                  </span>
                </div>

                <h4 className="font-bold text-sm text-slate-900 dark:text-white">{doc.titulo}</h4>

                {doc.items && doc.items.length > 0 && (
                  <div className="text-xs text-slate-500 dark:text-zinc-400 ">
                    {doc.items.length} ítems incluidos • Total: {formatCurrency(doc.total || 0, doc.moneda)}
                  </div>
                )}

                {(doc.storage_path || doc.url_externa) && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if (doc.storage_path) {
                          const signed = await getSignedStorageUrl(
                            doc.storage_path,
                            doc.storage_bucket || 'documentos'
                          );
                          if (signed) openExternalUrl(signed);
                        } else if (doc.url_externa) {
                          openExternalUrl(doc.url_externa);
                        }
                      } catch (err) {
                        logger.error('NegocioSecondaryTabs', 'Error abriendo adjunto de documento', err);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>
                      {doc.storage_path
                        ? `Abrir archivo (${doc.archivo_nombre || 'Storage privado'})`
                        : `Abrir enlace externo (${doc.servicio_cloud || 'Cloud'})`}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-line/60 dark:border-line text-xs">
                <span className="text-2xs text-slate-500 dark:text-muted ">{formatDate(doc.fecha_emision)}</span>

                <div className="flex flex-wrap items-center gap-2">
                  {negocio.pipeline === 'ventas' &&
                    negocio.etapa !== 'ganado' &&
                    ['presupuesto', 'propuesta'].includes(doc.tipo) && (
                      <button
                        onClick={() => onConvertBudgetToWon(doc)}
                        disabled={!canWrite || isConvertingPresupuesto}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        title={
                          !canWrite
                            ? 'Solo lectura: tu rol no permite modificar datos'
                            : 'Aprobar presupuesto y pasar automáticamente el proyecto a Ganado'
                        }
                      >
                        <Trophy className="w-3 h-3 text-amber-300" />
                        <span>Convertir en Ganado</span>
                      </button>
                    )}

                  <button
                    onClick={() => onPreviewDoc(doc)}
                    className="px-2.5 py-1 rounded bg-raised hover:bg-surface-hover dark:bg-inset text-slate-700 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1 border border-line dark:border-line-strong transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Ver PDF</span>
                  </button>

                  <button
                    onClick={() => onEditDoc(doc)}
                    disabled={!canWrite}
                    title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : 'Editar documento'}
                    className="p-1 rounded text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onDeleteDoc(doc)}
                    disabled={!canDeleteRecord(doc.created_by)}
                    className="p-1 rounded text-slate-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    title={
                      canDeleteRecord(doc.created_by)
                        ? 'Eliminar documento'
                        : 'Solo el administrador o el creador puede eliminar este registro'
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    )}

    <LoadMoreBar
      compact
      onlyWhenHasMore
      loadedCount={visibleDocsCount}
      totalCount={totalDocsCount}
      hasMore={hasMoreDocs}
      onLoadMore={showMoreDocs}
      itemLabel="documentos"
    />
  </div>
  );
});

interface NegocioTareasTabProps {
  tareas: Tarea[];
  canWrite: boolean;
  onNewTarea: () => void;
  onToggleComplete: (params: { id: string; completed: boolean }) => void;
}

export const NegocioTareasTab: React.FC<NegocioTareasTabProps> = React.memo(({
  tareas,
  canWrite,
  onNewTarea,
  onToggleComplete,
}) => {
  const {
    visibleItems: visibleTareas,
    visibleCount: visibleTareasCount,
    totalCount: totalTareasCount,
    hasMore: hasMoreTareas,
    showMore: showMoreTareas,
  } = useProgressiveList(tareas, {
    initialLimit: 30,
    step: 30,
  });

  return (
  <div className="space-y-3">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-surface border border-line">
      <div>
        <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Checklist de requerimientos y tareas</h3>
        <p className="text-2xs text-slate-500 dark:text-zinc-400">
          Lleva el control de sprints, asignaciones y entregables del proyecto.
        </p>
      </div>
      <button
        onClick={onNewTarea}
        disabled={!canWrite}
        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
        className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Nueva tarea</span>
      </button>
    </div>

    {tareas.length === 0 ? (
      <div className="p-4 rounded-lg bg-surface border border-dashed border-line text-center space-y-2.5">
        <CheckCircle2 className="w-6 h-6 text-slate-400 dark:text-faint mx-auto" />
        <p className="text-xs text-slate-500 dark:text-zinc-400">No hay tareas pendientes en este proyecto.</p>
        <button
          onClick={onNewTarea}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
          className="px-3 py-1.5 rounded-md bg-raised dark:bg-inset border border-line text-xs font-medium text-slate-700 dark:text-white hover:border-line-strong transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Agregar tarea
        </button>
      </div>
    ) : (
      <div className="bg-surface border border-line rounded-lg divide-y divide-line">
        {visibleTareas.map(t => (
          <div
            key={t.id}
            className="flex items-start gap-2.5 px-3 py-2 hover:bg-inset/50 transition-colors text-xs"
          >
            <button
              onClick={() => onToggleComplete({ id: t.id, completed: t.estado !== 'completada' })}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
              className="mt-0.5 text-slate-400 hover:text-accent transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CheckCircle2
                className={`w-4 h-4 ${t.estado === 'completada' ? 'text-emerald-500 fill-emerald-500/20' : ''}`}
              />
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-semibold ${
                    t.estado === 'completada' ? 'line-through text-slate-400 dark:text-muted' : 'text-slate-800 dark:text-zinc-200'
                  }`}
                >
                  {t.titulo}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-2xs   font-bold ${
                      t.prioridad === 'alta' || t.prioridad === 'urgente'
                        ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
                        : 'bg-raised dark:bg-inset text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.prioridad}
                  </span>
                  {t.fecha_vencimiento && (
                    <span className="text-2xs text-slate-500 dark:text-muted flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(t.fecha_vencimiento)}
                    </span>
                  )}
                </div>
              </div>
              {t.descripcion && <p className="text-slate-600 dark:text-zinc-400 mt-1">{t.descripcion}</p>}
            </div>
          </div>
        ))}
      </div>
    )}

    <LoadMoreBar
      compact
      onlyWhenHasMore
      loadedCount={visibleTareasCount}
      totalCount={totalTareasCount}
      hasMore={hasMoreTareas}
      onLoadMore={showMoreTareas}
      itemLabel="tareas"
    />
  </div>
  );
});

interface NegocioReunionesTabProps {
  reuniones: Reunion[];
  canWrite: boolean;
  onNewReunion: () => void;
}

export const NegocioReunionesTab: React.FC<NegocioReunionesTabProps> = React.memo(({
  reuniones,
  canWrite,
  onNewReunion,
}) => {
  const {
    visibleItems: visibleReuniones,
    visibleCount: visibleReunionesCount,
    totalCount: totalReunionesCount,
    hasMore: hasMoreReuniones,
    showMore: showMoreReuniones,
  } = useProgressiveList(reuniones, {
    initialLimit: 24,
    step: 24,
  });

  return (
  <div className="space-y-3">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-surface border border-line">
      <div>
        <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Reuniones de diagnóstico, sprint y cierre</h3>
        <p className="text-2xs text-slate-500 dark:text-zinc-400">
          Agenda sesiones de Google Meet / Cal.com y registra notas de acuerdos.
        </p>
      </div>
      <button
        onClick={onNewReunion}
        disabled={!canWrite}
        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
        className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Agendar reunión</span>
      </button>
    </div>

    {reuniones.length === 0 ? (
      <div className="p-4 rounded-lg bg-surface border border-dashed border-line text-center space-y-2.5">
        <Video className="w-6 h-6 text-slate-400 dark:text-faint mx-auto" />
        <p className="text-xs text-slate-500 dark:text-zinc-400">No hay reuniones programadas para este proyecto.</p>
        <button
          onClick={onNewReunion}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
          className="px-3 py-1.5 rounded-md bg-raised dark:bg-inset border border-line text-xs font-medium text-slate-700 dark:text-white hover:border-line-strong transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Programar primera reunión
        </button>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleReuniones.map(r => (
          <div key={r.id} className="p-3 rounded-lg bg-surface border border-line space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 dark:text-white text-xs">{r.titulo}</span>
              <span className="px-1.5 py-0.5 rounded bg-raised dark:bg-inset text-3xs text-slate-600 dark:text-zinc-400 tabular-nums shrink-0">
                {formatDateTime(r.fecha_inicio)}
              </span>
            </div>

            {r.notas && <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">{r.notas}</p>}

            {r.link && (
              <SafeExternalLink
                href={r.link}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-purple-500/10 border border-purple-500/25 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20 text-xs font-medium transition-colors"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Ingresar a videollamada</span>
                <ExternalLink className="w-3 h-3 ml-0.5" />
              </SafeExternalLink>
            )}
          </div>
        ))}
      </div>
    )}

    <LoadMoreBar
      compact
      onlyWhenHasMore
      loadedCount={visibleReunionesCount}
      totalCount={totalReunionesCount}
      hasMore={hasMoreReuniones}
      onLoadMore={showMoreReuniones}
      itemLabel="reuniones"
    />
  </div>
  );
});

interface NegocioHistorialTabProps {
  historial: HistorialEtapa[];
}

export const NegocioHistorialTab: React.FC<NegocioHistorialTabProps> = React.memo(({ historial }) => {
  const {
    visibleItems: visibleHistorial,
    visibleCount: visibleHistorialCount,
    totalCount: totalHistorialCount,
    hasMore: hasMoreHistorial,
    showMore: showMoreHistorial,
  } = useProgressiveList(historial, {
    initialLimit: 30,
    step: 30,
  });

  return (
  <div className="bg-surface border border-line rounded-lg p-3 space-y-3">
    <div className="flex items-center gap-1.5">
      <History className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
      <h3 className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
        Auditoría de etapas ({historial.length})
      </h3>
    </div>
    <p className="text-2xs text-slate-500 dark:text-zinc-400">
      Registro de transiciones y permanencia en cada estado del pipeline.
    </p>

    {historial.length === 0 ? (
      <div className="p-3 rounded-md bg-inset dark:bg-page border border-dashed border-line text-center text-xs text-slate-400 dark:text-muted">
        No hay cambios de etapa registrados aún
      </div>
    ) : (
      <div className="relative pl-5 space-y-3 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-line">
        {visibleHistorial.map(h => {
          const etapaName = h.etapa || '';
          const conf = getEtapaConfig(etapaName);
          return (
            <div key={h.id} className="relative space-y-0.5 text-xs">
              <div className="absolute -left-[18px] top-1.5 w-2 h-2 rounded-full bg-accent ring-4 ring-surface" />
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800 dark:text-zinc-200">{`Pase a ${conf.label}`}</span>
                <span className="text-2xs text-slate-500 dark:text-muted tabular-nums">
                  {formatDateTime(h.fecha_inicio || h.created_at)}
                </span>
              </div>
              <div className="text-slate-500 dark:text-zinc-400 text-2xs tabular-nums">
                Pipeline: <span className="text-slate-800 dark:text-zinc-200 capitalize">{h.pipeline}</span> · Fase:{' '}
                <span className="text-slate-800 dark:text-zinc-200 font-medium">{conf.label}</span>
                {h.responsable && (
                  <>
                    {' '}· Responsable: <span className="text-slate-800 dark:text-zinc-200">{h.responsable}</span>
                  </>
                )}
                {h.duracion_dias !== null && h.duracion_dias !== undefined && (
                  <>
                    {' '}· Duración: <span className="text-slate-800 dark:text-zinc-200">{h.duracion_dias} días</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}

    <LoadMoreBar
      compact
      onlyWhenHasMore
      loadedCount={visibleHistorialCount}
      totalCount={totalHistorialCount}
      hasMore={hasMoreHistorial}
      onLoadMore={showMoreHistorial}
      itemLabel="cambios"
    />
  </div>
  );
});
