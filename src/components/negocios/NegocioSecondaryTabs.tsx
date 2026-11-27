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
import { SafeExternalLink } from '../shared/SafeExternalLink';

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

export const NegocioDocumentosTab: React.FC<NegocioDocumentosTabProps> = ({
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
}) => (
  <div className="space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-sm">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Presupuestos, Propuestas & Documentos del Proyecto</h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Genera presupuestos en PDF con desglose de ítems, calcula totales y descarga comprobantes profesionales.
        </p>
      </div>
      <button
        onClick={onNewDoc}
        disabled={!canWrite}
        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
        className="px-3.5 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Crear Documento / Presupuesto</span>
      </button>
    </div>

    {documentos.length === 0 ? (
      <div className="p-12 rounded-xl bg-white dark:bg-[#111114] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center space-y-3">
        <FileText className="w-8 h-8 text-slate-400 dark:text-zinc-600 mx-auto" />
        <p className="text-xs text-slate-500 dark:text-zinc-400 ">No hay presupuestos ni documentos asociados a este proyecto.</p>
        <button
          onClick={onNewDoc}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
          className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-700 dark:text-white hover:border-[#ff5500] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Crear el primer presupuesto
        </button>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {documentos.map(doc => {
          const docEstado = normalizeDocumentoEstado(doc.estado);
          return (
            <div
              key={doc.id}
              className="p-4 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-zinc-700 shadow-sm transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-2xs text-[#ff5500] font-bold">
                    {doc.numero_documento}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-2xs   font-bold ${
                      docEstado === 'aprobado'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : docEstado === 'enviado'
                        ? 'bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : docEstado === 'rechazado'
                        ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                        : 'bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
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
                      if (doc.storage_path) {
                        const signed = await getSignedStorageUrl(
                          doc.storage_path,
                          doc.storage_bucket || 'documentos'
                        );
                        if (signed) openExternalUrl(signed);
                      } else if (doc.url_externa) {
                        openExternalUrl(doc.url_externa);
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

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#1f1f24] text-xs">
                <span className="text-2xs text-slate-500 dark:text-zinc-500 ">{formatDate(doc.fecha_emision)}</span>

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
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-[#18181c] dark:hover:bg-surface-hover text-slate-700 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1 border border-slate-200 dark:border-[#26262c] transition-colors cursor-pointer"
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
  </div>
);

interface NegocioTareasTabProps {
  tareas: Tarea[];
  canWrite: boolean;
  onNewTarea: () => void;
  onToggleComplete: (params: { id: string; completed: boolean }) => void;
}

export const NegocioTareasTab: React.FC<NegocioTareasTabProps> = ({
  tareas,
  canWrite,
  onNewTarea,
  onToggleComplete,
}) => (
  <div className="space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-sm">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Checklist de Requerimientos & Tareas Técnicas</h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Lleva el control de sprints, asignaciones y entregables del proyecto.
        </p>
      </div>
      <button
        onClick={onNewTarea}
        disabled={!canWrite}
        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
        className="px-3.5 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Nueva Tarea</span>
      </button>
    </div>

    {tareas.length === 0 ? (
      <div className="p-12 rounded-xl bg-white dark:bg-[#111114] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center space-y-3">
        <CheckCircle2 className="w-8 h-8 text-slate-400 dark:text-zinc-600 mx-auto" />
        <p className="text-xs text-slate-500 dark:text-zinc-400 ">No hay tareas pendientes en este proyecto.</p>
        <button
          onClick={onNewTarea}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
          className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-700 dark:text-white hover:border-[#ff5500] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Agregar tarea
        </button>
      </div>
    ) : (
      <div className="space-y-2">
        {tareas.map(t => (
          <div
            key={t.id}
            className="flex items-start gap-3 p-3.5 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] hover:border-slate-300 dark:hover:border-zinc-700 shadow-sm transition-all text-xs"
          >
            <button
              onClick={() => onToggleComplete({ id: t.id, completed: t.estado !== 'completada' })}
              disabled={!canWrite}
              title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
              className="mt-0.5 text-slate-400 hover:text-[#ff5500] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CheckCircle2
                className={`w-4 h-4 ${t.estado === 'completada' ? 'text-emerald-500 fill-emerald-500/20' : ''}`}
              />
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-semibold ${
                    t.estado === 'completada' ? 'line-through text-slate-400 dark:text-zinc-500' : 'text-slate-800 dark:text-zinc-200'
                  }`}
                >
                  {t.titulo}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-2xs   font-bold ${
                      t.prioridad === 'alta' || t.prioridad === 'urgente'
                        ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
                        : 'bg-slate-100 dark:bg-[#18181c] text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.prioridad}
                  </span>
                  {t.fecha_vencimiento && (
                    <span className="text-2xs text-slate-500 dark:text-zinc-500 flex items-center gap-1">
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
  </div>
);

interface NegocioReunionesTabProps {
  reuniones: Reunion[];
  canWrite: boolean;
  onNewReunion: () => void;
}

export const NegocioReunionesTab: React.FC<NegocioReunionesTabProps> = ({
  reuniones,
  canWrite,
  onNewReunion,
}) => (
  <div className="space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-sm">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Reuniones de Diagnóstico, Sprint & Cierre</h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Agenda sesiones de Google Meet / Cal.com y registra notas de acuerdos.
        </p>
      </div>
      <button
        onClick={onNewReunion}
        disabled={!canWrite}
        title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
        className="px-3.5 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#e64d00] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Agendar Reunión</span>
      </button>
    </div>

    {reuniones.length === 0 ? (
      <div className="p-12 rounded-xl bg-white dark:bg-[#111114] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center space-y-3">
        <Video className="w-8 h-8 text-slate-400 dark:text-zinc-600 mx-auto" />
        <p className="text-xs text-slate-500 dark:text-zinc-400 ">No hay reuniones programadas para este proyecto.</p>
        <button
          onClick={onNewReunion}
          disabled={!canWrite}
          title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
          className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#18181c] border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-700 dark:text-white hover:border-[#ff5500] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Programar primera reunión
        </button>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reuniones.map(r => (
          <div key={r.id} className="p-4 rounded-xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-white text-sm">{r.titulo}</span>
              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#18181c] text-2xs text-slate-600 dark:text-zinc-400">
                {formatDateTime(r.fecha_inicio)}
              </span>
            </div>

            {r.notas && <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed">{r.notas}</p>}

            {r.link && (
              <SafeExternalLink
                href={r.link}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 hover:text-purple-900 dark:hover:text-white text-xs font-semibold transition-colors"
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
  </div>
);

interface NegocioHistorialTabProps {
  historial: HistorialEtapa[];
}

export const NegocioHistorialTab: React.FC<NegocioHistorialTabProps> = ({ historial }) => (
  <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-5 shadow-sm space-y-4">
    <div className="flex items-center gap-2">
      <History className="w-4 h-4 text-[#ff5500]" />
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Línea de Tiempo & Auditoría de Etapas ({historial.length})</h3>
    </div>
    <p className="text-xs text-slate-500 dark:text-zinc-400">
      Registro inmutable de transiciones y tiempos de permanencia en cada estado del pipeline.
    </p>

    {historial.length === 0 ? (
      <div className="p-8 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center text-xs text-slate-400 dark:text-zinc-500 ">
        No hay cambios de etapa registrados aún en la tabla de auditoría
      </div>
    ) : (
      <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-[#1f222d]">
        {historial.map(h => {
          const etapaName = h.etapa || '';
          const conf = getEtapaConfig(etapaName);
          return (
            <div key={h.id} className="relative space-y-1 text-xs">
              <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-[#ff5500] ring-4 ring-white dark:ring-[#0d0e12]" />
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-zinc-200">{`Pase a ${conf.label}`}</span>
                <span className="text-2xs text-slate-500 dark:text-zinc-500 ">
                  {formatDateTime(h.fecha_inicio || h.created_at)}
                </span>
              </div>
              <div className="text-slate-500 dark:text-zinc-400 text-2xs">
                Pipeline: <span className="text-slate-800 dark:text-zinc-200 capitalize">{h.pipeline}</span> • Fase:{' '}
                <span className="text-[#ff5500] font-bold">{conf.label}</span>
                {h.responsable && (
                  <>
                    {' '}• Responsable: <span className="text-slate-800 dark:text-zinc-200">{h.responsable}</span>
                  </>
                )}
                {h.duracion_dias !== null && h.duracion_dias !== undefined && (
                  <>
                    {' '}• Duración: <span className="text-slate-800 dark:text-zinc-200">{h.duracion_dias} días</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);
