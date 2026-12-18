// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  MemoryRouter,
} from 'react-router-dom';
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { Profile } from '../contexts/AuthContext';
import type { User } from '../types';
import { usePsychologyModuleStatus, type PsychologyModuleSnapshot } from '../hooks/usePsychologyModuleStatus';
import Sidebar, {
  getSidebarAdminModules,
  getSidebarNavigationItems,
} from './Sidebar';

vi.mock('../hooks/usePsychologyModuleStatus', () => ({
  usePsychologyModuleStatus: vi.fn(),
}));

const baseProfile: Profile = {
  id: 'user-1',
  full_name: 'Ana Silva',
  email: 'ana@example.com',
  avatar_url: null,
  role: 'ADMIN',
  platform_role: 'USER',
};

const baseUser: User = {
  id: 'user-1',
  name: 'Ana Silva',
  email: 'ana@example.com',
  avatar: null,
  role: 'admin',
  subtitle: 'Administrador',
};

const baseBranding = {
  scope: 'GLOBAL' as const,
  displayName: 'Tec Escola',
  logoUrl: null,
  faviconUrl: null,
  primaryColor: '#005bbf',
  secondaryColor: '#6ffbbe',
};

function renderSidebar({
  route = '/admin?module=overview',
  profile = baseProfile,
  currentUser = baseUser,
  currentInstitutionRole = 'ADMIN',
  currentInstitutionRoles,
  currentInstitutionId = 'institution-1',
  currentInstitutionPlan,
  isDesktopHidden = false,
  isMobileOpen = false,
  psychologyStatus = { state: 'enabled', canManage: true },
}: {
  route?: string;
  profile?: Profile;
  currentUser?: User;
  currentInstitutionRole?: string | null;
  currentInstitutionRoles?: readonly string[];
  currentInstitutionId?: string | null;
  currentInstitutionPlan?: 'BASIC' | 'PROFESSIONAL' | null;
  isDesktopHidden?: boolean;
  isMobileOpen?: boolean;
  psychologyStatus?: PsychologyModuleSnapshot;
} = {}) {
  vi.mocked(usePsychologyModuleStatus).mockReturnValue(psychologyStatus);
  const onCloseMobile = vi.fn();
  const onLogout = vi.fn();

  render(
    <MemoryRouter initialEntries={[route]}>
      <Sidebar
        currentUser={currentUser}
        profile={profile}
        branding={baseBranding}
        currentInstitutionRole={
          currentInstitutionRole
        }
        currentInstitutionRoles={currentInstitutionRoles}
        currentInstitutionId={currentInstitutionId}
        currentInstitutionPlan={
          currentInstitutionPlan
        }
        isDesktopHidden={isDesktopHidden}
        isMobileOpen={isMobileOpen}
        isLoggingOut={false}
        onCloseMobile={onCloseMobile}
        onLogout={onLogout}
      />
    </MemoryRouter>,
  );

  return {
    onCloseMobile,
    onLogout,
  };
}

function directorProfile(): Profile {
  return {
    ...baseProfile,
    role: 'DIRECTOR',
  };
}

function directorUser(): User {
  return {
    ...baseUser,
    role: 'director',
    subtitle: 'Diretor',
  };
}

afterEach(() => {
  cleanup();
});

describe('Sidebar', () => {
  it('oferece acesso à agenda para o perfil de psicólogo', () => {
    renderSidebar({
      profile: { ...baseProfile, role: 'PSYCHOLOGIST' },
      currentUser: { ...baseUser, role: 'psychologist', subtitle: 'Psicólogo' },
      currentInstitutionRole: 'PSYCHOLOGIST',
    });

    expect(screen.getByRole('link', { name: 'Agenda psicológica' }).getAttribute('href'))
      .toBe('/psychology/agenda');
  });

  it('mantém a configuração para a direção quando o módulo está desligado e oculta rotas clínicas', () => {
    renderSidebar({
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
      psychologyStatus: { state: 'disabled', canManage: true },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Apoio psicológico' }));

    expect(screen.getByRole('link', { name: 'Configuração' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Agenda' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Disponibilidade' })).toBeNull();
  });

  it('oculta Psicologia de perfis clínicos enquanto a instituição está desligada', () => {
    renderSidebar({
      profile: { ...baseProfile, role: 'STUDENT' },
      currentUser: { ...baseUser, role: 'student', subtitle: 'Estudante' },
      currentInstitutionRole: 'STUDENT',
      psychologyStatus: { state: 'disabled', canManage: false },
    });

    expect(screen.queryByRole('region', { name: 'Apoio psicológico' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Agendar consulta' })).toBeNull();
  });

  it('remove Autorizações da navegação do estudante e preserva o acesso do responsável', () => {
    renderSidebar({
      profile: { ...baseProfile, role: 'STUDENT' },
      currentUser: { ...baseUser, role: 'student', subtitle: 'Estudante' },
      currentInstitutionRole: 'STUDENT',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apoio psicológico' }));
    expect(screen.queryByRole('link', { name: 'Autorizações' })).toBeNull();
    cleanup();

    renderSidebar({
      profile: { ...baseProfile, role: 'GUARDIAN' },
      currentUser: { ...baseUser, role: 'parent', subtitle: 'Responsável' },
      currentInstitutionRole: 'GUARDIAN',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apoio psicológico' }));
    expect(screen.getByRole('link', { name: 'Autorizações' })).toBeTruthy();
  });

  it('permite somente configuração à secretaria com autorização explícita enquanto desligado', () => {
    renderSidebar({
      profile: { ...baseProfile, role: 'SECRETARY' },
      currentUser: { ...baseUser, role: 'secretary', subtitle: 'Secretaria' },
      currentInstitutionRole: 'SECRETARY',
      psychologyStatus: { state: 'disabled', canManage: true },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Apoio psicológico' }));

    expect(screen.getByRole('link', { name: 'Configuração' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Agenda' })).toBeNull();
  });

  it('mostra o painel inclusivo somente com instituição e papel institucional autorizado', () => {
    renderSidebar({
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
    });

    expect(
      screen.getByRole('region', { name: 'Educação Inclusiva' }),
    ).toBeTruthy();
    const inclusiveGroup = screen.getByRole('button', {
      name: 'Educação Inclusiva',
    });
    expect(inclusiveGroup.getAttribute('aria-expanded')).toBe('false');
    expect(
      screen.queryByRole('link', { name: 'Painel Inclusivo' }),
    ).toBeNull();

    fireEvent.click(inclusiveGroup);

    expect(inclusiveGroup.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getByRole('link', { name: 'Painel Inclusivo' }).getAttribute('href'),
    ).toBe('/inclusive-education');
    const inclusiveLinks = [
      'Painel Inclusivo',
      'PEI dos Alunos',
      'AEE / PAEE',
      'Biblioteca de Atividades',
      'Exercícios Interativos',
      'Materiais para Download',
      'Evolução Pedagógica',
      'Vídeos didáticos',
    ].map((label) => screen.getByRole('link', { name: label }));
    expect(
      new Set(
        inclusiveLinks.map((link) => link.querySelector('svg')?.outerHTML),
      ).size,
    ).toBe(inclusiveLinks.length);

    fireEvent.click(inclusiveGroup);

    expect(inclusiveGroup.getAttribute('aria-expanded')).toBe('false');
    expect(
      screen.queryByRole('link', { name: 'Painel Inclusivo' }),
    ).toBeNull();

    cleanup();
    renderSidebar({
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
      currentInstitutionId: null,
    });
    expect(
      screen.queryByRole('region', { name: 'Educação Inclusiva' }),
    ).toBeNull();

    cleanup();
    renderSidebar({
      currentUser: { ...baseUser, role: 'student' },
      currentInstitutionRole: 'STUDENT',
    });
    expect(
      screen.queryByRole('region', { name: 'Educação Inclusiva' }),
    ).toBeNull();
  });

  it('oculta Educação Inclusiva para ADMIN e SUPER_ADMIN', () => {
    renderSidebar();

    expect(
      screen.queryByRole('region', { name: 'Educação Inclusiva' }),
    ).toBeNull();

    cleanup();
    renderSidebar({
      profile: {
        ...baseProfile,
        platform_role: 'SUPER_ADMIN',
      },
      currentUser: {
        ...baseUser,
        role: 'super_admin',
        subtitle: 'Super Admin',
      },
      currentInstitutionRole: 'DIRECTOR',
    });

    expect(
      screen.queryByRole('region', { name: 'Educação Inclusiva' }),
    ).toBeNull();
  });

  it('renderiza rotas reais do ADMIN sem expor a visao geral escolar', () => {
    renderSidebar();

    expect(
      screen.getByRole('link', {
        name: /conta/i,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', {
        name: /administra..o/i,
      }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', {
        name: /vis.o geral/i,
      }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', {
        name: /plataforma/i,
      }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'TV Escola' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /in.cio/i }),
    ).toBeNull();
  });

  it('mostra os cadastros de pessoas como filhos do grupo Pessoas', () => {
    renderSidebar({
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
    });

    fireEvent.click(
      screen.getByRole('button', { name: /pessoas/i }),
    );

    expect(
      screen.getByRole('link', { name: /^estudantes$/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: /^matr.culas$/i }),
    ).toBeNull();
    expect(
      screen.getByRole('link', { name: /^respons.veis$/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /^secretaria$/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /^psicólogos$/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: /^direção$/i }),
    ).toBeNull();
  });

  it('exibe Direção e oculta Secretaria para ADMIN', () => {
    renderSidebar();

    fireEvent.click(
      screen.getByRole('button', { name: /pessoas/i }),
    );

    expect(
      screen.getByRole('link', { name: /^direção$/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: /^secretaria$/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: /^psicólogos$/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /comunica..o e recursos/i }),
    ).toBeNull();
  });

  it('mostra Psicólogos para ADMIN/SUPER_ADMIN somente quando há vínculo ativo de Diretor ou Secretaria', () => {
    renderSidebar({
      profile: { ...baseProfile, platform_role: 'SUPER_ADMIN' },
      currentUser: { ...baseUser, role: 'super_admin', subtitle: 'Super Admin' },
      currentInstitutionRole: 'ADMIN',
      currentInstitutionRoles: ['ADMIN', 'DIRECTOR'],
    });

    fireEvent.click(screen.getByRole('button', { name: /pessoas/i }));
    expect(screen.getByRole('link', { name: /^psicólogos$/i })).toBeTruthy();

    cleanup();
    renderSidebar({
      profile: { ...baseProfile, platform_role: 'SUPER_ADMIN' },
      currentUser: { ...baseUser, role: 'super_admin', subtitle: 'Super Admin' },
      currentInstitutionRole: 'ADMIN',
      currentInstitutionRoles: ['ADMIN'],
    });
    fireEvent.click(screen.getByRole('button', { name: /pessoas/i }));
    expect(screen.queryByRole('link', { name: /^psicólogos$/i })).toBeNull();
  });

  it('exibe somente Plataforma para SUPER_ADMIN em /platform', () => {
    renderSidebar({
      route: '/platform',
      profile: {
        ...baseProfile,
        platform_role: 'SUPER_ADMIN',
      },
      currentUser: {
        ...baseUser,
        role: 'super_admin',
        subtitle: 'Super Admin',
      },
      currentInstitutionRole: null,
    });

    expect(
      screen.getByRole('link', {
        name: /plataforma/i,
      }).getAttribute('aria-current'),
    ).toBe('page');
    expect(
      screen.queryByRole('link', {
        name: /administra..o/i,
      }),
    ).toBeNull();
    expect(screen.queryByText(/institui/i)).toBeNull();
    expect(
      screen.queryByText(/escola selecionada/i),
    ).toBeNull();
  });

  it('mostra modulos autorizados na Sidebar principal para DIRECTOR', () => {
    renderSidebar({
      route: '/admin?module=subjects',
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /configura..o acad.mica/i,
      }),
    );

    expect(
      screen.getByRole('button', {
        name: /pessoas/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: /configura..o acad.mica/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: /opera..o escolar/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: /comunica..o e recursos/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: /administra..o/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', {
        name: /disciplinas/i,
      }).getAttribute('aria-current'),
    ).toBe('page');

    fireEvent.click(
      screen.getByRole('button', {
        name: /administra..o/i,
      }),
    );

    expect(
      screen.getByRole('link', {
        name: /pol.tica acad.mica/i,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', {
        name: /dashboard/i,
      }),
    ).toBeNull();
  });

  it('mantem os recursos de comunicacao em um grupo sem itens duplicados', () => {
    renderSidebar({
      route: '/admin?module=overview',
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
    });

    const navigation = screen.getByRole('navigation', {
      name: 'Menu principal',
    });
    const labels = Array.from(
      navigation.querySelectorAll('a'),
    ).map((link) => link.textContent?.trim());

    const communicationGroup = screen.getByRole('button', {
      name: /comunica..o e recursos/i,
    });
    const communicationSection = communicationGroup.closest('section');

    expect(communicationGroup.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link', { name: 'TV Escola' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'E-mail' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Câmeras ao vivo' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Almoxarifado' })).toBeNull();
    expect(labels).toContain('Visão geral');
    expect(labels).not.toContain('Administração');

    fireEvent.click(communicationGroup);

    expect(screen.getByRole('link', { name: 'Câmeras ao vivo' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'TV Escola' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'E-mail' }).getAttribute('href'),
    ).toBe('/email');
    expect(screen.getByRole('link', { name: 'Avisos' })).toBeTruthy();
    const inventoryLinks = screen.getAllByRole('link', { name: 'Almoxarifado' });
    expect(inventoryLinks).toHaveLength(1);
    expect(inventoryLinks[0].getAttribute('href')).toBe('/inventory');

    const communicationItems = Array.from(
      communicationSection?.querySelectorAll('a') ?? [],
    ).map((link) => link.textContent?.trim());
    expect(communicationItems.indexOf('Almoxarifado')).toBeGreaterThan(
      communicationItems.indexOf('E-mail'),
    );
    expect(communicationItems.at(-1)).toBe('Almoxarifado');
  });

  it('inicia recolhido e mantém somente um grupo aberto por vez', () => {
    renderSidebar({
      route: '/admin?module=subjects',
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
    });

    const group = screen.getByRole('button', {
      name: /configura..o acad.mica/i,
    });
    const peopleGroup = screen.getByRole('button', {
      name: /pessoas/i,
    });

    expect(group.getAttribute('aria-expanded')).toBe('false');
    expect(peopleGroup.getAttribute('aria-expanded')).toBe('false');
    expect(
      screen.queryByRole('link', { name: 'Salas' }),
    ).toBeNull();

    fireEvent.click(group);

    expect(group.getAttribute('aria-expanded')).toBe('true');
    expect(peopleGroup.getAttribute('aria-expanded')).toBe('false');
    expect(
      screen.getByRole('link', { name: 'Salas' }),
    ).toBeTruthy();

    fireEvent.click(peopleGroup);

    expect(group.getAttribute('aria-expanded')).toBe('false');
    expect(peopleGroup.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.queryByRole('link', { name: 'Salas' }),
    ).toBeNull();

    fireEvent.click(peopleGroup);

    expect(peopleGroup.getAttribute('aria-expanded')).toBe('false');
    expect(
      screen.queryByRole('link', { name: 'Salas' }),
    ).toBeNull();
  });

  it('marca TV Escola e E-mail como ativos nas rotas próprias', () => {
    renderSidebar({
      route: '/terminais',
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /comunica..o e recursos/i,
      }),
    );

    expect(
      screen.getByRole('link', { name: 'TV Escola' }).getAttribute('aria-current'),
    ).toBe('page');

    cleanup();

    renderSidebar({
      route: '/email',
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /comunica..o e recursos/i,
      }),
    );

    const emailLinks = screen.getAllByRole('link', { name: 'E-mail' });
    expect(
      emailLinks.find((link) => link.getAttribute('href') === '/email')?.getAttribute('aria-current'),
    ).toBe('page');
    expect(
      screen.queryByRole('link', { name: /^Administração$/i }),
    ).toBeNull();
  });

  it('marca Almoxarifado como ativo no grupo de recursos e fecha o menu mobile ao navegar', () => {
    const { onCloseMobile } = renderSidebar({
      route: '/inventory',
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
      isMobileOpen: true,
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /comunica..o e recursos/i,
      }),
    );

    const inventoryLink = screen.getByRole('link', { name: 'Almoxarifado' });
    expect(inventoryLink.getAttribute('href')).toBe('/inventory');
    expect(inventoryLink.getAttribute('aria-current')).toBe('page');
    fireEvent.click(inventoryLink);
    expect(onCloseMobile).toHaveBeenCalledOnce();
  });

  it('mostra os modulos institucionais para SECRETARY', () => {
    renderSidebar({
      route: '/admin?module=students',
      profile: {
        ...baseProfile,
        role: 'SECRETARY',
      },
      currentUser: {
        ...baseUser,
        role: 'secretary',
        subtitle: 'Secretário',
      },
      currentInstitutionRole: 'SECRETARY',
    });

    fireEvent.click(
      screen.getByRole('button', { name: /pessoas/i }),
    );

    expect(
      screen.getByRole('link', {
        name: /estudantes/i,
      }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /configura..o acad.mica/i }),
    );
    expect(
      screen.getByRole('link', {
        name: /disciplinas/i,
      }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /opera..o escolar/i }),
    );
    expect(
      screen.getByRole('link', {
        name: /atribui..es/i,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', {
        name: /secretaria/i,
      }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', {
        name: /administrador/i,
      }),
    ).toBeNull();
    expect(
      screen.getByRole('button', {
        name: /opera..o escolar/i,
      }).getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('clicar em Disciplinas aponta para /admin?module=subjects', () => {
    renderSidebar({
      route: '/admin?module=overview',
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /configura..o acad.mica/i,
      }),
    );

    expect(
      screen
        .getByRole('link', {
          name: /disciplinas/i,
        })
        .getAttribute('href'),
    ).toBe('/admin?module=subjects');
  });

  it('fecha o drawer mobile apos navegar para um modulo', () => {
    const { onCloseMobile } = renderSidebar({
      route: '/admin?module=overview',
      profile: directorProfile(),
      currentUser: directorUser(),
      currentInstitutionRole: 'DIRECTOR',
      isMobileOpen: true,
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /configura..o acad.mica/i,
      }),
    );

    fireEvent.click(
      screen.getByRole('link', {
        name: /disciplinas/i,
      }),
    );

    expect(onCloseMobile).toHaveBeenCalled();
  });

  it('mostra modulos e Voltar para Plataforma para SUPER_ADMIN dentro de /admin', () => {
    renderSidebar({
      route: '/admin?module=subjects',
      profile: {
        ...baseProfile,
        platform_role: 'SUPER_ADMIN',
      },
      currentUser: {
        ...baseUser,
        role: 'super_admin',
        subtitle: 'Super Admin',
      },
      currentInstitutionRole: null,
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /configura..o acad.mica/i,
      }),
    );

    expect(
      screen
        .getByRole('link', {
          name: /voltar para plataforma/i,
        })
        .getAttribute('href'),
    ).toBe('/platform');
    expect(
      screen.queryByText(/escola selecionada/i),
    ).toBeNull();
    expect(
      screen.getByRole('link', {
        name: /disciplinas/i,
      }).getAttribute('aria-current'),
    ).toBe('page');
    expect(
      screen.queryByRole('link', {
        name: /^administra..o$/i,
      }),
    ).toBeNull();
  });

  it('omite administracao para TEACHER', () => {
    renderSidebar({
      route: '/dashboard',
      profile: {
        ...baseProfile,
        role: 'TEACHER',
      },
      currentUser: {
        ...baseUser,
        role: 'teacher',
        subtitle: 'Professor',
      },
      currentInstitutionRole: 'TEACHER',
    });

    expect(
      screen.getByRole('link', {
        name: /dashboard/i,
      }).getAttribute('aria-current'),
    ).toBe('page');
    expect(
      screen.queryByRole('link', {
        name: /administra..o/i,
      }),
    ).toBeNull();
  });

  it('mantem navegacao completa e nao exibe toggle redundante no rodape', () => {
    renderSidebar({
      route: '/dashboard',
      profile: {
        ...baseProfile,
        role: 'STUDENT',
      },
      currentUser: {
        ...baseUser,
        role: 'student',
        subtitle: 'Aluno',
      },
      currentInstitutionRole: 'STUDENT',
    });

    expect(
      screen.getByRole('link', {
        name: /dashboard/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText('Tec Escola')).toBeTruthy();
    expect(screen.queryByText('Ana Silva')).toBeNull();
    expect(screen.queryByText('Administrador')).toBeNull();
    expect(screen.queryByText('ana@example.com')).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /recolher sidebar/i,
      }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /expandir sidebar/i,
      }),
    ).toBeNull();
  });

  it('mantém Dashboard separado e abre só o grupo do estudante correspondente à rota', async () => {
    renderSidebar({
      route: '/student/attendance',
      profile: { ...baseProfile, role: 'STUDENT' },
      currentUser: { ...baseUser, role: 'student', subtitle: 'Aluno' },
      currentInstitutionRole: 'STUDENT',
    });

    const dashboard = screen.getByRole('link', { name: /dashboard/i });
    expect(dashboard.getAttribute('href')).toBe('/dashboard');
    expect(dashboard.getAttribute('aria-current')).toBeNull();

    const schoolLife = screen.getByRole('button', { name: /vida escolar/i });
    const learning = screen.getByRole('button', { name: /aprendizagem/i });
    await waitFor(() => expect(schoolLife.getAttribute('aria-expanded')).toBe('true'));
    expect(learning.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('link', { name: /frequência/i }).getAttribute('aria-current')).toBe('page');

    fireEvent.click(learning);
    expect(learning.getAttribute('aria-expanded')).toBe('true');
    expect(schoolLife.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('link', { name: /central de estudos/i }).getAttribute('href')).toBe('/student/study');
    expect(screen.getByRole('link', { name: 'Lista de Exercícios' }).getAttribute('href')).toBe('/student/activities');
    expect(screen.getByRole('link', { name: 'Tec Idiomas' }).getAttribute('href')).toBe('/student/study/idiomas');
  });

  it('destaca Tec Idiomas sem marcar também a Central de Estudos como rota atual', async () => {
    renderSidebar({
      route: '/student/study/idiomas',
      profile: { ...baseProfile, role: 'STUDENT' },
      currentUser: { ...baseUser, role: 'student', subtitle: 'Aluno' },
      currentInstitutionRole: 'STUDENT',
    });

    const learning = screen.getByRole('button', { name: /aprendizagem/i });
    await waitFor(() => expect(learning.getAttribute('aria-expanded')).toBe('true'));
    expect(screen.getByRole('link', { name: 'Tec Idiomas' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: /central de estudos/i }).getAttribute('aria-current')).toBeNull();
  });

  it('organiza a rotina docente, mantém o Almoxarifado em Comunicação e abre o grupo da rota', async () => {
    renderSidebar({
      route: '/dashboard/grades',
      profile: { ...baseProfile, role: 'TEACHER' },
      currentUser: { ...baseUser, role: 'teacher', subtitle: 'Professor' },
      currentInstitutionRole: 'TEACHER',
    });

    const routine = screen.getByRole('button', { name: /rotina docente/i });
    const learning = screen.getByRole('button', { name: /aprendizagem e recursos/i });
    const communication = screen.getByRole('button', { name: /comunicação e recursos/i });
    await waitFor(() => expect(routine.getAttribute('aria-expanded')).toBe('true'));
    expect(screen.getByRole('link', { name: /grade de horário/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /avaliações e notas/i }).getAttribute('aria-current')).toBe('page');

    fireEvent.click(learning);
    expect(learning.getAttribute('aria-expanded')).toBe('true');
    expect(routine.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('link', { name: /desempenho/i })).toBeTruthy();

    fireEvent.click(communication);
    expect(communication.getAttribute('aria-expanded')).toBe('true');
    expect(learning.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('link', { name: /almoxarifado/i }).getAttribute('href')).toBe('/inventory');
  });

  it('mantém o acompanhamento do responsável agrupado e o Dashboard sempre acessível', async () => {
    renderSidebar({
      route: '/guardian/grades',
      profile: { ...baseProfile, role: 'GUARDIAN' },
      currentUser: { ...baseUser, role: 'parent', subtitle: 'Responsável' },
      currentInstitutionRole: 'GUARDIAN',
    });

    expect(screen.getByRole('link', { name: /dashboard/i }).getAttribute('href')).toBe('/dashboard');
    const group = screen.getByRole('button', { name: /acompanhamento escolar/i });
    await waitFor(() => expect(group.getAttribute('aria-expanded')).toBe('true'));
    expect(screen.getByRole('link', { name: /notas dos dependentes/i }).getAttribute('aria-current')).toBe('page');
  });

  it('chama logout real pelo rodape', () => {
    const { onLogout } = renderSidebar();

    fireEvent.click(
      screen.getByRole('button', {
        name: /^sair$/i,
      }),
    );

    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe('sidebar navigation helpers', () => {
  it('mostra a grade de horario no menu do aluno e do professor', () => {
    const studentItems = getSidebarNavigationItems({
      profile: {
        ...baseProfile,
        role: 'STUDENT',
      },
      currentInstitutionRole: 'STUDENT',
      currentUserRole: 'student',
      pathname: '/dashboard/timetable',
    });

    const timetableItem = studentItems.find(
      (item) => item.id === 'student-timetable',
    );

    expect(timetableItem?.label).toBe('Grade de horário');
    expect(timetableItem?.path).toBe('/dashboard/timetable');

    const subjectsItem = studentItems.find(
      (item) => item.id === 'student-subjects',
    );

    expect(subjectsItem?.label).toBe('Disciplinas e docentes');
    expect(subjectsItem?.path).toBe('/dashboard/subjects');

    expect(studentItems.map((item) => item.id)).toEqual(
      expect.arrayContaining([
        'student-study',
        'student-activities',
        'student-calendar',
        'library',
        'student-attendance',
        'student-grades',
      ]),
    );
    expect(studentItems.map((item) => item.id)).not.toContain('student-report-card');

    const teacherItems = getSidebarNavigationItems({
      profile: {
        ...baseProfile,
        role: 'TEACHER',
      },
      currentInstitutionRole: 'TEACHER',
      currentUserRole: 'teacher',
      pathname: '/dashboard/timetable',
    });

    expect(
      teacherItems.map((item) => item.id),
    ).toContain('student-timetable');
    expect(
      teacherItems.map((item) => item.id),
    ).toContain('library');
    expect(
      teacherItems.map((item) => item.id),
    ).toContain('teacher-pedagogical-center');
    expect(
      teacherItems.map((item) => item.id),
    ).toEqual(
      expect.arrayContaining([
        'teacher-attendance',
        'teacher-grades',
        'teacher-term-closing',
      ]),
    );
    expect(
      teacherItems.map((item) => item.id),
    ).not.toContain('student-subjects');

    const directorItems = getSidebarNavigationItems({
      profile: directorProfile(),
      currentInstitutionRole: 'DIRECTOR',
      currentUserRole: 'director',
      pathname: '/dashboard',
    });

    expect(
      directorItems.map((item) => item.id),
    ).not.toContain('student-timetable');
  });

  it('mostra resultados acadêmicos dedicados somente no menu do responsável', () => {
    const parentItems = getSidebarNavigationItems({
      profile: {
        ...baseProfile,
        role: 'GUARDIAN',
      },
      currentInstitutionRole: 'GUARDIAN',
      currentUserRole: 'parent',
      pathname: '/guardian/grades',
    });

    expect(parentItems.map((item) => item.id)).toEqual(
      expect.arrayContaining([
        'guardian-attendance',
        'guardian-grades',
      ]),
    );
    expect(parentItems.map((item) => item.id)).not.toContain('guardian-report-card');
    expect(parentItems.map((item) => item.id)).not.toContain('student-grades');

    const studentItems = getSidebarNavigationItems({
      profile: {
        ...baseProfile,
        role: 'STUDENT',
      },
      currentInstitutionRole: 'STUDENT',
      currentUserRole: 'student',
      pathname: '/student/grades',
    });

    expect(studentItems.map((item) => item.id)).not.toContain('guardian-grades');
  });

  it('mostra Personalizar login somente para DIRECTOR', () => {
    const roles = [
      {
        profileRole: 'ADMIN',
        userRole: 'admin',
        currentInstitutionRole: 'ADMIN',
      },
      {
        profileRole: 'TEACHER',
        userRole: 'teacher',
        currentInstitutionRole: 'TEACHER',
      },
      {
        profileRole: 'STUDENT',
        userRole: 'student',
        currentInstitutionRole: 'STUDENT',
      },
      {
        profileRole: 'GUARDIAN',
        userRole: 'parent',
        currentInstitutionRole: 'GUARDIAN',
      },
    ] as const;

    const directorItems = getSidebarNavigationItems({
      profile: directorProfile(),
      currentInstitutionRole: 'DIRECTOR',
      currentUserRole: 'director',
      pathname: '/dashboard',
    });

    expect(
      directorItems.map((item) => item.id),
    ).toContain('personalize-login');

    for (const role of roles) {
      const items = getSidebarNavigationItems({
        profile: {
          ...baseProfile,
          role: role.profileRole,
        },
        currentInstitutionRole: role.currentInstitutionRole,
        currentUserRole: role.userRole,
        pathname: '/dashboard',
      });

      expect(
        items.map((item) => item.id),
      ).not.toContain('personalize-login');
    }
  });

  it('usa a matriz existente de permissoes para liberar modulos administrativos', () => {
    const items = getSidebarNavigationItems({
      profile: {
        ...baseProfile,
        role: 'SECRETARY',
      },
      currentInstitutionRole: 'SECRETARY',
      currentUserRole: 'secretary',
      pathname: '/admin',
    });
    const modules = getSidebarAdminModules({
      profile: {
        ...baseProfile,
        role: 'SECRETARY',
      },
      currentInstitutionRole: 'SECRETARY',
      currentUserRole: 'secretary',
      pathname: '/admin',
    });

    expect(items.map((item) => item.id)).toEqual([
      'terminals',
      'email',
    ]);
    expect(
      modules.map((module) => module.id),
    ).not.toContain('enrollments');
    expect(
      modules.map((module) => module.id),
    ).toContain('announcements');
    expect(
      modules.map((module) => module.id),
    ).not.toContain('email');
    expect(
      modules.map((module) => module.id),
    ).toContain('subjects');
    expect(
      modules.map((module) => module.id),
    ).toContain('teachers');
  });

  it('mostra cameras ao vivo para DIRECTOR e SECRETARY', () => {
    const directorItems = getSidebarNavigationItems({
      profile: directorProfile(),
      currentInstitutionRole: 'DIRECTOR',
      currentUserRole: 'director',
      pathname: '/cameras',
    });
    expect(directorItems.map((item) => item.id)).toContain('cameras');

    for (const role of ['ADMIN', 'TEACHER', 'STUDENT', 'GUARDIAN'] as const) {
      const items = getSidebarNavigationItems({
        profile: { ...baseProfile, role },
        currentInstitutionRole: role,
        currentUserRole: role === 'GUARDIAN' ? 'parent' : role.toLowerCase() as User['role'],
        pathname: '/dashboard',
      });
      expect(items.map((item) => item.id)).not.toContain('cameras');
    }
  });

  it('oculta recursos exclusivos do plano profissional no plano basico', () => {
    const basicItems = getSidebarNavigationItems({
      profile: directorProfile(),
      currentInstitutionRole: 'DIRECTOR',
      currentInstitutionPlan: 'BASIC',
      currentUserRole: 'director',
      pathname: '/admin',
    });
    const basicModules = getSidebarAdminModules({
      profile: directorProfile(),
      currentInstitutionRole: 'DIRECTOR',
      currentInstitutionPlan: 'BASIC',
      currentUserRole: 'director',
      pathname: '/admin',
    });

    expect(basicItems.map((item) => item.id)).not.toContain('cameras');
    expect(basicModules.map((module) => module.id)).not.toContain('finance');
    expect(basicModules.map((module) => module.id)).not.toContain('access');

    const professionalItems = getSidebarNavigationItems({
      profile: directorProfile(),
      currentInstitutionRole: 'DIRECTOR',
      currentInstitutionPlan: 'PROFESSIONAL',
      currentUserRole: 'director',
      pathname: '/admin',
    });

    expect(professionalItems.map((item) => item.id)).toContain('cameras');
  });

  it('mantem TV Escola e E-mail fora do acesso de TEACHER, STUDENT e GUARDIAN', () => {
    for (const [profileRole, currentUserRole] of [
      ['TEACHER', 'teacher'],
      ['STUDENT', 'student'],
      ['GUARDIAN', 'parent'],
    ] as const) {
      const items = getSidebarNavigationItems({
        profile: { ...baseProfile, role: profileRole },
        currentInstitutionRole: profileRole,
        currentUserRole,
        pathname: '/dashboard',
      });

      expect(items.map((item) => item.id)).not.toContain('terminals');
      expect(items.map((item) => item.id)).not.toContain('email');
    }
  });

  it('libera Almoxarifado somente para perfis operacionais com vínculo institucional', () => {
    for (const role of ['DIRECTOR', 'SECRETARY', 'TEACHER'] as const) {
      const items = getSidebarNavigationItems({
        profile: { ...baseProfile, role },
        currentInstitutionRole: role,
        currentInstitutionId: 'institution-1',
        currentUserRole: role.toLowerCase() as User['role'],
        pathname: '/dashboard',
      });
      expect(items.map((item) => item.id)).toContain('inventory');
    }

    for (const role of ['ADMIN', 'STUDENT', 'GUARDIAN'] as const) {
      const items = getSidebarNavigationItems({
        profile: { ...baseProfile, role },
        currentInstitutionRole: role,
        currentInstitutionId: 'institution-1',
        currentUserRole: role === 'GUARDIAN' ? 'parent' : role.toLowerCase() as User['role'],
        pathname: '/dashboard',
      });
      expect(items.map((item) => item.id)).not.toContain('inventory');
    }

    const withoutMembership = getSidebarNavigationItems({
      profile: directorProfile(),
      currentInstitutionRole: 'DIRECTOR',
      currentInstitutionId: null,
      currentUserRole: 'director',
      pathname: '/dashboard',
    });
    expect(withoutMembership.map((item) => item.id)).not.toContain('inventory');
  });
});
