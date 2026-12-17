import { useQuery } from '@tanstack/react-query';

import {
  guardianDashboardService,
  type GuardianDashboardData,
  type GuardianAcademicDashboardData,
} from '../services/guardianDashboardService';

export const GUARDIAN_DASHBOARD_STALE_TIME = 1000 * 60 * 5;

export const guardianDashboardKeys = {
  detail: (profileId: string, institutionId: string) =>
    ['guardian-dashboard', profileId, institutionId] as const,
};

export function useGuardianDashboard(
  profileId: string | undefined,
  institutionId: string | undefined,
  enabled = true,
) {
  return useQuery<GuardianDashboardData>({
    queryKey: guardianDashboardKeys.detail(
      profileId ?? '',
      institutionId ?? '',
    ),

    queryFn: () => {
      if (!profileId) {
        throw new Error(
          'O perfil do responsável não foi informado.',
        );
      }

      if (!institutionId) {
        throw new Error(
          'A instituição do responsável não foi informada.',
        );
      }

      return guardianDashboardService
        .getDashboard(
          profileId,
          institutionId,
        );
    },

    enabled: Boolean(
      enabled && profileId && institutionId,
    ),

    staleTime: GUARDIAN_DASHBOARD_STALE_TIME,
  });
}

export function useGuardianAcademicContexts(
  profileId: string | undefined,
  institutionId: string | undefined,
  enabled: boolean,
) {
  return useQuery<GuardianAcademicDashboardData>({
    queryKey: ['guardian-academic-contexts', profileId ?? '', institutionId ?? ''],
    queryFn: () => {
      if (!profileId || !institutionId) throw new Error('Perfil e instituição são obrigatórios.');
      return guardianDashboardService.getAcademicContexts(profileId, institutionId);
    },
    enabled: Boolean(enabled && profileId && institutionId),
    staleTime: GUARDIAN_DASHBOARD_STALE_TIME,
    retry: false,
  });
}
