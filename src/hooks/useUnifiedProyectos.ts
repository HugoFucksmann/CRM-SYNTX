import { useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchProyectos } from './useProyectos';
import { fetchNegocios } from './useNegocios';
import { Contacto, Empresa } from '../types/crm';

export interface UnifiedProyectoNegocio {
  id: string;
  nombre_proyecto: string;
  pipeline: 'ventas' | 'desarrollo';
  etapa?: string;
  negocio_id?: string | null;
  contacto_id?: string | null;
  empresa_id?: string | null;
  contacto?: Contacto | null;
  empresa?: Empresa | null;
  valor_estimado?: number;
  moneda?: string;
  archivado?: boolean;
  link_reunion?: string | null;
}

export function resolveEntityLinkIds(
  selectedId: string,
  entities: Array<{ id: string; pipeline?: 'ventas' | 'desarrollo'; negocio_id?: string | null }>,
  fallback?: { negocio_id?: string | null; proyecto_id?: string | null }
): { negocio_id: string | null; proyecto_id: string | null } {
  if (!selectedId) {
    return { negocio_id: null, proyecto_id: null };
  }
  const found = entities.find(e => e.id === selectedId);
  if (found) {
    if (found.pipeline === 'desarrollo') {
      return {
        proyecto_id: found.id,
        negocio_id: found.negocio_id || null,
      };
    }
    return {
      negocio_id: found.id,
      proyecto_id: null,
    };
  }
  if (fallback && (fallback.negocio_id === selectedId || fallback.proyecto_id === selectedId)) {
    return {
      negocio_id: fallback.negocio_id ?? null,
      proyecto_id: fallback.proyecto_id ?? null,
    };
  }
  return { negocio_id: selectedId, proyecto_id: null };
}

export function useUnifiedProyectos() {
  const proyectosQuery = useQuery({
    queryKey: ['proyectos'],
    queryFn: fetchProyectos,
    staleTime: 1000 * 30,
  });

  const negociosQuery = useQuery({
    queryKey: ['negocios'],
    queryFn: fetchNegocios,
    staleTime: 1000 * 30,
  });

  const isLoading = proyectosQuery.isLoading || negociosQuery.isLoading;

  const allProyectosYNegocios = useMemo<UnifiedProyectoNegocio[]>(() => {
    const projs = proyectosQuery.data || [];
    const negs = negociosQuery.data || [];

    const map = new Map<string, UnifiedProyectoNegocio>();

    // 1. Add all development projects
    for (const p of projs) {
      if (p.archivado) continue;
      const nombre = (p.nombre || p.nombre_proyecto || 'Proyecto sin título').trim();
      map.set(p.id, {
        id: p.id,
        nombre_proyecto: nombre,
        pipeline: 'desarrollo',
        etapa: p.etapa,
        negocio_id: p.negocio_id || null,
        contacto_id: p.contacto_id || p.cliente_id || null,
        empresa_id: p.empresa_id || null,
        contacto: p.contacto || p.cliente || null,
        empresa: p.empresa || null,
        valor_estimado: p.presupuesto_total || p.valor_estimado || 0,
        moneda: p.moneda || 'USD',
        archivado: Boolean(p.archivado),
      });
      // Also register by linked negocio_id to avoid duplication
      if (p.negocio_id) {
        map.set(`negocio_${p.negocio_id}`, map.get(p.id)!);
      }
    }

    // 2. Add sales deals / opportunities if not already represented
    for (const n of negs) {
      if (n.archivado) continue;
      // If already mapped via id or linked negocio_id, skip duplicate
      if (map.has(n.id) || map.has(`negocio_${n.id}`)) continue;

      const nombre = (n.nombre_proyecto || n.nombre || 'Oportunidad sin título').trim();
      map.set(n.id, {
        id: n.id,
        nombre_proyecto: nombre,
        pipeline: 'ventas',
        etapa: n.etapa,
        negocio_id: n.id,
        contacto_id: n.contacto_id || n.cliente_id || null,
        empresa_id: n.empresa_id || null,
        contacto: n.contacto || n.cliente || null,
        empresa: n.empresa || null,
        valor_estimado: Number(n.valor ?? n.valor_estimado ?? 0),
        moneda: n.moneda || 'USD',
        archivado: Boolean(n.archivado),
        link_reunion: n.link_reunion || null,
      });
    }

    // Return unique items (ignoring the alias keys)
    const result: UnifiedProyectoNegocio[] = [];
    const seenIds = new Set<string>();
    for (const [key, item] of map.entries()) {
      if (key.startsWith('negocio_')) continue;
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        result.push(item);
      }
    }

    // Sort alphabetically by project name
    return result.sort((a, b) => a.nombre_proyecto.localeCompare(b.nombre_proyecto));
  }, [proyectosQuery.data, negociosQuery.data]);

  const refetchProyectos = proyectosQuery.refetch;
  const refetchNegocios = negociosQuery.refetch;
  const refetch = useCallback(() => {
    refetchProyectos();
    refetchNegocios();
  }, [refetchProyectos, refetchNegocios]);

  return useMemo(
    () => ({
      allProyectosYNegocios,
      isLoading,
      refetch,
    }),
    [allProyectosYNegocios, isLoading, refetch]
  );
}
