import { useQuery } from '@tanstack/react-query';
import { getHistorialStorage } from '../services/historialService';

export function useHistorial(targetIdOrIds?: string | string[]) {
  const cacheKey = Array.isArray(targetIdOrIds) ? targetIdOrIds.join(',') : targetIdOrIds;
  const isEnabled =
    targetIdOrIds === undefined ||
    (Array.isArray(targetIdOrIds) ? targetIdOrIds.length > 0 : Boolean(targetIdOrIds));
  return useQuery({
    queryKey: ['historial', cacheKey],
    queryFn: async () => {
      return await getHistorialStorage(targetIdOrIds);
    },
    staleTime: 1000 * 30,
    enabled: isEnabled,
  });
}
