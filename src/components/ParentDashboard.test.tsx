// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render as testingRender, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuth } from '../contexts/AuthContext';
import { useCurrentInstitution } from '../hooks/useCurrentInstitution';
import { useGuardianAcademicContexts, useGuardianDashboard } from '../hooks/useGuardianDashboard';
import { useAudienceAnnouncements } from '../hooks/useAnnouncements';
import { useGuardianRegistrationCompletion } from '../hooks/useRegistrationCompletion';

import ParentDashboard from './ParentDashboard';

function render(ui: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return testingRender(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../hooks/useCurrentInstitution', () => ({
  useCurrentInstitution: vi.fn(),
}));

vi.mock('../hooks/useGuardianDashboard', () => ({
  useGuardianAcademicPrefetch: vi.fn(),
  useGuardianDashboard: vi.fn(),
  useGuardianAcademicContexts: vi.fn(),
}));

vi.mock('../hooks/useAnnouncements', () => ({
  useAudienceAnnouncements: vi.fn(),
}));

vi.mock('../hooks/useRegistrationCompletion', () => ({
  useGuardianRegistrationCompletion: vi.fn(),
}));

vi.mock('../services/reenrollmentService', () => ({
  reenrollmentService: {
    getMyStatus: vi.fn().mockResolvedValue({ state: 'NO_CAMPAIGN', campaigns: [] }),
    listRequests: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('./attendance/StudentAttendanceSummaryPanel', () => ({
  default: ({ studentId, title }: { studentId: string; title?: string }) => (
    <div data-testid="attendance-panel">{title} {studentId}</div>
  ),
}));

vi.mock('./grades/StudentGradesPanel', () => ({
  default: ({ studentId, title }: { studentId: string; title?: string }) => (
    <div data-testid="grades-panel">{title} {studentId}</div>
  ),
}));

vi.mock('./academic/GuardianReportCard', () => ({
  default: ({ selectedStudentId }: { selectedStudentId: string }) => (
    <div data-testid="report-card-panel">Boletim {selectedStudentId}</div>
  ),
}));

vi.mock('./DashboardAnnouncements', () => ({
  default: () => null,
}));

vi.mock('./UpcomingAcademicEvents', () => ({
  default: () => null,
}));

vi.mock('./finance/GuardianFinancePanel', () => ({
  default: () => <div data-testid="guardian-finance-panel" />,
}));

const institutionId = 'institution-1';

function studentDashboard(id: string, name: string) {
  return {
    student: {
      id,
      profile_id: `profile-${id}`,
      institution_id: institutionId,
      registration_number: id === 'student-1' ? '2026-EM-1A-001' : '2026-EM-1A-002',
      birth_date: '2010-01-01',
      active: true,
      profile: {
        full_name: name,
        email: `${id}@example.com`,
        avatar_url: null,
      },
    },
    activeEnrollment: {
      id: `enrollment-${id}`,
      class_id: 'class-1',
      academic_year_id: 'year-1',
      status: 'ACTIVE',
      enrolled_at: '2026-01-10',
      class_name: '1A',
      grade_level: '1º ano',
      shift: 'Manhã',
      academic_year_name: '2026',
    },
    offerings: [],
  };
}

const students = [
  {
    guardianship_id: 'guardianship-1',
    relationship: 'Mãe',
    is_primary: true,
    student: studentDashboard('student-1', 'Ana Silva'),
  },
  {
    guardianship_id: 'guardianship-2',
    relationship: 'Mãe',
    is_primary: false,
    student: studentDashboard('student-2', 'Bruno Lima'),
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useAuth).mockReturnValue({
    profile: {
      id: 'guardian-1',
      full_name: 'Responsável Teste',
      email: 'guardian@example.com',
      role: 'GUARDIAN',
      platform_role: 'USER',
    },
  } as never);
  vi.mocked(useCurrentInstitution).mockReturnValue({
    data: institutionId,
    isLoading: false,
    isError: false,
    error: null,
  } as never);
  vi.mocked(useGuardianDashboard).mockReturnValue({
    data: { students },
    isLoading: false,
    isError: false,
    error: null,
  } as never);
  vi.mocked(useGuardianAcademicContexts).mockReturnValue({
    data: { students },
    isLoading: false,
    isError: false,
    error: null,
  } as never);
  vi.mocked(useAudienceAnnouncements).mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
    error: null,
  } as never);
  vi.mocked(useGuardianRegistrationCompletion).mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
  } as never);
});

afterEach(() => {
  cleanup();
});

describe('ParentDashboard', () => {
  it.each(['/dashboard', '/guardian/grades?student=student-2', '/guardian/report-card?student=student-2'])(
    'não antecipa consultas de outros dependentes ou telas em %s',
    (path) => {
      const prefetch = vi.spyOn(QueryClient.prototype, 'prefetchQuery');
      try {
        render(
          <MemoryRouter initialEntries={[path]}>
            <ParentDashboard />
          </MemoryRouter>,
        );
        expect(prefetch).not.toHaveBeenCalled();
      } finally {
        prefetch.mockRestore();
      }
    },
  );

  it.each(['/guardian/attendance', '/guardian/grades', '/guardian/report-card'])(
    'usa somente o contexto acadêmico ao atualizar %s',
    (path) => {
      render(
        <MemoryRouter initialEntries={[path]}>
          <ParentDashboard />
        </MemoryRouter>,
      );
      expect(useGuardianDashboard).toHaveBeenCalledWith('guardian-1', institutionId, false);
      expect(useGuardianAcademicContexts).toHaveBeenCalledWith('guardian-1', institutionId, true);
    },
  );

  it('mostra carregamento acessível enquanto os vínculos chegam', () => {
    vi.mocked(useGuardianAcademicContexts).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
    } as never);

    render(
      <MemoryRouter initialEntries={['/guardian/attendance']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('status', { name: 'Carregando vínculos familiares' }),
    ).toBeTruthy();
  });

  it('exibe o avatar do responsável no slot 3:4 compartilhado', () => {
    vi.mocked(useAuth).mockReturnValue({
      profile: {
        id: 'guardian-1',
        full_name: 'Responsável Teste',
        email: 'guardian@example.com',
        avatar_url: 'https://storage.example/guardian.webp',
        role: 'GUARDIAN',
        platform_role: 'USER',
      },
    } as never);

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    const image = screen.getByRole('img', { name: 'Foto de Responsável Teste' });
    expect(image.className).toContain('object-cover');
    expect(image.parentElement?.className).toContain('aspect-[3/4]');
    expect(image.parentElement?.className).toContain('w-24');
  });

  it('mantém o fallback do responsável quando não há avatar', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('img')).toBeNull();
  });

  it('troca o dependente e atualiza o painel acadêmico dedicado', () => {
    render(
      <MemoryRouter initialEntries={['/guardian/grades?student=student-2']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    const selector = screen.getByLabelText('Dependente');
    expect((selector as HTMLSelectElement).value).toBe('student-2');
    expect(screen.getByTestId('grades-panel').textContent).toContain('Avaliações publicadas student-2');
    expect(screen.getByText('Bruno Lima')).toBeTruthy();
    expect(screen.getByText('RA 2026-EM-1A-002')).toBeTruthy();
    expect(screen.getByText('1A')).toBeTruthy();
    expect(screen.getByText('2026')).toBeTruthy();
    expect(screen.queryByText('Área da família')).toBeNull();

    fireEvent.change(selector, { target: { value: 'student-1' } });

    expect(screen.getByTestId('grades-panel').textContent).toContain('student-1');
  });

  it('mantém apenas alunos vinculados como opções de consulta', () => {
    render(
      <MemoryRouter initialEntries={['/guardian/report-card']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    const selector = screen.getByLabelText('Dependente');
    expect(selector.querySelectorAll('option')).toHaveLength(2);
    expect(screen.queryByText('Aluno não vinculado')).toBeNull();
    expect(screen.getByTestId('report-card-panel').textContent).toContain('student-1');
  });

  it('mantém o dependente selecionado como contexto na frequência', () => {
    render(
      <MemoryRouter initialEntries={['/guardian/attendance']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    expect(screen.getByText('Ana Silva')).toBeTruthy();
    expect(screen.getByText('RA 2026-EM-1A-001')).toBeTruthy();
    expect(screen.getByText('1A')).toBeTruthy();
    expect(screen.getByTestId('attendance-panel').textContent).toContain(
      'Resumo de frequência student-1',
    );
  });

  it('mantém a lista de disciplinas com rolagem interna', () => {
    vi.mocked(useGuardianDashboard).mockReturnValue({
      data: {
        students: [
          {
            ...students[0],
            student: {
              ...students[0].student,
              offerings: [
                {
                  id: 'offering-1',
                  subject_name: 'Matemática',
                  teacher_name: 'Professor Teste',
                  term_name: '1º Bimestre',
                },
              ],
            },
          },
        ],
      },
      isLoading: false,
      isError: false,
      error: null,
    } as never);

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    const offeringsList = screen.getByLabelText(
      'Lista de disciplinas e docentes',
    );

    expect(offeringsList.className).toContain('max-h-[32rem]');
    expect(offeringsList.className).toContain('overflow-y-auto');
    expect(offeringsList.className).toContain('sm:grid-cols-2');
    expect(offeringsList.textContent).toContain('Matemática');
  });

  it('identifica o dependente pelo nome e não usa o RA como título', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: /Ana Silva/ })).toBeTruthy();
    expect(screen.getAllByText('Ano letivo')).toHaveLength(2);
    expect(screen.getAllByText('Turma')).toHaveLength(2);
    expect(screen.queryByText('Registro 2026-EM-1A-001')).toBeNull();
    expect(screen.getByRole('button', { name: /Ana Silva/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('mostra nomes dos profiles no seletor e mantém fallback só para quem não tem nome', () => {
    const namedStudents = [
      {
        ...students[0],
        student: {
          ...students[0].student,
          student: {
            ...students[0].student.student,
            profile: {
              ...students[0].student.student.profile!,
              full_name: 'Maria da Silva',
            },
          },
        },
      },
      {
        ...students[1],
        student: {
          ...students[1].student,
          student: {
            ...students[1].student.student,
            profile: {
              ...students[1].student.student.profile!,
              full_name: 'João da Silva',
            },
          },
        },
      },
      {
        ...students[1],
        guardianship_id: 'guardianship-no-name',
        student: {
          ...students[1].student,
          student: {
            ...students[1].student.student,
            id: 'student-no-name',
            profile: null,
          },
        },
      },
    ];
    vi.mocked(useGuardianAcademicContexts).mockReturnValue({
      data: { students: namedStudents },
      isLoading: false,
      isError: false,
      error: null,
    } as never);

    render(
      <MemoryRouter initialEntries={['/guardian/grades']}>
        <ParentDashboard />
      </MemoryRouter>,
    );

    const selector = screen.getByLabelText('Dependente') as HTMLSelectElement;
    const options = Array.from(selector.options).map((option) => option.textContent);

    expect(options[0]).toContain('Maria da Silva');
    expect(options[1]).toContain('João da Silva');
    expect(options[2]).toContain('Estudante sem nome informado');
    expect(screen.getByText('Maria da Silva')).toBeTruthy();
  });
});
