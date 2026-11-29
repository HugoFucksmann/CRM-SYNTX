import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plantilla, CategoriaPlantilla, CanalMensaje } from '../types/crm';
import { getPlantillasStorage, savePlantillaStorage, deletePlantillaStorage } from '../services/plantillasService';
import { useToast } from '../context/ToastContext';
import { normalizeString } from '../lib/utils';
import { DEFAULT_CRM_LINKS } from '../constants/links';

const EMPTY_PLANTILLAS: Plantilla[] = [];

export interface TemplateContextVars {
  nombre?: string;
  empresa?: string;
  email?: string;
  telefono?: string;
  proyecto?: string;
  calcom_link?: string;
  link_reunion?: string;
  drive_link?: string;
  [key: string]: string | undefined;
}

export function renderTemplateText(templateText: string, vars: TemplateContextVars): string {
  if (!templateText || !templateText.includes('{{')) {
    return templateText;
  }

  const normalizedMap: Record<string, string> = {
    nombre: vars.nombre || 'Estimado/a',
    empresa: vars.empresa || 'su empresa',
    email: vars.email || '',
    telefono: vars.telefono || '',
    proyecto: vars.proyecto || 'Proyecto de Software',
    calcom_link: vars.calcom_link || DEFAULT_CRM_LINKS.calcom_link,
    link_reunion: vars.link_reunion || DEFAULT_CRM_LINKS.link_reunion,
    drive_link: vars.drive_link || DEFAULT_CRM_LINKS.drive_link,
  };

  for (const [key, val] of Object.entries(vars)) {
    if (val !== undefined && val !== null) {
      normalizedMap[key.toLowerCase()] = String(val);
    }
  }

  let formattedFecha: string | null = null;

  // Single-pass lookup prevents chain re-interpolation, RegExp injection from key names,
  // and special String.replace patterns ($&, $$, $', $`) in variable values.
  return templateText.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (full, rawKey: string) => {
    const normalizedKey = rawKey.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(normalizedMap, normalizedKey)) {
      return normalizedMap[normalizedKey];
    }
    if (normalizedKey === 'fecha') {
      if (formattedFecha === null) {
        formattedFecha = new Date().toLocaleDateString('es-ES', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
      return formattedFecha;
    }
    return full;
  });
}

export function usePlantillas(filters?: {
  categoria?: CategoriaPlantilla | 'todas';
  canal?: CanalMensaje | 'general' | 'todos';
  searchTerm?: string;
  enabled?: boolean;
}) {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const query = useQuery({
    queryKey: ['plantillas'],
    queryFn: getPlantillasStorage,
    staleTime: 1000 * 30,
    enabled: filters?.enabled ?? true,
  });

  const allPlantillas = query.data || EMPTY_PLANTILLAS;
  const filterCategoria = filters?.categoria;
  const filterCanal = filters?.canal;
  const filterSearchTerm = filters?.searchTerm;

  const filteredPlantillas = useMemo(() => {
    const term = filterSearchTerm && filterSearchTerm.trim() !== '' ? normalizeString(filterSearchTerm) : '';
    return allPlantillas.filter(p => {
      if (filterCategoria && filterCategoria !== 'todas' && p.categoria !== filterCategoria) {
        return false;
      }
      if (filterCanal && filterCanal !== 'todos' && p.canal !== filterCanal && p.canal !== 'general') {
        return false;
      }
      if (term) {
        const inTitle = normalizeString(p.titulo).includes(term);
        const inContent = normalizeString(p.contenido).includes(term);
        const inSubject = p.asunto ? normalizeString(p.asunto).includes(term) : false;
        const inShortcut = p.atajo ? normalizeString(p.atajo).includes(term) : false;
        return inTitle || inContent || inSubject || inShortcut;
      }
      return true;
    });
  }, [allPlantillas, filterCategoria, filterCanal, filterSearchTerm]);

  const saveMutation = useMutation({
    mutationFn: async (plantilla: Partial<Plantilla>) => {
      return await savePlantillaStorage(plantilla);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['plantillas'] });
      success(`Plantilla "${data.titulo}" guardada`);
    },
    onError: (err: Error) => {
      error(`Error al guardar plantilla: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await deletePlantillaStorage(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plantillas'] });
      success('Plantilla eliminada');
    },
    onError: (err: Error) => {
      error(`Error al eliminar plantilla: ${err.message}`);
    },
  });

  const savePlantilla = saveMutation.mutateAsync;
  const deletePlantilla = deleteMutation.mutateAsync;

  return useMemo(
    () => ({
      plantillas: filteredPlantillas,
      allPlantillas,
      isLoading: query.isLoading,
      isError: query.isError,
      error: query.error,
      refetch: query.refetch,
      savePlantilla,
      deletePlantilla,
      isSaving: saveMutation.isPending,
      isDeleting: deleteMutation.isPending,
    }),
    [
      filteredPlantillas,
      allPlantillas,
      query.isLoading,
      query.isError,
      query.error,
      query.refetch,
      savePlantilla,
      deletePlantilla,
      saveMutation.isPending,
      deleteMutation.isPending,
    ]
  );
}
