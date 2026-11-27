import React from 'react';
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

interface NegocioGeneralTabProps {
  negocio: Proyecto;
  isVentasGanado: boolean;
  canWrite: boolean;
  notas: Nota[];
  progresoTareas: number;
  tareasCompletadas: number;
  tareasPendientesCount: number;
  quickActivityTipo: 'nota' | 'llamada' | 'seguimiento';
  setQuickActivityTipo: (tipo: 'nota' | 'llamada' | 'seguimiento') => void;
  quickActivityDireccion: 'entrante' | 'saliente';
  setQuickActivityDireccion: (dir: 'entrante' | 'saliente') => void;
  quickActivityText: string;
  setQuickActivityText: (val: string) => void;
  isSavingActivity: boolean;
  onAddQuickActivity: (e: React.FormEvent) => void;
  onOpenStartDev: () => void;
  onOpenQuickCreateNota: () => void;
  onStartEditing: () => void;
}

export const NegocioGeneralTab: React.FC<NegocioGeneralTabProps> = ({
  negocio,
  isVentasGanado,
  canWrite,
  notas,
  progresoTareas,
  tareasCompletadas,
  tareasPendientesCount,
  quickActivityTipo,
  setQuickActivityTipo,
  quickActivityDireccion,
  setQuickActivityDireccion,
  quickActivityText,
  setQuickActivityText,
  isSavingActivity,
  onAddQuickActivity,
  onOpenStartDev,
  onOpenQuickCreateNota,
  onStartEditing,
}) => {
  return (
    <div className="space-y-4">
      {isVentasGanado && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-500/15 via-[#ff5500]/10 to-amber-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-4 shadow-sm animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/40">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>🎉 Negocio Ganado — Listo para Desarrollar</span>
                <span className="px-2 py-0.5 rounded-full text-2xs bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 ">
                  Cierre Comercial Exitoso
                </span>
              </h4>
              <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">
                El presupuesto está acordado. Puedes iniciar el ciclo de desarrollo para transferir el proyecto al tablero técnico (fase Inicio de Proyecto).
              </p>
            </div>
          </div>
          <button
            onClick={onOpenStartDev}
            disabled={!canWrite}
            title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#ff5500] to-amber-600 hover:from-[#e64d00] hover:to-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer shrink-0"
          >
            <Rocket className="w-4 h-4" />
            <span>🚀 Transferir a Tablero de Desarrollo</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Registrar Actividad Rápida
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {quickActivityTipo === 'llamada' && (
                  <div className="flex items-center gap-1 bg-purple-500/10 border border-purple-500/25 rounded p-0.5">
                    {(['saliente', 'entrante'] as const).map(dir => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setQuickActivityDireccion(dir)}
                        className={`px-2 py-0.5 rounded text-2xs  capitalize transition-all cursor-pointer ${
                          quickActivityDireccion === dir
                            ? 'bg-purple-600 text-white font-bold'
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
                      className={`px-2.5 py-1 rounded text-2xs  capitalize transition-all cursor-pointer ${
                        quickActivityTipo === tipo
                          ? 'bg-[#ff5500] text-white font-bold'
                          : 'bg-slate-100 dark:bg-[#18181c] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {tipo}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <form onSubmit={onAddQuickActivity} className="space-y-2">
              <textarea
                rows={2}
                value={quickActivityText}
                onChange={e => setQuickActivityText(e.target.value)}
                disabled={!canWrite}
                placeholder={`Escribe el detalle de la ${quickActivityTipo}...`}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-300 dark:border-[#222227] text-slate-900 dark:text-white text-xs focus:border-[#ff5500] outline-none disabled:opacity-50"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!canWrite || isSavingActivity || !quickActivityText.trim()}
                  title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#18181c] hover:bg-[#ff5500] text-slate-700 dark:text-zinc-200 hover:text-white border border-slate-300 dark:border-[#26262c] hover:border-[#ff5500] text-xs font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Guardar Actividad
                </button>
              </div>
            </form>
          </div>

          {(negocio.notas || negocio.descripcion) && (
            <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-5 shadow-sm space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <FileText className="w-4 h-4 text-[#ff5500]" />
                <span>Brief / Especificaciones del Proyecto</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-[#0b0b0d] p-4 rounded-lg border border-slate-200 dark:border-[#1f1f24]">
                {negocio.notas || negocio.descripcion}
              </p>
            </div>
          )}

          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Notas y Llamadas del Negocio ({notas.length})
              </h3>
              <button
                onClick={onOpenQuickCreateNota}
                disabled={!canWrite}
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                className="text-xs font-semibold text-[#ff5500] hover:text-[#e64d00] flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Crear Nota / Llamada</span>
              </button>
            </div>

            {notas.length === 0 ? (
              <div className="p-6 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-dashed border-slate-200 dark:border-[#1f1f24] text-center text-xs text-slate-500 dark:text-zinc-500 ">
                No hay notas o llamadas registradas en este negocio
              </div>
            ) : (
              <div className="space-y-2.5">
                {notas.slice(0, 5).map(a => (
                  <div key={a.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-[#1f1f24] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded text-2xs bg-slate-200 dark:bg-[#18181c] text-[#ff5500] font-bold">
                          {a.tipo}
                        </span>
                        {a.tipo === 'llamada' && a.direccion && (
                          <span className="px-1.5 py-0.5 rounded text-2xs bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/30 font-semibold">
                            {a.direccion === 'entrante' || a.direccion === 'inbound' ? 'Entrante' : 'Saliente'}
                          </span>
                        )}
                        <span className="font-bold text-slate-900 dark:text-white">{a.titulo}</span>
                        {a.responsable && (
                          <span className="text-2xs text-slate-400 dark:text-zinc-500 ">
                            ({a.responsable})
                          </span>
                        )}
                      </div>
                      <span className="text-2xs text-slate-500 dark:text-zinc-500 ">
                        {formatDateTime(a.fecha || a.created_at)}
                      </span>
                    </div>
                    {a.descripcion && <p className="text-slate-700 dark:text-zinc-300 leading-relaxed text-xs">{a.descripcion}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#1f1f24] pb-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Cliente Vinculado</h3>
              {negocio.contacto && (
                <Link
                  to={`/contactos/${negocio.contacto.id}`}
                  className="text-2xs text-[#ff5500] hover:underline flex items-center gap-1"
                >
                  <span>Ver ficha</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>

            {negocio.contacto ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
                  <span className="font-bold text-slate-900 dark:text-white">{negocio.contacto.nombre}</span>
                </div>
                {negocio.contacto.empresa && (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                    <Building className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
                    <span>{negocio.contacto.empresa}</span>
                  </div>
                )}
                {negocio.contacto.email && (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                    <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
                    <SafeExternalLink
                      href={`mailto:${negocio.contacto.email}`}
                      allowMailto
                      renderInvalidAsText
                      className="text-slate-700 dark:text-zinc-300 hover:text-[#ff5500] truncate"
                    >
                      {negocio.contacto.email}
                    </SafeExternalLink>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-400 dark:text-zinc-500 ">No hay contacto vinculado a este negocio.</div>
            )}
          </div>

          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 dark:text-white">Avance de Tareas</span>
              <span className=" font-bold text-[#ff5500]">{progresoTareas}%</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-[#18181c] h-2 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#ff5500] to-amber-500 h-full transition-all duration-300"
                style={{ width: `${progresoTareas}%` }}
              />
            </div>
            <div className="flex justify-between text-2xs text-slate-500 dark:text-zinc-500 ">
              <span>{tareasCompletadas} completadas</span>
              <span>{tareasPendientesCount} pendientes</span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-[#ff5500]" />
                <span>Entornos & Enlaces Técnicos</span>
              </h4>
              <button
                onClick={onStartEditing}
                disabled={!canWrite}
                title={!canWrite ? 'Solo lectura: tu rol no permite modificar datos' : undefined}
                className="text-2xs text-slate-500 dark:text-zinc-400 hover:text-[#ff5500] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Editar
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {negocio.repositorio_url ? (
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#13151d] border border-slate-200 dark:border-[#1f1f24]">
                  <div className="flex items-center gap-2 truncate">
                    <GitBranch className="w-4 h-4 text-[#ff5500] shrink-0" />
                    <span className=" text-slate-700 dark:text-zinc-300 truncate">Repositorio Git</span>
                  </div>
                  <SafeExternalLink
                    href={negocio.repositorio_url}
                    className="px-2 py-1 rounded bg-[#ff5500]/10 hover:bg-[#ff5500] text-[#ff5500] hover:text-white text-2xs font-bold transition-all shrink-0 flex items-center gap-1"
                  >
                    <span>Abrir</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </SafeExternalLink>
                </div>
              ) : (
                <div className="text-2xs text-slate-400 dark:text-zinc-500 py-0.5">
                  • Repositorio Git no configurado
                </div>
              )}

              {negocio.staging_url && (
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#13151d] border border-slate-200 dark:border-[#1f1f24]">
                  <div className="flex items-center gap-2 truncate">
                    <Globe className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className=" text-slate-700 dark:text-zinc-300 truncate">Demo / Staging</span>
                  </div>
                  <SafeExternalLink
                    href={negocio.staging_url}
                    className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-600 text-emerald-600 dark:text-emerald-400 hover:text-white text-2xs font-bold transition-all shrink-0 flex items-center gap-1"
                  >
                    <span>Ver Demo</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </SafeExternalLink>
                </div>
              )}

              {negocio.produccion_url && (
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#13151d] border border-slate-200 dark:border-[#1f1f24]">
                  <div className="flex items-center gap-2 truncate">
                    <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />
                    <span className=" text-slate-700 dark:text-zinc-300 truncate">Producción</span>
                  </div>
                  <SafeExternalLink
                    href={negocio.produccion_url}
                    className="px-2 py-1 rounded bg-blue-500/10 hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white text-2xs font-bold transition-all shrink-0 flex items-center gap-1"
                  >
                    <span>Visitar</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </SafeExternalLink>
                </div>
              )}

              {negocio.figma_url && (
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#13151d] border border-slate-200 dark:border-[#1f1f24]">
                  <div className="flex items-center gap-2 truncate">
                    <Figma className="w-4 h-4 text-purple-500 shrink-0" />
                    <span className=" text-slate-700 dark:text-zinc-300 truncate">Diseño Figma</span>
                  </div>
                  <SafeExternalLink
                    href={negocio.figma_url}
                    className="px-2 py-1 rounded bg-purple-500/10 hover:bg-purple-600 text-purple-600 dark:text-purple-400 hover:text-white text-2xs font-bold transition-all shrink-0 flex items-center gap-1"
                  >
                    <span>Figma</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </SafeExternalLink>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-[#1f1f24] rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-emerald-500" />
                <span>Estructura Financiera & Seña</span>
              </h4>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#1f1f24]">
                <span className="text-slate-500 dark:text-zinc-400">Total Presupuestado:</span>
                <span className="font-bold text-slate-900 dark:text-white ">
                  {formatCurrency(negocio.valor_estimado || 0, negocio.moneda || 'USD')}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#1f1f24]">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1">
                  <span>Anticipo / Seña ({negocio.anticipo_porcentaje ?? 50}%):</span>
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 ">
                  {formatCurrency(
                    negocio.anticipo_monto ??
                      ((negocio.valor_estimado || 0) * (negocio.anticipo_porcentaje ?? 50)) / 100,
                    negocio.moneda || 'USD'
                  )}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500 dark:text-zinc-400">Saldo contra Entrega:</span>
                <span className="font-bold text-blue-600 dark:text-blue-400 ">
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
};
