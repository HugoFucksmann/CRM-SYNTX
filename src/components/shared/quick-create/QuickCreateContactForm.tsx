import React, { useState, useRef, useEffect } from 'react';
import { useContactos } from '../../../hooks/useContactos';
import { useEmpresas } from '../../../hooks/useEmpresas';
import { usePerfiles } from '../../../hooks/usePerfiles';
import { useAuth } from '../../../context/AuthContext';
import { sanitizeUUID } from '../../../lib/utils';
import { Building2, Phone, Briefcase } from 'lucide-react';

interface QuickCreateContactFormProps {
  onClose: () => void;
  defaultEmpresaId?: string;
}

export function QuickCreateContactForm({ onClose, defaultEmpresaId }: QuickCreateContactFormProps) {
  const { user } = useAuth();
  const { createContacto, isCreating } = useContactos('', { enabled: false });
  const { allEmpresas } = useEmpresas();
  const { perfiles, isLoading: isLoadingPerfiles, isError: isErrorPerfiles } = usePerfiles();

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [cargo, setCargo] = useState('');
  const [empresaId, setEmpresaId] = useState(defaultEmpresaId || '');
  const [empresaCustom, setEmpresaCustom] = useState('');
  const [fuente, setFuente] = useState('Manual CRM');
  const [responsableKey, setResponsableKey] = useState('');
  const [recibirEmailsEtapas, setRecibirEmailsEtapas] = useState(true);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const defaultResponsableKey =
    perfiles.find(p => p.id === user?.id)?.id ||
    perfiles[0]?.id ||
    user?.id ||
    '';
  const effectiveResponsableKey = responsableKey || defaultResponsableKey;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !email.trim()) return;

    const selectedPerfil = perfiles.find(p => p.id === effectiveResponsableKey);
    const resolvedRespId = selectedPerfil
      ? sanitizeUUID(selectedPerfil.id)
      : sanitizeUUID(effectiveResponsableKey);
    const resolvedRespNombre = selectedPerfil
      ? selectedPerfil.nombre_completo || selectedPerfil.email
      : effectiveResponsableKey && effectiveResponsableKey === user?.id
      ? user.email || null
      : null;

    const selectedEmpresaObj = allEmpresas.find(emp => emp.id === empresaId);
    const empresaFinal = selectedEmpresaObj ? selectedEmpresaObj.nombre : (empresaCustom.trim() || null);

    try {
      await createContacto({
        nombre: nombre.trim(),
        email: email.trim(),
        telefono: telefono.trim() || null,
        cargo: cargo.trim() || null,
        empresa_id: empresaId || null,
        empresa: empresaFinal,
        fuente: fuente.trim() || null,
        responsable_id: resolvedRespId,
        responsable_nombre: resolvedRespNombre,
        recibir_emails_etapas: recibirEmailsEtapas,
      });
      if (isMountedRef.current) {
        onClose();
      }
    } catch {
      // Toast manejado por el hook; mantenemos el modal abierto para reintentar
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
          Nuevo Contacto
        </h3>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
            Nombre completo *
          </label>
          <input
            type="text"
            required
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            placeholder="Ej. Sofía Morales"
            className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Email * (Único)
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="sofia@empresa.com"
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Teléfono
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="tel"
                value={telefono}
                onChange={e => setTelefono(e.target.value)}
                placeholder="+34 600 000 000"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Empresa / Cuenta
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                value={empresaId}
                onChange={e => {
                  setEmpresaId(e.target.value);
                  if (e.target.value) setEmpresaCustom('');
                }}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70"
              >
                <option value="">-- Sin empresa / Otra --</option>
                {allEmpresas.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.nombre}
                  </option>
                ))}
              </select>
            </div>
            {!empresaId && (
              <input
                type="text"
                value={empresaCustom}
                onChange={e => setEmpresaCustom(e.target.value)}
                placeholder="O escribe nombre de empresa..."
                className="w-full mt-2 px-3.5 py-2 text-sm rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:border-accent/70"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Cargo / Rol
            </label>
            <div className="relative">
              <Briefcase className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={cargo}
                onChange={e => setCargo(e.target.value)}
                placeholder="Ej. CTO, Director..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Fuente
            </label>
            <input
              type="text"
              value={fuente}
              onChange={e => setFuente(e.target.value)}
              placeholder="Inbound Web / Referido"
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-faint focus:outline-hidden focus:border-accent/70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              Responsable (Owner)
            </label>
            <select
              value={effectiveResponsableKey}
              onChange={e => setResponsableKey(e.target.value)}
              disabled={isLoadingPerfiles}
              className="w-full px-3.5 py-2.5 rounded-md bg-inset dark:bg-page border border-line text-slate-900 dark:text-white text-sm focus:outline-hidden focus:border-accent/70 disabled:opacity-60"
            >
              {isLoadingPerfiles ? (
                <option value="">Cargando responsables...</option>
              ) : (
                <>
                  <option value="">-- Sin responsable --</option>
                  {perfiles.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nombre_completo || p.email} ({p.rol || 'agent'}){p.id === user?.id ? ' • Tú' : ''}
                    </option>
                  ))}
                  {perfiles.length === 0 && user?.id && (
                    <option value={user.id}>
                      {user.email || 'Usuario actual'} (Tú)
                    </option>
                  )}
                </>
              )}
            </select>
            {isErrorPerfiles && (
              <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                No se pudieron cargar perfiles; se usará tu usuario o sin asignar.
              </p>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
          <div>
            <span className="text-sm font-medium text-slate-900 dark:text-white block">
              Emails de avance de etapa
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400 block">
              Enviar actualización por correo en cambios de fase
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRecibirEmailsEtapas(!recibirEmailsEtapas)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              recibirEmailsEtapas ? 'bg-accent' : 'bg-slate-300 dark:bg-raised'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface ring-0 transition duration-200 ease-in-out ${
                recibirEmailsEtapas ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      <div className="px-6 py-3.5 flex justify-end gap-2.5 border-t border-line bg-inset shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white bg-surface border border-line rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isCreating}
          className="px-5 py-2 text-sm font-semibold text-white bg-accent hover:bg-accent-hover rounded-md disabled:opacity-50 transition-colors cursor-pointer"
        >
          {isCreating ? 'Guardando...' : 'Crear Contacto'}
        </button>
      </div>
    </form>
  );
}
