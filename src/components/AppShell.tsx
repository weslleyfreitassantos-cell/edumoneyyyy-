import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  Navigate,
  useLocation,
} from 'react-router-dom';

import {
  useAuth,
  useAuthProfileActions,
} from '../contexts/AuthContext';
import {
  useInstitution,
} from '../contexts/InstitutionContext';
import {
  mapDatabaseRole,
  mapPlatformRole,
} from '../lib/roles';
import { getRoleDisplayLabel } from '../lib/roleDisplay';
import { hasEffectivePermission } from '../lib/permissions';
import type { User, UserRole } from '../types';
import { useThemePreference } from '../contexts/ThemeContext';
import { useHostBranding } from '../hooks/useBranding';
import { resolveAppBranding } from '../services/appBranding';
import { applyDocumentBranding } from '../services/documentBranding';
import {
  getBrandForegroundColor,
  sanitizeBrandColor,
} from '../services/brandingValidation';
import Header from './Header';
import Sidebar, {
  getSidebarAdminModules,
  getSidebarNavigationItems,
} from './Sidebar';
import { schoolEmailService } from '../services/schoolEmailService';
import AssistantTec from './AssistantTec';

interface AppShellProps {
  children: ReactNode;
}

export interface RouteVisualContext {
  section: string;
  title: string;
}

const sidebarPreferenceKey =
  'edumanager.sidebarCollapsed';
const mobileSidebarTitleId =
  'app-sidebar-title';
const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function readSidebarPreference(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    return (
      window.localStorage.getItem(
        sidebarPreferenceKey,
      ) === 'true'
    );
  } catch {
    return false;
  }
}

function writeSidebarPreference(
  value: boolean,
): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      sidebarPreferenceKey,
      String(value),
    );
  } catch {
    // A preferência local é opcional; falhas do navegador não devem afetar o shell.
  }
}

function getFocusableElements(
  container: HTMLElement,
): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      focusableSelector,
    ),
  ).filter((element) => {
    const style = window.getComputedStyle(element);

    return (
      !element.hasAttribute('hidden') &&
      element.getAttribute('aria-hidden') !==
        'true' &&
      style.display !== 'none' &&
      style.visibility !== 'hidden'
    );
  });
}

export function getRouteVisualContext(
  pathname: string,
  role: UserRole,
): RouteVisualContext {
  const normalizedPath =
    pathname.replace(/\/+$/, '') || '/';

  if (normalizedPath.startsWith('/platform')) {
    return {
      section: '',
      title: '',
    };
  }

  if (normalizedPath.startsWith('/account')) {
    return {
      section: '',
      title: '',
    };
  }

  if (normalizedPath.startsWith('/admin')) {
    return {
      section: '',
      title: '',
    };
  }

  if (
    normalizedPath === '/inclusive-education' ||
    normalizedPath.startsWith('/inclusive-education/')
  ) {
    const sectionId = normalizedPath.split('/')[2];
    const inclusiveSectionTitles: Record<string, string> = {
      activities: 'Biblioteca de Atividades',
      'aee-paee': 'AEE / PAEE',
      exercises: 'Exercícios Interativos',
      materials: 'Materiais para Download',
      pei: 'PEI dos Alunos',
      progress: 'Evolução Pedagógica',
      videos: 'Vídeos didáticos',
    };

    return {
      section: 'Educação Inclusiva',
      title:
        inclusiveSectionTitles[sectionId ?? ''] ??
        'Painel Inclusivo',
    };
  }

  if (normalizedPath.startsWith('/cameras')) {
    return {
      section: 'Instituição',
      title: 'Câmeras ao vivo',
    };
  }

  if (normalizedPath.startsWith('/terminais')) {
    return {
      section: '',
      title: '',
    };
  }

  if (normalizedPath.startsWith('/email')) {
    return {
      section: 'Comunicação',
      title: 'E-mail',
    };
  }

  if (
    role === 'teacher' &&
    normalizedPath.startsWith('/teacher/pedagogical-center')
  ) {
    return { section: 'Acadêmico', title: 'Desempenho' };
  }

  if (
    role === 'student' &&
    normalizedPath.startsWith('/student/study')
  ) {
    return { section: 'Acadêmico', title: 'Central de Estudos' };
  }

  if (role === 'student' && normalizedPath === '/student/calendar') {
    return { section: 'Acadêmico', title: 'Calendário escolar' };
  }

  if (role === 'student') {
    if (normalizedPath === '/student/attendance') {
      return { section: 'Acadêmico', title: 'Frequência' };
    }

    if (normalizedPath === '/student/grades') {
      return { section: 'Acadêmico', title: 'Notas' };
    }

    if (normalizedPath === '/student/report-card') {
      return { section: 'Acadêmico', title: 'Boletim' };
    }
  }

  if (role === 'parent') {
    if (normalizedPath === '/guardian/attendance') {
      return { section: 'Família', title: 'Frequência dos dependentes' };
    }

    if (normalizedPath === '/guardian/grades') {
      return { section: 'Família', title: 'Notas dos dependentes' };
    }

    if (normalizedPath === '/guardian/report-card') {
      return { section: 'Família', title: 'Boletim dos dependentes' };
    }
  }

  if (normalizedPath.startsWith('/dashboard')) {
    if (role === 'super_admin') {
      return {
        section: '',
        title: '',
      };
    }

    if (role === 'admin') {
      return {
        section: '',
        title: '',
      };
    }

    if (
      role === 'director' ||
      role === 'secretary'
    ) {
      return {
        section: 'Administração',
        title: 'Painel institucional',
      };
    }

    if (role === 'teacher') {
      if (normalizedPath === '/dashboard/timetable') {
        return {
          section: 'Acadêmico',
          title: 'Grade de horário',
        };
      }

      if (normalizedPath === '/dashboard/materials') {
        return {
          section: 'Acadêmico',
          title: 'Materiais e avisos',
        };
      }

      if (
        normalizedPath === '/dashboard/attendance' ||
        normalizedPath === '/dashboard/class-diary'
      ) {
        return {
          section: 'Operação docente',
          title: 'Diário de Classe',
        };
      }

      if (normalizedPath === '/dashboard/grades') {
        return {
          section: 'Operação docente',
          title: 'Avaliações e notas',
        };
      }

      if (normalizedPath === '/dashboard/term-closing') {
        return {
          section: 'Operação docente',
          title: 'Fechamento de período',
        };
      }

      if (normalizedPath === '/dashboard/library') {
        return {
          section: 'Acadêmico',
          title: 'Indicações de livros',
        };
      }

      return {
        section: 'Acadêmico',
        title: 'Painel docente',
      };
    }

    if (role === 'student') {
      if (normalizedPath === '/dashboard/timetable') {
        return {
          section: 'Acadêmico',
          title: 'Grade de horário',
        };
      }

      if (normalizedPath === '/dashboard/materials') {
        return {
          section: 'Acadêmico',
          title: 'Materiais e avisos',
        };
      }

      if (normalizedPath === '/dashboard/library') {
        return {
          section: 'Acadêmico',
          title: 'Indicações de livros',
        };
      }

      return {
        section: 'Acadêmico',
        title: 'Painel do estudante',
      };
    }

    if (role === 'parent') {
      return {
        section: 'Família',
        title: 'Dependentes e boletins',
      };
    }
  }

  return {
    section: 'Tec Escola',
    title: 'Dashboard',
  };
}

export default function AppShell({
  children,
}: AppShellProps) {
  const { profile, signOut } = useAuth();
  const {
    updateProfileName,
    updateProfileAvatar,
    removeProfileAvatar,
    updateSelfRegistration,
    updatePassword,
    updateProfileEmail,
  } =
    useAuthProfileActions();
  const institutionContext = useInstitution();
  const location = useLocation();
  const { theme, toggleTheme } = useThemePreference();
  const hostBranding = useHostBranding();
  const activeInstitution = institutionContext.currentInstitution;
  const isSchoolUser = Boolean(
    profile && profile.platform_role !== 'SUPER_ADMIN',
  );
  const useInstitutionBranding = Boolean(
    activeInstitution && isSchoolUser,
  );
  const branding = resolveAppBranding({
    hostBranding,
    isAuthenticated: Boolean(profile),
    platformRole: profile?.platform_role ?? null,
    institution: activeInstitution,
    institutionLoading: institutionContext.isLoading,
  });

  useEffect(() => {
    if (!useInstitutionBranding || !activeInstitution) {
      return;
    }
    return applyDocumentBranding(branding);
  }, [
    activeInstitution,
    useInstitutionBranding,
    branding.documentTitle,
    branding.displayName,
    branding.faviconUrl,
    branding.primaryColor,
    branding.secondaryColor,
  ]);
  const canSendSchoolEmail = hasEffectivePermission({
    platformRole: profile?.platform_role,
    membershipRole: institutionContext.currentRole,
    profileRole: profile?.role,
    permission: 'send_school_email',
  });

  useEffect(() => {
    const institutionId = institutionContext.currentInstitutionId;
    if (!institutionId || !canSendSchoolEmail) return;

    void schoolEmailService.listRecipients(institutionId).catch(() => undefined);
  }, [canSendSchoolEmail, institutionContext.currentInstitutionId]);

  const [isSidebarHidden, setIsSidebarHidden] =
    useState(readSidebarPreference);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] =
    useState(false);
  const [isLoggingOut, setIsLoggingOut] =
    useState(false);

  const mobileMenuButtonRef =
    useRef<HTMLButtonElement | null>(null);
  const mobileCloseButtonRef =
    useRef<HTMLButtonElement | null>(null);
  const mobileSidebarRef =
    useRef<HTMLElement | null>(null);
  const authenticatedContentRef =
    useRef<HTMLDivElement | null>(null);
  const focusReturnRef =
    useRef<HTMLElement | null>(null);
  const shouldRestoreFocusRef = useRef(false);

  useEffect(() => {
    writeSidebarPreference(isSidebarHidden);
  }, [isSidebarHidden]);

  useEffect(() => {
    if (!isMobileSidebarOpen) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, [isMobileSidebarOpen]);

  useEffect(() => {
    if (!isMobileSidebarOpen) {
      return;
    }

    const contentElement =
      authenticatedContentRef.current;

    if (!contentElement) {
      return;
    }

    const previousInert =
      Boolean(contentElement.inert);
    contentElement.inert = true;

    return () => {
      contentElement.inert = previousInert;
    };
  }, [isMobileSidebarOpen]);

  useEffect(() => {
    if (!isMobileSidebarOpen) {
      return;
    }

    const sidebarElement =
      mobileSidebarRef.current;

    if (!sidebarElement) {
      return;
    }

    const focusableElements =
      getFocusableElements(sidebarElement);
    const initialFocusTarget =
      mobileCloseButtonRef.current ??
      focusableElements[0] ??
      sidebarElement;

    initialFocusTarget.focus();

    function handleDrawerKeyDown(
      event: KeyboardEvent,
    ) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMobileSidebar();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const currentSidebar =
        mobileSidebarRef.current;

      if (!currentSidebar) {
        return;
      }

      const currentFocusableElements =
        getFocusableElements(currentSidebar);

      if (
        currentFocusableElements.length === 0
      ) {
        event.preventDefault();
        currentSidebar.focus();
        return;
      }

      const firstElement =
        currentFocusableElements[0];
      const lastElement =
        currentFocusableElements[
          currentFocusableElements.length - 1
        ];
      const activeElement =
        document.activeElement;

      if (
        event.shiftKey &&
        (activeElement === firstElement ||
          !currentSidebar.contains(activeElement))
      ) {
        event.preventDefault();
        lastElement.focus();
        return;
      }

      if (
        !event.shiftKey &&
        !currentSidebar.contains(activeElement)
      ) {
        event.preventDefault();
        firstElement.focus();
        return;
      }

      if (
        !event.shiftKey &&
        activeElement === lastElement
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener(
      'keydown',
      handleDrawerKeyDown,
    );

    return () => {
      document.removeEventListener(
        'keydown',
        handleDrawerKeyDown,
      );
    };
  }, [isMobileSidebarOpen]);

  useEffect(() => {
    if (
      isMobileSidebarOpen ||
      !shouldRestoreFocusRef.current
    ) {
      return;
    }

    shouldRestoreFocusRef.current = false;

    const focusTarget =
      focusReturnRef.current ??
      mobileMenuButtonRef.current;

    if (
      focusTarget &&
      document.contains(focusTarget)
    ) {
      focusTarget.focus();
      return;
    }

    mobileMenuButtonRef.current?.focus();
  }, [isMobileSidebarOpen]);

  useEffect(() => {
    if (isMobileSidebarOpen) {
      closeMobileSidebar();
    }
  }, [location.pathname]);

  if (!profile) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  const currentRole =
    mapPlatformRole(profile.platform_role) ??
    mapDatabaseRole(
      institutionContext.currentRole ?? '',
    ) ??
    mapDatabaseRole(profile.role);

  if (!currentRole) {
    return (
      <div
        role="alert"
        className="grid min-h-screen place-items-center bg-[#f3f6fb] p-6"
      >
        <section className="w-full max-w-md rounded-2xl border border-[#d8deea] bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-[#181c20]">
            Papel de usuário inválido
          </h1>
          <p className="mt-3 text-sm text-[#667085]">
            Sua conta não possui um papel reconhecido.
          </p>
        </section>
      </div>
    );
  }

  const currentUser: User = {
    id: profile.id,
    name: profile.full_name,
    email: profile.email,
    avatar: profile.avatar_url?.trim() || null,
    role: currentRole,
    subtitle:
      getRoleDisplayLabel(currentRole),
  };

  const assistantMenuItems = [
    ...getSidebarNavigationItems({
      profile,
      currentInstitutionRole: institutionContext.currentRole,
      currentUserRole: currentRole,
      pathname: location.pathname,
    }).map((item) => ({
      id: item.id,
      label: item.label,
      path: item.path,
    })),
    ...getSidebarAdminModules({
      profile,
      currentInstitutionRole: institutionContext.currentRole,
      currentInstitutionRoles: institutionContext.currentInstitutionRoles,
      currentInstitutionPlan: institutionContext.currentInstitution?.plan,
      currentUserRole: currentRole,
      pathname: location.pathname,
    }).map((module) => ({
      id: module.id,
      label: module.label,
      path: module.href,
    })),
  ];

  const pageContext = getRouteVisualContext(
    location.pathname,
    currentRole,
  );
  const isInstitutionRoute =
    location.pathname.startsWith('/admin') ||
    location.pathname === '/inclusive-education' ||
    location.pathname.startsWith('/inclusive-education/');
  const pageTitle =
    isInstitutionRoute && institutionContext.currentInstitution
      ? institutionContext.currentInstitution.name
      : pageContext.title;
  const brandPrimary = sanitizeBrandColor(
    branding.scope === 'INSTITUTION'
      ? branding.primaryColor
      : institutionContext.currentInstitution?.primary_color,
    branding.primaryColor,
  );
  const brandSecondary = sanitizeBrandColor(
    branding.scope === 'INSTITUTION'
      ? branding.secondaryColor
      : institutionContext.currentInstitution?.secondary_color,
    branding.secondaryColor,
  );

  function openMobileSidebar(): void {
    const activeElement =
      document.activeElement;

    focusReturnRef.current =
      activeElement instanceof HTMLElement
        ? activeElement
        : mobileMenuButtonRef.current;
    setIsMobileSidebarOpen(true);
  }

  function closeMobileSidebar(): void {
    shouldRestoreFocusRef.current = true;
    setIsMobileSidebarOpen(false);
  }

  function toggleSidebar(): void {
    setIsSidebarHidden((value) => !value);
  }

  async function handleLogout(): Promise<void> {
    setIsLoggingOut(true);

    try {
      await signOut();
    } catch (error) {
      console.error(
        'Erro ao sair da aplicação:',
        error,
      );
      setIsLoggingOut(false);
    }
  }

  return (
    <div
      id="app-authenticated-container"
      className="flex min-h-screen bg-[#f3f6fb]"
      style={{
        '--brand-primary': brandPrimary,
        '--brand-primary-foreground': getBrandForegroundColor(
          brandPrimary,
        ),
        '--brand-secondary': brandSecondary,
      } as CSSProperties}
    >
      <a
        href="#app-main-content"
        className="sr-only fixed left-4 top-4 z-[70] rounded-lg bg-[#005bbf] px-4 py-2 text-sm font-bold text-white focus:not-sr-only focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-[#005bbf]"
      >
        Pular para o conteúdo
      </a>

      <Sidebar
        currentUser={currentUser}
        profile={profile}
        branding={branding}
        currentInstitutionId={
          institutionContext.currentInstitutionId
        }
        currentInstitutionRole={
          institutionContext.currentRole
        }
        currentInstitutionRoles={
          institutionContext.currentInstitutionRoles
        }
        currentInstitutionPlan={
          institutionContext.currentInstitution?.plan
        }
        isDesktopHidden={isSidebarHidden}
        isMobileOpen={isMobileSidebarOpen}
        isLoggingOut={isLoggingOut}
        onCloseMobile={closeMobileSidebar}
        onLogout={() => {
          void handleLogout();
        }}
        mobileCloseButtonRef={
          mobileCloseButtonRef
        }
        mobileSidebarRef={mobileSidebarRef}
        mobileTitleId={mobileSidebarTitleId}
      />

      <div
        ref={authenticatedContentRef}
        className="flex min-w-0 flex-1 flex-col"
      >
        <Header
          currentUser={currentUser}
          pageTitle={pageTitle}
          pageSection={pageContext.section}
          currentInstitutionName={
            institutionContext.currentInstitution?.name ?? null
          }
          isSidebarHidden={isSidebarHidden}
          isMobileSidebarOpen={
            isMobileSidebarOpen
          }
          isLoggingOut={isLoggingOut}
          mobileSidebarId="app-sidebar"
          onOpenMobileSidebar={
            openMobileSidebar
          }
          onToggleSidebar={toggleSidebar}
          onLogout={() => {
            void handleLogout();
          }}
          onUpdateProfileName={updateProfileName}
          onUpdateProfileAvatar={updateProfileAvatar}
          onRemoveProfileAvatar={removeProfileAvatar}
          onUpdateSelfRegistration={updateSelfRegistration}
          onUpdatePassword={updatePassword}
          onUpdateProfileEmail={updateProfileEmail}
          theme={theme}
          onToggleTheme={toggleTheme}
          mobileMenuButtonRef={
            mobileMenuButtonRef
          }
        />

        <main
          id="app-main-content"
          tabIndex={-1}
          className={`min-w-0 flex-1 overflow-x-hidden outline-none ${
            location.pathname.startsWith('/terminais')
              ? 'p-0'
              : 'px-4 py-5 sm:px-5 lg:px-6 lg:py-6 xl:px-8'
          }`}
        >
          <div
            className={`mx-auto w-full max-w-none ${
              location.pathname.startsWith('/terminais')
                ? 'h-full'
                : ''
            }`}
          >
            {children}
          </div>
        </main>
      </div>
      <AssistantTec
        role={currentRole}
        institutionId={institutionContext.currentInstitutionId}
        profileId={profile.id}
        primaryColor={
          institutionContext.currentInstitution?.primary_color ??
          branding.primaryColor
        }
        platformRole={profile.platform_role}
        membershipRole={institutionContext.currentRole}
        profileRole={profile.role}
        menuItems={assistantMenuItems}
      />
    </div>
  );
}
