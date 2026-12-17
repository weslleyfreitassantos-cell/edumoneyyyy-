import { supabase } from '../lib/supabaseClient';
import { withAcademicReadTimeout } from '../lib/academicReadTimeout';

import {
  studentDashboardService,
  type StudentDashboardData,
  type StudentAcademicContext,
} from './studentDashboardService';

interface StudentInstitutionRelation {
  id: string;
  institution_id: string;
}

interface GuardianshipQueryRow {
  id: string;
  guardian_profile_id: string;
  student_id: string;
  relationship: string;
  is_primary: boolean | null;
  active: boolean | null;
  students:
    | StudentInstitutionRelation
    | StudentInstitutionRelation[]
    | null;
}

export interface GuardianStudentDashboard {
  guardianship_id: string;
  relationship: string;
  is_primary: boolean;
  student: StudentDashboardData;
}

export interface GuardianDashboardData {
  students: GuardianStudentDashboard[];
}

export interface GuardianStudentAcademicContext {
  guardianship_id: string;
  relationship: string;
  is_primary: boolean;
  student: StudentAcademicContext;
}

export interface GuardianAcademicDashboardData {
  students: GuardianStudentAcademicContext[];
}

function normalizeRelation<T>(
  relation: T | T[] | null,
): T | null {
  if (Array.isArray(relation)) {
    return relation[0] ?? null;
  }

  return relation;
}

async function getGuardianLinks(
  guardianProfileId: string,
  institutionId: string,
  signal?: AbortSignal,
): Promise<GuardianshipQueryRow[]> {
  let query = supabase
    .from('guardianships')
    .select(`
      id,
      guardian_profile_id,
      student_id,
      relationship,
      is_primary,
      active,
      students:student_id (id, institution_id)
    `)
    .eq('guardian_profile_id', guardianProfileId)
    .eq('active', true)
    .order('created_at', { ascending: true });
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;

  return ((data ?? []) as unknown as GuardianshipQueryRow[]).filter(
    (row) => normalizeRelation(row.students)?.institution_id === institutionId,
  );
}

export const guardianDashboardService = {
  async getAcademicContexts(
    guardianProfileId: string,
    institutionId: string,
  ): Promise<GuardianAcademicDashboardData> {
    return withAcademicReadTimeout(async (signal) => {
      const links = await getGuardianLinks(guardianProfileId, institutionId, signal);
      const students = await Promise.all(links.map(async (row) => ({
        guardianship_id: row.id,
        relationship: row.relationship,
        is_primary: row.is_primary ?? false,
        student: await studentDashboardService.getAcademicContextByStudentId(
          row.student_id, institutionId, signal,
        ),
      })));
      return { students };
    });
  },

  async getDashboard(
    guardianProfileId: string,
    institutionId: string,
  ): Promise<GuardianDashboardData> {
    const institutionRows = await getGuardianLinks(guardianProfileId, institutionId);
    const students = await Promise.all(
      institutionRows.map(async (row) => ({
        guardianship_id: row.id,
        relationship: row.relationship,
        is_primary:
          row.is_primary ?? false,
        student:
          await studentDashboardService
            .getDashboardByStudentId(
              row.student_id,
              institutionId,
            ),
      })),
    );

    return {
      students,
    };
  },
};
