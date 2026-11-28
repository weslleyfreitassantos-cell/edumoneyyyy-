import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Loader2,
  Search,
  Trash2,
  UserRoundCheck,
  UserRoundX,
  Users,
  X,
} from 'lucide-react';

import { useAuth } from '../../../contexts/AuthContext';

import { useCurrentInstitution } from '../../../hooks/useCurrentInstitution';

import { useSchoolUsers } from '../../../hooks/useSchoolUsers';
import { useManageSchoolUser } from '../../../hooks/useSchoolUserManagement';
import { ActionGroup } from '../../../components/ActionGroup';
import StatusBadge from '../../../components/StatusBadge';

import {
  CURRENT_DATABASE_ROLES,
  canManageSchoolUserRole,
  getManageableSchoolUserRoles,
  hasEffectivePermission,
  type CurrentDatabaseRole,
} from '../../../lib/permissions';
import { getRoleDisplayLabel } from '../../../lib/roleDisplay';
import { getUserFacingErrorMessage } from '../../../lib/userFacingError';

import type { SchoolUserRow } from '../../../services/schoolUserService';
import UnifiedUserInvitePreview from './school-users/UnifiedUserInvitePreview';
import type { UnifiedUserInviteTarget } from './school-users/unifiedUserInviteModel';

type RoleFilter =
  | 'ALL'
  | CurrentDatabaseRole;

type EditableSchoolRole = CurrentDatabaseRole;

export interface SchoolUsersTabProps {
  fixedRole?: CurrentDatabaseRole;
  inviteTargets?: readonly UnifiedUserInviteTarget[];
  inviteHeading?: string;
  onInviteComplete?: () => void;
}

export const schoolUserRoleLabels: Record<
  CurrentDatabaseRole,
  string
> = {
  ADMIN: getRoleDisplayLabel('ADMIN'),
  DIRECTOR: getRoleDisplayLabel('DIRECTOR'),
  SECRETARY: getRoleDisplayLabel('SECRETARY'),
  TEACHER: getRoleDisplayLabel('TEACHER'),
  STUDENT: getRoleDisplayLabel('STUDENT'),
  GUARDIAN: getRoleDisplayLabel('GUARDIAN'),
  PSYCHOLOGIST: getRoleDisplayLabel('PSYCHOLOGIST'),
};

const fixedRoleSummaryLabels: Record<
  CurrentDatabaseRole,
  { total: string; active: string; inactive: string }
> = {
  ADMIN: { total: 'Contas administrativas', active: 'Acessos ativos', inactive: 'Acessos inativos' },
  DIRECTOR: { total: 'Integrantes da direção', active: 'Vínculos ativos', inactive: 'Vínculos inativos' },
  SECRETARY: { total: 'Integrantes da secretaria', active: 'Vínculos ativos', inactive: 'Vínculos inativos' },
  TEACHER: { total: 'Total de docentes', active: 'Vínculos ativos', inactive: 'Vínculos inativos' },
  STUDENT: { total: 'Total de estudantes', active: 'Vínculos ativos', inactive: 'Vínculos inativos' },
  GUARDIAN: { total: 'Total de responsáveis', active: 'Vínculos ativos', inactive: 'Vínculos inativos' },
  PSYCHOLOGIST: { total: 'Total de psicólogas(os)', active: 'Vínculos ativos', inactive: 'Vínculos inativos' },
};

const filterOptions: {
  value: RoleFilter;
  label: string;
}[] = [
  { value: 'ALL', label: 'Todos' },
  {
    value: 'ADMIN',
    label: 'Administração',
  },
  { value: 'DIRECTOR', label: 'Direção' },
  { value: 'SECRETARY', label: 'Secretaria' },
  {
    value: 'TEACHER',
    label: 'Docentes',
  },
  { value: 'STUDENT', label: 'Estudantes' },
  {
    value: 'GUARDIAN',
    label: 'Responsáveis',
  },
  { value: 'PSYCHOLOGIST', label: 'Psicólogas(os)' },
];

const editableRoleOptions: {
  value: EditableSchoolRole;
  label: string;
}[] = [
  { value: 'ADMIN', label: 'Administração' },
  { value: 'DIRECTOR', label: 'Direção' },
  { value: 'SECRETARY', label: 'Secretaria' },
  { value: 'TEACHER', label: 'Docente' },
  { value: 'STUDENT', label: 'Estudante' },
  { value: 'GUARDIAN', label: 'Responsável' },
  { value: 'PSYCHOLOGIST', label: 'Psicóloga(o)' },
];

function getEditableRoleOptions(
  requesterRole: string | null | undefined,
  targetRole: CurrentDatabaseRole,
): typeof editableRoleOptions {
  if (targetRole === 'PSYCHOLOGIST' && requesterRole !== 'SUPER_ADMIN') {
    return editableRoleOptions.filter((option) => option.value === targetRole);
  }

  const manageableRoles = getManageableSchoolUserRoles(requesterRole);
  const allowedRoles = manageableRoles.includes(targetRole)
    ? manageableRoles
    : [targetRole];

  return editableRoleOptions.filter((option) =>
    allowedRoles.includes(option.value),
  );
}

const SCHOOL_USERS_PAGE_SIZE = 6;

export interface SchoolUserSummary {
  total: number;
  active: number;
  inactive: number;
  byRole: Record<CurrentDatabaseRole, number>;
}

export interface SchoolUserAccessStatus {
  active: boolean | null;
  reason: string;
}

function getErrorMessage(
  error: unknown,
): string {
  return getUserFacingErrorMessage(error, 'Não foi possível carregar os usuários da escola.');
}

function normalizeSearchValue(
  value: string,
): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function normalizeCpfValue(
  value: string,
): string {
  return value.replace(/\D/g, '');
}

function formatDate(
  value: string | undefined,
): string {
  if (!value) {
    return 'Não informado';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(
    'pt-BR',
    {
      dateStyle: 'short',
    },
  ).format(date);
}

export function filterSchoolUsers(
  users: SchoolUserRow[],
  selectedRole: RoleFilter,
  searchTerm: string,
): SchoolUserRow[] {
  const normalizedTerm =
    normalizeSearchValue(searchTerm);

  return users.filter((user) => {
    const matchesRole =
      selectedRole === 'ALL' ||
      user.role === selectedRole;

    if (!matchesRole) {
      return false;
    }

    if (!normalizedTerm) {
      return true;
    }

    const searchableText = [
      user.profile?.full_name ?? '',
      user.profile?.email ?? '',
      user.role,
      schoolUserRoleLabels[user.role],
    ]
      .map(normalizeSearchValue)
      .join(' ');

    const normalizedCpf = normalizeCpfValue(
      user.cpf ?? '',
    );
    const normalizedTermDigits = normalizeCpfValue(
      searchTerm,
    );

    return (
      searchableText.includes(normalizedTerm) ||
      (normalizedTermDigits.length > 0 &&
        normalizedCpf.includes(normalizedTermDigits))
    );
  });
}

export function getSchoolUserSummary(
  users: SchoolUserRow[],
): SchoolUserSummary {
  const byRole = Object.fromEntries(
    CURRENT_DATABASE_ROLES.map((role) => [
      role,
      0,
    ]),
  ) as Record<CurrentDatabaseRole, number>;

  for (const user of users) {
    byRole[user.role] += 1;
  }

  const active = users.filter(
    (user) => user.active,
  ).length;

  return {
    total: users.length,
    active,
    inactive: users.length - active,
    byRole,
  };
}

function getSummaryLabels(fixedRole?: CurrentDatabaseRole) {
  if (!fixedRole) {
    return {
      total: 'Usuários vinculados',
      active: 'Vínculos ativos',
      inactive: 'Vínculos inativos',
    };
  }

  return fixedRoleSummaryLabels[fixedRole];
}

export function getSchoolUserAccessStatus(
  user: SchoolUserRow,
): SchoolUserAccessStatus {
  if (!user.active && user.profile?.active === false) {
    return {
      active: false,
      reason: 'Vínculo e perfil inativos',
    };
  }

  if (!user.active) {
    return {
      active: false,
      reason: 'Vínculo inativo',
    };
  }

  if (user.profile?.active === false) {
    return {
      active: false,
      reason: 'Perfil inativo',
    };
  }

  if (user.profile?.active === true) {
    return {
      active: true,
      reason: 'Acesso ativo',
    };
  }

  return {
    active: null,
    reason: 'Status não confirmado',
  };
}

function SummaryCard({
  label,
  value,
  icon,
  tone = 'default',
}: {
  label: string;
  value: number;
  icon: ReactNode;
  tone?: 'default' | 'success' | 'muted';
}) {
  const toneClass =
    tone === 'success'
      ? 'bg-green-50 text-green-700 dark:bg-emerald-950/40 dark:text-emerald-300'
      : tone === 'muted'
        ? 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300'
        : 'bg-blue-50 text-[#005bbf] dark:bg-blue-950/40 dark:text-blue-300';

  return (
    <article className="rounded-xl border border-[#dfe3e8] bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#727785] dark:text-slate-400">
            {label}
          </p>

          <p className="mt-2 text-2xl font-bold text-[#181c20] dark:text-white">
            {value}
          </p>
        </div>

        <span
          className={`flex h-10 w-10 items-center justify-center rounded-lg ${toneClass}`}
        >
          {icon}
        </span>
      </div>
    </article>
  );
}

function UserActions({
  user,
  onEdit,
  onDelete,
  isBusy,
  currentRole,
}: {
  user: SchoolUserRow;
  onEdit: (user: SchoolUserRow) => void;
  onDelete: (user: SchoolUserRow) => void;
  isBusy: boolean;
  currentRole: CurrentDatabaseRole | string | null;
}) {
  const userName = user.profile?.full_name ?? 'usuario';
  const canManage = canManageSchoolUserRole(currentRole, user.role);
  const canDelete = canManage;

  if (!canManage) {
    return null;
  }

  return (
    <ActionGroup>
      <button
        type="button"
        title="Editar usuário"
        aria-label={`Editar ${userName}`}
        disabled={isBusy}
        onClick={() => onEdit(user)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-blue-200 text-blue-700 transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-slate-700"
      >
        <Edit3 className="h-4 w-4" aria-hidden="true" />
      </button>

      {canDelete && (
        <button
          type="button"
          title="Excluir usuário"
          aria-label={`Excluir ${userName}`}
          disabled={isBusy}
          onClick={() => onDelete(user)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-red-200 text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/70 dark:text-red-300 dark:hover:bg-red-950/40"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </ActionGroup>
  );
}

function SchoolUsersTable({
  users,
  onEdit,
  onDelete,
  isBusy,
  currentRole,
}: {
  users: SchoolUserRow[];
  onEdit: (user: SchoolUserRow) => void;
  onDelete: (user: SchoolUserRow) => void;
  isBusy: boolean;
  currentRole: CurrentDatabaseRole | string | null;
}) {
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return undefined;
    }

    const mediaQuery = window.matchMedia('(max-width: 1023px)');
    const syncViewport = () => setIsCompact(mediaQuery.matches);

    syncViewport();
    mediaQuery.addEventListener?.('change', syncViewport);

    return () => {
      mediaQuery.removeEventListener?.('change', syncViewport);
    };
  }, []);

  if (isCompact) {
    return (
      <div className="divide-y divide-[#dfe3e8] overflow-hidden rounded-xl border border-[#dfe3e8] bg-white shadow dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
        {users.map((user) => (
          <article key={user.id} className="space-y-4 p-4">
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Nome</p>
                <p className="mt-1 break-words font-semibold text-[#181c20] dark:text-white">{user.profile?.full_name ?? 'Perfil indisponível'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">E-mail</p>
                <p className="mt-1 break-words text-gray-600 dark:text-slate-300">{user.profile?.email ?? 'Não informado'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Papel atual</p>
                <p className="mt-1"><span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#005bbf] dark:bg-blue-950/40 dark:text-blue-300">{schoolUserRoleLabels[user.role]}</span></p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Status</p>
                <p
                  className="mt-1"
                  title={getSchoolUserAccessStatus(user).reason}
                >
                  <StatusBadge active={getSchoolUserAccessStatus(user).active} />
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Entrada</p>
                <p className="mt-1 text-gray-600 dark:text-slate-300">{formatDate(user.joined_at)}</p>
              </div>
            </div>

            <div className="flex justify-end border-t border-[#dfe3e8] pt-3 dark:border-slate-700">
              <UserActions
                user={user}
                onEdit={onEdit}
                onDelete={onDelete}
                isBusy={isBusy}
                currentRole={currentRole}
              />
            </div>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#dfe3e8] bg-white shadow dark:border-slate-700">
      <div className="overflow-x-auto">
        <table className="min-w-[800px] w-full text-sm">
          <thead className="bg-gray-50 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-slate-300">
                Nome
              </th>

              <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-slate-300">
                E-mail
              </th>

              <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-slate-300">
                Papel atual
              </th>

              <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-slate-300">
                Status
              </th>

              <th className="px-4 py-3 text-left font-medium text-gray-700 dark:text-slate-300">
                Entrada
              </th>

              <th className="px-4 py-3 text-right font-medium text-gray-700 dark:text-slate-300">
                Ações
              </th>
            </tr>
          </thead>

          <tbody>
            {users.map((user) => (
              <tr
                key={user.id}
                className="border-t border-[#dfe3e8] transition-colors hover:bg-gray-50 dark:border-slate-700"
              >
                <td className="px-4 py-3 font-medium text-[#181c20] dark:text-white">
                  {user.profile?.full_name ??
                    'Perfil indisponível'}
                </td>

                <td className="px-4 py-3 text-gray-600 dark:text-slate-300">
                  {user.profile?.email ??
                    'Não informado'}
                </td>

                <td className="px-4 py-3">
                  <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#005bbf] dark:bg-blue-950/40 dark:text-blue-300">
                    {
                      schoolUserRoleLabels[
                        user.role
                      ]
                    }
                  </span>
                </td>

                <td
                  className="px-4 py-3"
                  title={getSchoolUserAccessStatus(user).reason}
                >
                  <StatusBadge
                    active={getSchoolUserAccessStatus(user).active}
                  />
                </td>

                <td className="px-4 py-3 text-gray-600 dark:text-slate-300">
                  {formatDate(user.joined_at)}
                </td>

                <td className="px-4 py-3">
                  <div className="flex justify-end">
                    <UserActions
                      user={user}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      isBusy={isBusy}
                      currentRole={currentRole}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SchoolUserEditDialog({
  user,
  onClose,
  onSubmit,
  isSubmitting,
  allowRoleChange,
  roleOptions,
}: {
  user: SchoolUserRow;
  onClose: () => void;
  onSubmit: (input: {
    fullName: string;
    email: string;
    role: EditableSchoolRole;
    password: string;
  }) => void;
  isSubmitting: boolean;
  allowRoleChange: boolean;
  roleOptions: typeof editableRoleOptions;
}) {
  const [fullName, setFullName] = useState(
    user.profile?.full_name ?? '',
  );
  const [email, setEmail] = useState(user.profile?.email ?? '');
  const [role, setRole] = useState<EditableSchoolRole>(user.role);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);

  function handleSubmit() {
    const trimmedPassword = password.trim();
    if (trimmedPassword.length > 0 && trimmedPassword.length < 8) {
      setPasswordError('A nova senha deve conter pelo menos 8 caracteres.');
      return;
    }

    setPasswordError(null);
    onSubmit({
      fullName,
      email,
      role,
      password: trimmedPassword,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="school-user-edit-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="school-user-edit-title"
              className="text-lg font-bold text-[#181c20] dark:text-white"
            >
              Editar usuario
            </h3>
            <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">
              Atualize dados de acesso sem depender do e-mail de convite.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="school-user-full-name"
              className="text-sm font-semibold text-gray-700 dark:text-slate-200"
            >
              Nome completo
            </label>
            <input
              id="school-user-full-name"
              value={fullName}
              onChange={(event) =>
                setFullName(event.target.value)
              }
              className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="school-user-email" className="text-sm font-semibold text-gray-700 dark:text-slate-200">
              E-mail de acesso
            </label>
            <input id="school-user-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">Este e-mail sera usado como login.</p>
          </div>

          <div>
            <label
              htmlFor="school-user-role"
              className="text-sm font-semibold text-gray-700 dark:text-slate-200"
            >
              Papel
            </label>
            <select
              id="school-user-role"
              value={role}
              disabled={!allowRoleChange}
              onChange={(event) =>
                setRole(
                  event.target
                    .value as EditableSchoolRole,
                )
              }
              className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {roleOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="school-user-password"
              className="text-sm font-semibold text-gray-700 dark:text-slate-200"
            >
              Nova senha
            </label>
            <input
              id="school-user-password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (passwordError) setPasswordError(null);
              }}
              placeholder="Deixe vazio para nao alterar"
              className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {passwordError ? (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400 font-medium">
                {passwordError}
              </p>
            ) : (
              <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                Minimo de 8 caracteres.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting && (
              <Loader2
                className="h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            )}
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

function SchoolUserDeleteDialog({
  user,
  onCancel,
  onConfirm,
  isDeleting,
  errorMessage,
}: {
  user: SchoolUserRow;
  onCancel: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
  errorMessage: string | null;
}) {
  const name = user.profile?.full_name ?? user.profile?.email ?? 'este usuário';

  useEffect(() => {
    if (isDeleting) return undefined;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleting, onCancel]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) onCancel();
      }}
    >
      <section
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        role="dialog"
        aria-modal="true"
        aria-labelledby="school-user-delete-title"
        aria-describedby="school-user-delete-description"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="school-user-delete-title" className="text-lg font-bold text-slate-900 dark:text-white">
                Confirmar exclusão de usuário
              </h2>
              <p id="school-user-delete-description" className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-300">
                Você está prestes a remover <strong className="font-semibold text-slate-800 dark:text-slate-100">{name}</strong> da instituição.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="Fechar confirmação de exclusão"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-3 px-5 py-4">
          {user.role === 'STUDENT' ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
              <p className="font-semibold">Exclusão protegida de estudantes</p>
              <p className="mt-1">
                Estudantes com notas, frequência ou fechamento de período não podem ser excluídos. Esse bloqueio preserva o histórico acadêmico; estudantes sem esses registros podem ser removidos.
              </p>
            </div>
          ) : null}

          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-5 text-red-900 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-100">
            O vínculo com esta escola será removido. Se a pessoa não tiver outros vínculos ativos, o acesso à plataforma também poderá ser removido. Esta ação não pode ser desfeita por esta tela.
          </div>

          {errorMessage ? (
            <p role="alert" className="rounded-md border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 dark:border-red-800 dark:bg-slate-950 dark:text-red-300">
              {errorMessage}
            </p>
          ) : null}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end dark:border-slate-700 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-red-700 px-4 text-sm font-semibold text-white transition hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
            {isDeleting ? 'Excluindo...' : 'Excluir usuário'}
          </button>
        </footer>
      </section>
    </div>
  );
}

function EmptyState({
  hasUsers,
  hasInstitution,
}: {
  hasUsers: boolean;
  hasInstitution: boolean;
}) {
  return (
    <div className="rounded-xl border border-[#dfe3e8] bg-white p-8 text-center">
      <h3 className="text-base font-bold text-[#181c20]">
        {!hasInstitution
          ? 'Nenhuma escola ativa selecionada'
          : hasUsers
          ? 'Nenhum resultado encontrado'
          : 'Nenhum usuário vinculado'}
      </h3>

      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#727785]">
        {!hasInstitution
          ? 'Selecione uma escola ativa para visualizar os usuários vinculados a ela.'
          : hasUsers
          ? 'Ajuste a busca ou os filtros para localizar usuários por nome, e-mail, CPF ou papel.'
          : 'Quando houver vínculos ativos ou inativos em memberships para esta instituição, eles aparecerão nesta tela somente leitura.'}
      </p>
    </div>
  );
}

export default function SchoolUsersTab({
  fixedRole,
  inviteTargets,
  inviteHeading,
  onInviteComplete,
}: SchoolUsersTabProps = {}) {
  const { profile } = useAuth();

  const institutionQuery =
    useCurrentInstitution(profile?.id);

  const institutionId =
    institutionQuery.data ?? '';

  const usersQuery =
    useSchoolUsers(institutionId);
  const manageUserMutation =
    useManageSchoolUser();

  const [selectedRole, setSelectedRole] =
    useState<RoleFilter>(fixedRole ?? 'ALL');

  const [searchTerm, setSearchTerm] =
    useState('');
  const [currentPage, setCurrentPage] =
    useState(1);
  const [editingUser, setEditingUser] =
    useState<SchoolUserRow | null>(null);
  const [deletingUser, setDeletingUser] =
    useState<SchoolUserRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [feedback, setFeedback] =
    useState<{
      type: 'success' | 'error';
      message: string;
    } | null>(null);

  useEffect(() => {
    if (!feedback) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setFeedback(null);
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [feedback]);

  const users = usersQuery.data ?? [];
  const isDirectorView =
    institutionQuery.currentRole === 'DIRECTOR' &&
    profile?.platform_role !== 'SUPER_ADMIN';

  const visibleUsers = useMemo(
    () => isDirectorView
      ? users.filter((user) => user.role !== 'ADMIN')
      : users,
    [isDirectorView, users],
  );

  const visibleRoles = useMemo(
    () => isDirectorView
      ? CURRENT_DATABASE_ROLES.filter((role) => role !== 'ADMIN')
      : CURRENT_DATABASE_ROLES,
    [isDirectorView],
  );

  const visibleFilterOptions = useMemo(
    () => isDirectorView
      ? filterOptions.filter((option) => option.value !== 'ADMIN')
      : filterOptions,
    [isDirectorView],
  );

  const effectiveSelectedRole =
    fixedRole ?? selectedRole;

  useEffect(() => {
    if (isDirectorView && selectedRole === 'ADMIN') {
      setSelectedRole('ALL');
    }
  }, [isDirectorView, selectedRole]);

  const scopedUsers = useMemo(
    () => fixedRole
      ? visibleUsers.filter((user) => user.role === fixedRole)
      : visibleUsers,
    [fixedRole, visibleUsers],
  );

  const summary = useMemo(
    () => getSchoolUserSummary(scopedUsers),
    [scopedUsers],
  );
  const summaryLabels = getSummaryLabels(fixedRole);

  const filteredUsers = useMemo(
    () =>
      filterSchoolUsers(
        visibleUsers,
        effectiveSelectedRole,
        searchTerm,
      ),
    [effectiveSelectedRole, searchTerm, visibleUsers],
  );

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredUsers.length /
        SCHOOL_USERS_PAGE_SIZE,
    ),
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [effectiveSelectedRole, searchTerm]);

  useEffect(() => {
    setCurrentPage((page) =>
      Math.min(page, totalPages),
    );
  }, [totalPages]);

  const pageStart =
    (currentPage - 1) *
    SCHOOL_USERS_PAGE_SIZE;
  const paginatedUsers = filteredUsers.slice(
    pageStart,
    pageStart + SCHOOL_USERS_PAGE_SIZE,
  );

  const isManaging =
    manageUserMutation.isPending;
  const managementRole =
    profile?.platform_role === 'SUPER_ADMIN'
      ? 'SUPER_ADMIN'
      : institutionQuery.currentRole;

  function handleEditSubmit(input: {
    fullName: string;
    email: string;
    role: EditableSchoolRole;
    password: string;
  }) {
    if (!editingUser || !institutionId) {
      return;
    }

    const fullName = input.fullName.trim();
    const email = input.email.trim().toLowerCase();
    const password = input.password.trim();
    const originalName = editingUser.profile?.full_name ?? '';
    const originalEmail = editingUser.profile?.email?.trim().toLowerCase() ?? '';

    const hasNameChanged = fullName !== '' && fullName !== originalName;
    const hasEmailChanged = email !== '' && email !== originalEmail;
    const hasRoleChanged = input.role !== editingUser.role;
    const hasPassword = Boolean(password);

    if (!hasNameChanged && !hasEmailChanged && !hasRoleChanged && !hasPassword) {
      setFeedback({
        type: 'error',
        message: 'Nenhum dado foi alterado.',
      });
      setEditingUser(null);
      return;
    }

    manageUserMutation.mutate(
      {
        action: 'update',
        institutionId,
        membershipId: editingUser.id,
        ...(hasNameChanged ? { fullName } : {}),
        ...(hasEmailChanged ? { email } : {}),
        ...(hasRoleChanged ? { role: input.role } : {}),
        ...(hasPassword ? { password } : {}),
      },
      {
        onSuccess: (result) => {
          setFeedback({
            type: 'success',
            message: result.message,
          });
          setEditingUser(null);
        },
        onError: (error) => {
          setFeedback({
            type: 'error',
            message: getErrorMessage(error),
          });
        },
      },
    );
  }

  function handleDeleteUser(user: SchoolUserRow) {
    if (!institutionId || isManaging) {
      return;
    }

    setDeleteError(null);
    setDeletingUser(user);
  }

  function confirmDeleteUser() {
    if (!deletingUser || !institutionId || isManaging) return;

    manageUserMutation.mutate(
      {
        action: 'delete',
        institutionId,
        membershipId: deletingUser.id,
        confirmation: 'EXCLUIR USUARIO',
      },
      {
        onSuccess: (result) => {
          setFeedback({
            type: 'success',
            message: result.message,
          });
          setDeletingUser(null);
          setDeleteError(null);
        },
        onError: (error) => {
          setDeleteError(getErrorMessage(error));
        },
      },
    );
  }

  if (institutionQuery.isLoading) {
    return (
      <div className="rounded-xl border border-[#dfe3e8] bg-white p-6 text-sm text-gray-500">
        Carregando instituição...
      </div>
    );
  }

  if (institutionQuery.isError) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
      >
        {getErrorMessage(
          institutionQuery.error,
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border p-4 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {inviteTargets ? (
        <UnifiedUserInvitePreview
          institutionId={institutionId}
          currentRole={
            institutionQuery.currentRole
          }
          currentInstitutionRoles={
            institutionQuery.currentInstitutionRoles
          }
          profileRole={profile?.role}
          currentInstitutionName={
            institutionQuery.currentInstitution
              ?.name ?? null
          }
          hasActiveInstitution={Boolean(
            institutionId,
          )}
          allowedTargets={inviteTargets}
          heading={inviteHeading}
          onInviteComplete={onInviteComplete}
        />
      ) : null}

      <section
        className={fixedRole
          ? 'grid gap-3 sm:grid-cols-3'
          : 'grid gap-3 sm:grid-cols-2 xl:grid-cols-4'}
      >
        <SummaryCard
          label={summaryLabels.total}
          value={summary.total}
          icon={
            <Users
              className="h-5 w-5"
              aria-hidden="true"
            />
          }
        />

        <SummaryCard
          label={summaryLabels.active}
          value={summary.active}
          tone="success"
          icon={
            <UserRoundCheck
              className="h-5 w-5"
              aria-hidden="true"
            />
          }
        />

        <SummaryCard
          label={summaryLabels.inactive}
          value={summary.inactive}
          tone="muted"
          icon={
            <UserRoundX
              className="h-5 w-5"
              aria-hidden="true"
            />
          }
        />

        {!fixedRole && (
          <article className="rounded-xl border border-[#dfe3e8] bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <p className="text-xs font-semibold text-[#727785] dark:text-slate-400">
              Total por papel
            </p>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {visibleRoles.map(
                (role) => (
                  <div
                    key={role}
                    className="flex items-center justify-between gap-2"
                  >
                    <dt className="truncate text-[#727785] dark:text-slate-400">
                      {schoolUserRoleLabels[role]}
                    </dt>
                    <dd className="font-bold text-[#181c20] dark:text-white">
                      {summary.byRole[role]}
                    </dd>
                  </div>
                ),
              )}
            </dl>
          </article>
        )}
      </section>

      <section className="space-y-3">
        <div className={fixedRole
          ? 'grid gap-3'
          : 'grid gap-3 lg:grid-cols-[minmax(240px,1fr)_auto] lg:items-end'}>
          <div className="rounded-xl border border-[#dfe3e8] bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <label
              htmlFor="school-users-search"
              className="block text-sm font-medium text-[#414754] dark:text-slate-300"
            >
              Buscar usuário
            </label>

            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />

              <input
                id="school-users-search"
                type="search"
                value={searchTerm}
                onChange={(event) =>
                  setSearchTerm(
                    event.target.value,
                  )
                }
                placeholder="Nome, e-mail, CPF ou papel"
                className="w-full rounded-lg border border-[#dfe3e8] bg-white py-2 pl-9 pr-3 text-sm text-[#181c20] outline-none transition-colors placeholder:text-gray-400 focus:border-[#005bbf] focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:focus:ring-blue-900/40"
              />
            </div>
          </div>

          {!fixedRole ? (
            <div
              className="flex flex-wrap gap-2"
              aria-label="Filtrar usuários por papel"
            >
              {visibleFilterOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={
                    selectedRole === option.value
                  }
                  onClick={() =>
                    setSelectedRole(option.value)
                  }
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    selectedRole === option.value
                      ? 'border-[#005bbf] bg-blue-50 text-[#005bbf]'
                      : 'border-[#dfe3e8] bg-white text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {usersQuery.isLoading ? (
          <div className="rounded-xl border border-[#dfe3e8] bg-white p-6 text-sm text-gray-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            Carregando usuários...
          </div>
        ) : usersQuery.isError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
          >
            {getErrorMessage(
              usersQuery.error,
            )}
          </div>
        ) : !institutionId ? (
          <EmptyState
            hasUsers={false}
            hasInstitution={false}
          />
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            hasUsers={users.length > 0}
            hasInstitution
          />
        ) : (
          <SchoolUsersTable
            users={paginatedUsers}
            onEdit={setEditingUser}
            onDelete={handleDeleteUser}
            isBusy={isManaging}
            currentRole={managementRole}
          />
        )}

        {filteredUsers.length > SCHOOL_USERS_PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfe3e8] bg-white px-3 py-2 text-sm text-gray-600 dark:border-slate-700">
            <span className="dark:text-slate-300">
              Mostrando {pageStart + 1}–
              {Math.min(
                pageStart + SCHOOL_USERS_PAGE_SIZE,
                filteredUsers.length,
              )}{' '}
              de {filteredUsers.length}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Página anterior"
                title="Página anterior"
                disabled={currentPage === 1}
                onClick={() =>
                  setCurrentPage((page) =>
                    Math.max(1, page - 1),
                  )
                }
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#dfe3e8] px-2.5 font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronLeft
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                Anterior
              </button>

              <span className="whitespace-nowrap font-medium text-gray-700">
                Página {currentPage} de {totalPages}
              </span>

              <button
                type="button"
                aria-label="Próxima página"
                title="Próxima página"
                disabled={currentPage === totalPages}
                onClick={() =>
                  setCurrentPage((page) =>
                    Math.min(totalPages, page + 1),
                  )
                }
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#dfe3e8] px-2.5 font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Próxima
                <ChevronRight
                  className="h-4 w-4"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        )}
      </section>

      {editingUser && (
        <SchoolUserEditDialog
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSubmit={handleEditSubmit}
          isSubmitting={isManaging}
          allowRoleChange={
            getEditableRoleOptions(
              managementRole,
              editingUser.role,
            ).some((option) => option.value !== editingUser.role)
          }
          roleOptions={getEditableRoleOptions(
            managementRole,
            editingUser.role,
          )}
        />
      )}

      {deletingUser ? (
        <SchoolUserDeleteDialog
          user={deletingUser}
          onCancel={() => {
            if (isManaging) return;
            setDeletingUser(null);
            setDeleteError(null);
          }}
          onConfirm={confirmDeleteUser}
          isDeleting={isManaging}
          errorMessage={deleteError}
        />
      ) : null}
    </div>
  );
}
