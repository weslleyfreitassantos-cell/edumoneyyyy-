import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { gradeService } from '../services/gradeService';
import { attendanceService } from '../services/attendanceService';
import { attendanceKeys } from './useAttendance';
import { gradeKeys } from './useGrades';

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

export function useGuardianAcademicPrefetch(institutionId: string | undefined, studentIds: string[], selectedStudentId?: string) {
  const client = useQueryClient();
  useEffect(() => {
    if (!institutionId || !studentIds.length) return;
    let active = true;
    const ordered = [...new Set(studentIds)];
    if (selectedStudentId && ordered.includes(selectedStudentId)) {
      ordered.splice(ordered.indexOf(selectedStudentId), 1);
      ordered.unshift(selectedStudentId);
    }
    let next = 0;
    const worker = async () => {
      while (active && next < ordered.length) {
        const studentId = ordered[next++];
        await Promise.all([
          client.prefetchQuery({
            queryKey: gradeKeys.studentSummary(institutionId, studentId),
            queryFn: () => gradeService.getStudentGradeSummary(institutionId, studentId),
            staleTime: GUARDIAN_DASHBOARD_STALE_TIME,
          }),
          client.prefetchQuery({
            queryKey: attendanceKeys.studentSummary(institutionId, studentId),
            queryFn: () => attendanceService.getStudentAttendanceSummary(institutionId, studentId),
            staleTime: GUARDIAN_DASHBOARD_STALE_TIME,
          }),
        ]);
      }
    };
    void Promise.all([worker(), worker()]);
    return () => { active = false; };
  }, [client, institutionId, studentIds, selectedStudentId]);
}
