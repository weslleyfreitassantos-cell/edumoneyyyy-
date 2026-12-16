import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  attendanceService,
  type AttendanceInstitutionFilters,
  type AttendanceRollCall,
  type AttendanceOffering,
  type AttendanceScheduleSlotSelection,
  type InstitutionAttendanceSummary,
  type InstitutionAttendanceTrendSession,
  type InstitutionPendingAttendanceSummary,
  type InstitutionClassDiaryFilters,
  type InstitutionClassDiarySummary,
  type SaveAttendanceRollCallInput,
  type StudentAttendanceSummary,
} from '../services/attendanceService';
import { workloadKeys } from './useWorkload';

export const attendanceKeys = {
  all: ['attendance'] as const,
  teacherOfferings: (
    profileId: string | undefined,
    institutionId: string | undefined,
    sessionDate: string | undefined,
  ) =>
    [
      ...attendanceKeys.all,
      'teacher-offerings',
      profileId,
      institutionId,
      sessionDate,
    ] as const,
  rollCall: (
    institutionId: string | undefined,
    subjectOfferingId: string | undefined,
    sessionDate: string | undefined,
    scheduleSlot?: AttendanceScheduleSlotSelection,
  ) =>
    [
      ...attendanceKeys.all,
      'roll-call',
      institutionId,
      subjectOfferingId,
      sessionDate,
      scheduleSlot?.startTime,
      scheduleSlot?.endTime,
    ] as const,
  studentSummary: (
    institutionId: string | undefined,
    studentId: string | undefined,
  ) =>
    [
      ...attendanceKeys.all,
      'student-summary',
      institutionId,
      studentId,
    ] as const,
  institutionSummary: (
    institutionId: string | undefined,
    filters: AttendanceInstitutionFilters,
  ) =>
    [
      ...attendanceKeys.all,
      'institution-summary',
      institutionId,
      filters,
    ] as const,
  institutionTrend: (
    institutionId: string | undefined,
    filters: AttendanceInstitutionFilters,
  ) => [...attendanceKeys.all, 'institution-trend', institutionId, filters] as const,
  institutionDiary: (
    institutionId: string | undefined,
    filters: InstitutionClassDiaryFilters,
  ) =>
    [
      ...attendanceKeys.all,
      'institution-diary',
      institutionId,
      filters,
    ] as const,
  institutionPendingSummary: (
    institutionId: string | undefined,
    filters: AttendanceInstitutionFilters,
  ) => [...attendanceKeys.all, 'institution-pending-summary', institutionId, filters] as const,
};

export function useTeacherAttendanceOfferings(
  profileId: string | undefined,
  institutionId: string | undefined,
  sessionDate: string | undefined,
) {
  return useQuery<AttendanceOffering[]>({
    queryKey: attendanceKeys.teacherOfferings(
      profileId,
      institutionId,
      sessionDate,
    ),
    queryFn: () => {
      if (!profileId || !institutionId) {
        throw new Error(
          'Perfil e instituição são obrigatórios para carregar atribuições.',
        );
      }

      return attendanceService.listTeacherOfferings(
        profileId,
        institutionId,
        sessionDate,
      );
    },
    enabled: Boolean(profileId && institutionId && sessionDate),
    staleTime: 1000 * 60 * 5,
  });
}

export function useAttendanceRollCall(
  institutionId: string | undefined,
  subjectOfferingId: string | undefined,
  sessionDate: string | undefined,
  scheduleSlot?: AttendanceScheduleSlotSelection,
  enabled = true,
) {
  return useQuery<AttendanceRollCall>({
    queryKey: attendanceKeys.rollCall(
      institutionId,
      subjectOfferingId,
      sessionDate,
      scheduleSlot,
    ),
    queryFn: () => {
      if (
        !institutionId ||
        !subjectOfferingId ||
        !sessionDate
      ) {
        throw new Error(
          'Instituição, atribuição e data são obrigatórias para carregar a chamada.',
        );
      }

      return attendanceService.loadRollCall(
        institutionId,
        subjectOfferingId,
        sessionDate,
        scheduleSlot,
      );
    },
    enabled: Boolean(
        institutionId &&
        subjectOfferingId &&
        sessionDate &&
        enabled,
    ),
    staleTime: 1000 * 30,
  });
}

export function useSaveAttendanceRollCall() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      input: SaveAttendanceRollCallInput,
    ) => attendanceService.saveRollCall(input),
    onSuccess: (rollCall, input) => {
      queryClient.setQueryData(
        attendanceKeys.rollCall(
          input.institutionId,
          input.subjectOfferingId,
          input.sessionDate,
          input.scheduleSlot,
        ),
        rollCall,
      );

      void queryClient.invalidateQueries({
        queryKey: attendanceKeys.all,
      });
      void queryClient.invalidateQueries({
        queryKey: workloadKeys.all,
      });
    },
  });
}

export function useStudentAttendanceSummary(
  institutionId: string | undefined,
  studentId: string | undefined,
) {
  return useQuery<StudentAttendanceSummary>({
    queryKey: attendanceKeys.studentSummary(
      institutionId,
      studentId,
    ),
    queryFn: () => {
      if (!institutionId || !studentId) {
        throw new Error(
          'Instituição e aluno são obrigatórios para carregar frequência.',
        );
      }

      return attendanceService
        .getStudentAttendanceSummary(
          institutionId,
          studentId,
        );
    },
    enabled: Boolean(institutionId && studentId),
    staleTime: 1000 * 60 * 5,
    refetchOnMount: false,
    retry: false,
  });
}

export function useInstitutionAttendanceSummary(
  institutionId: string | undefined,
  filters: AttendanceInstitutionFilters,
) {
  return useQuery<InstitutionAttendanceSummary>({
    queryKey: attendanceKeys.institutionSummary(
      institutionId,
      filters,
    ),
    queryFn: () => {
      if (!institutionId) {
        throw new Error(
          'Instituição é obrigatória para carregar frequência institucional.',
        );
      }

      return attendanceService
        .getInstitutionAttendanceSummary(
          institutionId,
          filters,
        );
    },
    enabled: Boolean(institutionId),
    staleTime: 1000 * 60 * 3,
    placeholderData: keepPreviousData,
    retry: 1,
    retryDelay: (attempt) => Math.min(1000 * (attempt + 1), 2000),
  });
}

export function useInstitutionAttendanceTrend(
  institutionId: string | undefined,
  filters: AttendanceInstitutionFilters,
) {
  return useQuery<InstitutionAttendanceTrendSession[]>({
    queryKey: attendanceKeys.institutionTrend(institutionId, filters),
    queryFn: () => {
      if (!institutionId) {
        throw new Error(
          'Instituição é obrigatória para carregar a tendência de frequência.',
        );
      }

      return attendanceService.getInstitutionAttendanceTrend(institutionId, filters);
    },
    enabled: Boolean(institutionId),
    staleTime: 1000 * 60 * 3,
    retry: false,
  });
}

export function useInstitutionPendingAttendanceSummary(
  institutionId: string | undefined,
  filters: AttendanceInstitutionFilters,
  options?: { enabled?: boolean },
) {
  return useQuery<InstitutionPendingAttendanceSummary>({
    queryKey: attendanceKeys.institutionPendingSummary(institutionId, filters),
    queryFn: () => {
      if (!institutionId) {
        throw new Error('Instituição é obrigatória para carregar chamadas pendentes.');
      }
      return attendanceService.getInstitutionPendingAttendanceSummary(institutionId, filters);
    },
    enabled: Boolean(institutionId && (options?.enabled ?? true)),
    staleTime: 1000 * 60 * 3,
    placeholderData: keepPreviousData,
    retry: 1,
    retryDelay: (attempt) => Math.min(1000 * (attempt + 1), 2000),
  });
}

export function useInstitutionClassDiary(
  institutionId: string | undefined,
  filters: InstitutionClassDiaryFilters,
) {
  return useQuery<InstitutionClassDiarySummary>({
    queryKey: attendanceKeys.institutionDiary(
      institutionId,
      filters,
    ),
    queryFn: () => {
      if (!institutionId) {
        throw new Error(
          'Instituição é obrigatória para carregar o Diário de Classe.',
        );
      }

      return attendanceService.listInstitutionClassDiary(
        institutionId,
        filters,
      );
    },
    enabled: Boolean(institutionId),
    staleTime: 1000 * 30,
  });
}
