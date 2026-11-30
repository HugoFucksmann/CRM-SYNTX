import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Reunion } from '../types/crm';
import { getReunionesStorage, saveReunionStorage, deleteReunionStorage } from '../services/reunionesService';
import { useContactos } from './useContactos';
import { useNegocios } from './useNegocios';
import { useProyectos } from './useProyectos';
import { useToast } from '../context/ToastContext';
import { cleanMeetingTitle, toSafeISOMinute } from '../lib/utils';

export function useReuniones(filters?: {
  contactoId?: string;
  negocioId?: string;
  proyectoId?: string;
  entityIds?: string[];
  enabled?: boolean;
  includeRelations?: boolean;
}) {
  const isEnabled = filters?.enabled ?? true;
  const includeRelations = filters?.includeRelations ?? true;
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const { allContactos } = useContactos('', { enabled: isEnabled && includeRelations });
  const { negocios, allNegocios } = useNegocios({ enabled: isEnabled });
  const { allProyectos } = useProyectos({ enabled: isEnabled && includeRelations });

  const manualQuery = useQuery({
    queryKey: ['reuniones'],
    queryFn: async () => {
      const list = await getReunionesStorage();
      return list.map(r => ({
        ...r,
        titulo: cleanMeetingTitle(r.titulo),
      }));
    },
    staleTime: 1000 * 30,
    enabled: isEnabled,
  });

  const allMergedReuniones: Reunion[] = useMemo(() => {
    const manualReuniones = manualQuery.data || [];
    const contactosById = new Map(allContactos.map(c => [c.id, c]));
    const negociosById = new Map(allNegocios.map(n => [n.id, n]));
    const proyectosById = new Map(allProyectos.map(p => [p.id, p]));

    // Set of Negocio IDs and Contact+Date keys already covered by real reuniones
    const coveredNegocioIds = new Set<string>();
    const coveredContactDateKeys = new Set<string>();

    // Enriquecer con contacto, negocio y proyecto por separado
    const enrichedReuniones: Reunion[] = manualReuniones.map(r => {
      const contacto = r.contacto || (r.contacto_id ? contactosById.get(r.contacto_id) : null) || null;
      const negocio = r.negocio || (r.negocio_id ? negociosById.get(r.negocio_id) : null) || null;
      const proyecto = r.proyecto || (r.proyecto_id ? proyectosById.get(r.proyecto_id) : null) || null;

      if (r.negocio_id) coveredNegocioIds.add(r.negocio_id);
      if (r.contacto_id && r.fecha_inicio) {
        const isoMin = toSafeISOMinute(r.fecha_inicio);
        if (isoMin) {
          coveredContactDateKeys.add(`${r.contacto_id}_${isoMin}`);
        }
      }

      const isCalcom = r.tipo === 'calcom' || r.organizador === 'Cal.com' || r.fuente === 'Cal.com';

      return {
        ...r,
        tipo: isCalcom ? 'calcom' : (r.tipo || 'manual'),
        negocio_id: r.negocio_id ?? null,
        proyecto_id: r.proyecto_id ?? null,
        contacto,
        negocio,
        proyecto,
      };
    });

    // Only include active deals in agenda if they have an explicit meeting link or are in the specific 'reunion_agendada' stage
    const dealMeetings: Reunion[] = negocios
      .filter(n => (n.link_reunion || n.etapa === 'reunion_agendada' || n.titulo_reunion) && !coveredNegocioIds.has(n.id))
      .filter(n => {
        if (n.contacto_id && n.fecha_inicio) {
          const isoMin = toSafeISOMinute(n.fecha_inicio);
          if (isoMin && coveredContactDateKeys.has(`${n.contacto_id}_${isoMin}`)) return false;
        }
        return true;
      })
      .map(n => {
        const contact = n.contacto || n.cliente || (n.contacto_id ? contactosById.get(n.contacto_id) : null) || null;
        const meetingTitle = n.titulo_reunion || (n.nombre_proyecto ? cleanMeetingTitle(n.nombre_proyecto) : 'Reunión Comercial');
        return {
          id: `calcom_deal_${n.id}`,
          created_at: n.created_at,
          contacto_id: n.contacto_id || n.cliente_id || null,
          negocio_id: n.id,
          proyecto_id: null,
          titulo: cleanMeetingTitle(meetingTitle),
          fecha_inicio: n.fecha_inicio || n.created_at,
          fecha_fin: n.fecha_fin || null,
          link: n.link_reunion || null,
          notas: n.notas || null,
          tipo: 'calcom',
          contacto: contact,
          negocio: n,
          proyecto: null,
        };
      });

    // Deduplicate and sort meetings by date ascending
    const seenKeys = new Set<string>();
    const uniqueReuniones: Reunion[] = [];
    const appendUnique = (items: Reunion[]) => {
      for (const r of items) {
        const key = r.id;
        const isoMin = r.contacto_id ? toSafeISOMinute(r.fecha_inicio) : '';
        const altKey = r.contacto_id && isoMin ? `${r.contacto_id}_${isoMin}` : null;

        if (!seenKeys.has(key) && (!altKey || !seenKeys.has(altKey))) {
          seenKeys.add(key);
          if (altKey) seenKeys.add(altKey);
          uniqueReuniones.push(r);
        }
      }
    };

    appendUnique(enrichedReuniones);
    appendUnique(dealMeetings);

    return uniqueReuniones
      .map(r => {
        const ts = new Date(r.fecha_inicio).getTime();
        return { r, ts: isNaN(ts) ? 0 : ts };
      })
      .sort((a, b) => a.ts - b.ts)
      .map(entry => entry.r);
  }, [manualQuery.data, allContactos, allNegocios, allProyectos, negocios]);

  const targetProjId = filters?.proyectoId || filters?.negocioId;
  const entityIdsKey = filters?.entityIds?.filter(Boolean).join('|') || '';
  const scopedEntityIdSet = useMemo(() => {
    const set = new Set<string>();
    if (entityIdsKey) {
      for (const id of entityIdsKey.split('|')) {
        if (id) set.add(id);
      }
    }
    if (targetProjId) set.add(targetProjId);
    return set;
  }, [entityIdsKey, targetProjId]);
  const hasScopedEntities = scopedEntityIdSet.size > 0;
  const filterContactoId = filters?.contactoId;

  const filteredReuniones = useMemo(() => {
    if (!filterContactoId && !hasScopedEntities) return allMergedReuniones;
    return allMergedReuniones.filter(r => {
      if (filterContactoId && r.contacto_id !== filterContactoId) return false;
      if (hasScopedEntities) {
        const matchesProj = Boolean(r.proyecto_id && scopedEntityIdSet.has(r.proyecto_id));
        const matchesNeg = Boolean(r.negocio_id && scopedEntityIdSet.has(r.negocio_id));
        if (!matchesProj && !matchesNeg) return false;
      }
      return true;
    });
  }, [allMergedReuniones, filterContactoId, hasScopedEntities, scopedEntityIdSet]);

  const saveMutation = useMutation({
    mutationFn: async (reunion: Partial<Reunion>) => {
      const payload = {
        ...reunion,
        titulo: cleanMeetingTitle(reunion.titulo),
      };
      return await saveReunionStorage(payload);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['reuniones'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success(`Reunión "${cleanMeetingTitle(data.titulo)}" agendada`);
    },
    onError: (err: Error) => {
      error(`Error al agendar reunión: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (id.startsWith('calcom_')) {
        throw new Error('Las reuniones de Cal.com están sincronizadas con el negocio y son de solo lectura.');
      }
      return await deleteReunionStorage(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reuniones'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      success('Reunión eliminada');
    },
    onError: (err: Error) => {
      error(err.message);
    },
  });

  return useMemo(
    () => ({
      reuniones: filteredReuniones,
      allReuniones: allMergedReuniones,
      isLoading: manualQuery.isLoading,
      isError: manualQuery.isError,
      error: manualQuery.error,
      refetch: manualQuery.refetch,
      saveReunion: saveMutation.mutateAsync,
      isSaving: saveMutation.isPending,
      deleteReunion: deleteMutation.mutateAsync,
      isDeleting: deleteMutation.isPending,
    }),
    [
      filteredReuniones,
      allMergedReuniones,
      manualQuery.isLoading,
      manualQuery.isError,
      manualQuery.error,
      manualQuery.refetch,
      saveMutation.mutateAsync,
      saveMutation.isPending,
      deleteMutation.mutateAsync,
      deleteMutation.isPending,
    ]
  );
}
