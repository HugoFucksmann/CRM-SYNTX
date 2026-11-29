import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  Building,
  Plus,
  Rocket,
  FileText,
  ExternalLink,
  Mail,
  ShieldCheck,
  GitBranch,
  Globe,
  Figma,
  Code2,
  CreditCard,
} from 'lucide-react';
import { Nota, Proyecto } from '../../types/crm';
import { formatCurrency, formatDateTime } from '../../lib/utils';
import { SafeExternalLink } from '../shared/SafeExternalLink';

export interface QuickActivityPayload {
  tipo: 'nota' | 'llamada' | 'seguimiento';
  direccion: 'entrante' | 'saliente';
  texto: string;
}

interface NegocioGeneralTabProps {
  negocio: Proyecto;
  isVentasGanado: boolean;
  canWrite: boolean;
  notas: Nota[];
  progresoTareas: number;
  tareasCompletadas: number;
  tareasPendientesCount: number;
  onAddQuickActivity: (payload: QuickActivityPayload) => Promise<void>;
  onOpenStartDev: () => void;
  onOpenQuickCreateNota: () => void;
  onStartEditing: () => void;
}

export const NegocioGeneralTab: React.FC<NegocioGeneralTabProps> = React.memo(({
  negocio,
  isVentasGanado,
  canWrite,
  notas,
  progresoTareas,
  tareasCompletadas,
  tareasPendientesCount,
  onAddQuickActivity,
  onOpenStartDev,
  onOpenQuickCreateNota,
  onStartEditing,
}) => {
  const [quickActivityTipo, setQuickActivityTipo] = useState<'nota' | 'llamada' | 'seguimiento'>('nota');
  const [quickActivityDireccion, setQuickActivityDireccion] = useState<'entrante' | 'saliente'>('saliente');
  const [quickActivityText, setQuickActivityText] = useState('');
  const [isSavingActivity, setIsSavingActivity] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSubmitQuickActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickActivityText.trim();
    if (!trimmed || isSavingActivity) return;
    setIsSavingActivity(true);
    try {
      await onAddQuickActivity({
        tipo: quickActivityTipo,
        direccion: quickActivityDireccion,
        texto: trimmed,
      });
      if (isMountedRef.current) {
        setQuickActivityText('');
      }
    } catch {
      // Error toast handled by saveNota mutation; keep text intact for retry
    } finally {
      if (isMountedRef.current) {
        setIsSavingActivity(false);
      }
    }
  };
  return (
    <div className="space-y-3">
      {isVentasGanado && (
        <div className="p-3 rounded-lg bg-surface border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <Rocket className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Negocio ganado — Listo para desarrollar</span>
                <span className="px-1.5 py-0.5 rounded text-3xs bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  Cierre comercial
                </span>
              </h4>
              <p className="text-2xs text-slate-600 dark:text-zinc-400 mt-0.5">
                El presupuesto está acordado. Puedes transferir este proyecto al tablero de desarrollo.
              </p>
            </div>
          </div>
          <button
            onClick={onOpenStartDev}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium rounded-md transition-colors cursor-pointer shrink-0"
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>Transferir a Desarrollo</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 space-y-3">
          <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                Registrar actividad rápida
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {quickActivityTipo === 'llamada' && (
                  <div className="flex items-center gap-0.5 bg-purple-500/10 border border-purple-500/25 rounded p-0.5">
                    {(['saliente', 'entrante'] as const).map(dir => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setQuickActivityDireccion(dir)}
                        className={`px-2 py-0.5 rounded text-3xs capitalize transition-colors cursor-pointer ${
                          quickActivityDireccion === dir
                            ? 'bg-purple-600 text-white font-medium'
                            : 'text-purple-600 dark:text-purple-300 hover:bg-purple-500/15'
                        }`}
                      >
                        {dir}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-1">
                  {(['nota', 'llamada', 'seguimiento'] as const).map(tipo => (
                    <button
                      key={tipo}
                      type="button"
                      onClick={() => setQuickActivityTipo(tipo)}
                      className={`px-2 py-0.5 rounded text-2xs capitalize transition-colors cursor-pointer ${
                        quickActivityTipo === tipo
                          ? 'bg-accent text-white font-medium'
                          : 'bg-raised dark:bg-inset text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {tipo}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmitQuickActivity} className="space-y-2">
              <textarea
                rows={2}
                value={quickActivityText}
                onChange={e => setQuickActivityText(e.target.value)}
                disabled={!canWrite}
                placeholder={`Escribe el detalle de la ${quickActivityTipo}...`}
                className="w-full px-2.5 py-1.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-xs focus:border-accent/70 outline-none disabled:opacity-50"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!canWrite || isSavingActivity || !quickActivityText.trim()}
                  title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                  className="px-3 py-1 rounded-md bg-raised dark:bg-inset hover:bg-accent text-slate-700 dark:text-zinc-200 hover:text-white border border-line hover:border-accent text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Guardar actividad
                </button>
              </div>
            </form>
          </div>

          {(negocio.notas || negocio.descripcion) && (
            <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                <span>Brief / Especificaciones</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed bg-inset dark:bg-page p-2.5 rounded-md border border-line">
                {negocio.notas || negocio.descripcion}
              </p>
            </div>
          )}

          <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-line">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                Notas y llamadas ({notas.length})
              </h3>
              <button
                onClick={onOpenQuickCreateNota}
                disabled={!canWrite}
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                className="text-xs font-medium text-accent hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Crear nota / llamada</span>
              </button>
            </div>

            {notas.length === 0 ? (
              <div className="p-3 rounded-md bg-inset dark:bg-page border border-dashed border-line text-center text-xs text-slate-500 dark:text-muted">
                No hay notas o llamadas registradas en este negocio
              </div>
            ) : (
              <div className="divide-y divide-line">
                {notas.slice(0, 5).map(a => (
                  <div key={a.id} className="py-2 first:pt-0.5 last:pb-0.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-3xs font-semibold uppercase tracking-wide text-accent">
                          {a.tipo}
                        </span>
                        {a.tipo === 'llamada' && a.direccion && (
                          <span className="text-3xs text-muted font-medium">
                            · {a.direccion === 'entrante' || a.direccion === 'inbound' ? 'Entrante' : 'Saliente'}
                          </span>
                        )}
                        <span className="font-medium text-slate-900 dark:text-white">{a.titulo}</span>
                        {a.responsable && (
                          <span className="text-2xs text-slate-400 dark:text-muted">
                            · {a.responsable}
                          </span>
                        )}
                      </div>
                      <span className="text-2xs text-slate-400 dark:text-muted tabular-nums shrink-0">
                        {formatDateTime(a.fecha || a.created_at)}
                      </span>
                    </div>
                    {a.descripcion && <p className="text-slate-600 dark:text-zinc-300 leading-relaxed text-xs">{a.descripcion}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="bg-surface border border-line rounded-lg p-3 space-y-2.5">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Cliente vinculado</h3>
              {negocio.contacto && (
                <Link
                  to={`/contactos/${negocio.contacto.id}`}
                  className="text-2xs text-accent hover:underline flex items-center gap-1"
                >
                  <span>Ver ficha</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>

            {negocio.contacto ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                  <span className="font-medium text-slate-900 dark:text-white">{negocio.contacto.nombre}</span>
                </div>
                {negocio.contacto.empresa && (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                    <Building className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                    <span>{negocio.contacto.empresa}</span>
                  </div>
                )}
                {negocio.contacto.email && (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                    <Mail className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                    <SafeExternalLink
                      href={`mailto:${negocio.contacto.email}`}
                      allowMailto
                      renderInvalidAsText
                      className="text-slate-700 dark:text-zinc-300 hover:text-accent truncate"
                    >
                      {negocio.contacto.email}
                    </SafeExternalLink>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-400 dark:text-muted">No hay contacto vinculado a este negocio.</div>
            )}
          </div>

          <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">Avance de tareas</span>
              <span className="font-semibold text-accent tabular-nums">{progresoTareas}%</span>
            </div>
            <div className="w-full bg-raised dark:bg-inset h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-accent h-full transition-all duration-300"
                style={{ width: `${progresoTareas}%` }}
              />
            </div>
            <div className="flex justify-between text-2xs text-slate-500 dark:text-muted tabular-nums">
              <span>{tareasCompletadas} completadas</span>
              <span>{tareasPendientesCount} pendientes</span>
            </div>
          </div>

          <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-slate-400 dark:text-muted" />
                <span>Entornos y enlaces</span>
              </h4>
              <button
                onClick={onStartEditing}
                disabled={!canWrite}
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                className="text-2xs text-slate-500 dark:text-zinc-400 hover:text-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Editar
              </button>
            </div>

            <div className="divide-y divide-line/60 text-xs">
              {negocio.repositorio_url ? (
                <div className="flex items-center justify-between py-1.5">
                  <div className="flex items-center gap-2 truncate">
                    <GitBranch className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-slate-700 dark:text-zinc-300 truncate">Repositorio Git</span>
                  </div>
                  <SafeExternalLink
                    href={negocio.repositorio_url}
                    className="px-2 py-0.5 rounded bg-inset border border-line hover:border-line-strong text-slate-700 dark:text-zinc-200 text-2xs font-medium transition-colors shrink-0 flex items-center gap-1"
                  >
                    <span>Abrir</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </SafeExternalLink>
                </div>
              ) : (
                <div className="text-2xs text-slate-400 dark:text-muted py-1">
                  Repositorio Git no configurado
                </div>
              )}

              {negocio.staging_url && (
                <div className="flex items-center justify-between py-1.5">
                  <div className="flex items-center gap-2 truncate">
                    <Globe className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="text-slate-700 dark:text-zinc-300 truncate">Demo / Staging</span>
                  </div>
                  <SafeExternalLink
                    href={negocio.staging_url}
                    className="px-2 py-0.5 rounded bg-inset border border-line hover:border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-2xs font-medium transition-colors shrink-0 flex items-center gap-1"
                  >
                    <span>Ver demo</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </SafeExternalLink>
                </div>
              )}

              {negocio.produccion_url && (
                <div className="flex items-center justify-between py-1.5">
                  <div className="flex items-center gap-2 truncate">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span className="text-slate-700 dark:text-zinc-300 truncate">Producción</span>
                  </div>
                  <SafeExternalLink
                    href={negocio.produccion_url}
                    className="px-2 py-0.5 rounded bg-inset border border-line hover:border-blue-500/40 text-blue-600 dark:text-blue-400 text-2xs font-medium transition-colors shrink-0 flex items-center gap-1"
                  >
                    <span>Visitar</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </SafeExternalLink>
                </div>
              )}

              {negocio.figma_url && (
                <div className="flex items-center justify-between py-1.5">
                  <div className="flex items-center gap-2 truncate">
                    <Figma className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                    <span className="text-slate-700 dark:text-zinc-300 truncate">Diseño Figma</span>
                  </div>
                  <SafeExternalLink
                    href={negocio.figma_url}
                    className="px-2 py-0.5 rounded bg-inset border border-line hover:border-purple-500/40 text-purple-600 dark:text-purple-400 text-2xs font-medium transition-colors shrink-0 flex items-center gap-1"
                  >
                    <span>Figma</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </SafeExternalLink>
                </div>
              )}
            </div>
          </div>

          <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-emerald-500" />
              <span>Estructura financiera</span>
            </h4>

            <div className="divide-y divide-line text-xs tabular-nums">
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 dark:text-zinc-400">Total presupuestado</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {formatCurrency(negocio.valor_estimado || 0, negocio.moneda || 'USD')}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 dark:text-zinc-400">
                  Anticipo ({negocio.anticipo_porcentaje ?? 50}%)
                </span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(
                    negocio.anticipo_monto ??
                      ((negocio.valor_estimado || 0) * (negocio.anticipo_porcentaje ?? 50)) / 100,
                    negocio.moneda || 'USD'
                  )}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 dark:text-zinc-400">Saldo contra entrega</span>
                <span className="font-medium text-blue-600 dark:text-blue-400">
                  {formatCurrency(
                    negocio.saldo_monto ??
                      (negocio.valor_estimado || 0) -
                        ((negocio.valor_estimado || 0) * (negocio.anticipo_porcentaje ?? 50)) / 100,
                    negocio.moneda || 'USD'
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
