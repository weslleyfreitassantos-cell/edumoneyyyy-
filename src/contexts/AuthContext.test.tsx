// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { useState, type ReactNode } from 'react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { supabase } from '../lib/supabaseClient';
import {
  PROFILE_AVATAR_REFRESH_DELAY_MS,
  resolveCurrentProfileAvatar,
  updateCurrentPassword,
  updateCurrentProfile,
} from '../services/profileService';
import {
  AuthProvider,
  useAuth,
  useAuthProfileActions,
} from './AuthContext';

function renderAuthProvider(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>,
  );
}

vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
    },
    from: vi.fn(),
  },
}));

vi.mock('../services/profileService', async () => {
  const actual = await vi.importActual<
    typeof import('../services/profileService')
  >('../services/profileService');

  return {
    ...actual,
    resolveCurrentProfileAvatar: vi.fn(),
    updateCurrentProfile: vi.fn(),
    updateCurrentPassword: vi.fn(),
  };
});

const authUser = {
  id: 'user-1',
  email: 'ana@example.com',
} as User;

function mockAuthQueries({
  profile = {
    id: 'user-1',
    full_name: 'Ana Silva',
    email: 'ana@example.com',
    role: 'ADMIN',
    platform_role: 'USER',
    avatar_url: null,
    active: true,
  },
  ownedAccounts = [
    {
      id: 'account-1',
      status: 'ACTIVE',
    },
  ],
  memberships = [],
}: {
  profile?: Record<string, unknown>;
  ownedAccounts?: Record<string, unknown>[];
  memberships?: Record<string, unknown>[];
} = {}) {
  vi.mocked(supabase.from).mockImplementation((table) => {
    if (table === 'profiles') {
      const single = vi.fn().mockResolvedValue({
        data: profile,
        error: null,
      });
      const eq = vi.fn().mockReturnValue({ single });
      const select = vi.fn().mockReturnValue({ eq });

      return { select } as never;
    }

    if (table === 'accounts') {
      const eq = vi.fn().mockResolvedValue({
        data: ownedAccounts,
        error: null,
      });
      const select = vi.fn().mockReturnValue({ eq });

      return { select } as never;
    }

    if (table === 'memberships') {
      const eq = vi.fn().mockResolvedValue({
        data: memberships,
        error: null,
      });
      const select = vi.fn().mockReturnValue({ eq });

      return { select } as never;
    }

    throw new Error(`Tabela nao mockada: ${String(table)}`);
  });
}

function ProfileProbe() {
  const { profile, signOut } = useAuth();
  const { updateProfileName, updatePassword } =
    useAuthProfileActions();

  if (!profile) {
    return <p>Carregando perfil</p>;
  }

  return (
    <div>
      <p>{profile.full_name}</p>
      <p>{profile.email}</p>
      <p>{profile.role}</p>
      <p>{profile.platform_role}</p>
      <p data-testid="avatar-url">{profile.avatar_url ?? 'Sem foto'}</p>
      <button
        type="button"
        onClick={() =>
          void updateProfileName('  Novo Nome  ').catch(
            () => undefined,
          )
        }
      >
        Atualizar nome
      </button>
      <button
        type="button"
        onClick={() => void updatePassword('SenhaSegura123!')}
      >
        Atualizar senha
      </button>
      <button type="button" onClick={() => void signOut()}>
        Sair
      </button>
    </div>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(resolveCurrentProfileAvatar).mockResolvedValue(null);

  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: authUser },
    },
    error: null,
  } as never);
  vi.mocked(supabase.auth.onAuthStateChange).mockReturnValue({
    data: {
      subscription: { unsubscribe: vi.fn() },
    },
  } as never);
  vi.mocked(supabase.auth.signOut).mockResolvedValue({
    error: null,
  } as never);

  mockAuthQueries();
});

afterEach(() => {
  cleanup();
});

describe('AuthProfileActionsContext', () => {
  it('preserva a foto ao sincronizar novamente a mesma sessão', async () => {
    const profile = {
      id: 'user-1', full_name: 'Ana Silva', email: 'ana@example.com', role: 'ADMIN',
      platform_role: 'USER', avatar_url: 'user-1/avatar.webp', active: true,
    };
    mockAuthQueries({ profile });
    vi.mocked(resolveCurrentProfileAvatar).mockResolvedValue('https://signed.example/initial');
    renderAuthProvider(<ProfileProbe />);
    await screen.findByText('https://signed.example/initial');

    mockAuthQueries({ profile: { ...profile, full_name: 'Ana Atualizada' } });
    const onChange = vi.mocked(supabase.auth.onAuthStateChange).mock.calls[0][0];
    onChange('TOKEN_REFRESHED', { user: authUser } as never);
    await screen.findByText('Ana Atualizada');
    expect(screen.getByTestId('avatar-url').textContent).toBe('https://signed.example/initial');
  });

  it('shows the verified profile without waiting for avatar storage', async () => {
    vi.mocked(resolveCurrentProfileAvatar).mockReturnValue(new Promise(() => {}));
    mockAuthQueries({ profile: {
      id: 'user-1', full_name: 'Ana Silva', email: 'ana@example.com', role: 'GUARDIAN',
      platform_role: 'USER', avatar_url: 'user-1/avatar.webp', active: true,
    } });
    renderAuthProvider(<ProfileProbe />);
    await vi.waitFor(() => expect(screen.getByTestId('avatar-url').textContent).toBe('Sem foto'));
    expect(resolveCurrentProfileAvatar).toHaveBeenCalled();
  });

  it('renova a signed URL antes do TTL sem alterar o path persistente', async () => {
    vi.useFakeTimers();
    vi.mocked(resolveCurrentProfileAvatar)
      .mockResolvedValueOnce('https://signed.example/initial')
      .mockResolvedValue('https://signed.example/refreshed');
    mockAuthQueries({
      profile: {
        id: 'user-1',
        full_name: 'Ana Silva',
        email: 'ana@example.com',
        role: 'ADMIN',
        platform_role: 'USER',
        avatar_url: 'user-1/avatar.webp',
        active: true,
      },
    });

    try {
      renderAuthProvider(<ProfileProbe />);

      await vi.waitFor(() => {
        expect(screen.getByTestId('avatar-url').textContent).toBe(
          'https://signed.example/initial',
        );
      });

      await vi.advanceTimersByTimeAsync(
        PROFILE_AVATAR_REFRESH_DELAY_MS,
      );

      await vi.waitFor(() => {
        expect(screen.getByTestId('avatar-url').textContent).toBe(
          'https://signed.example/refreshed',
        );
      });

      expect(resolveCurrentProfileAvatar).toHaveBeenNthCalledWith(
        1,
        'user-1/avatar.webp',
        'user-1',
      );
      expect(resolveCurrentProfileAvatar).toHaveBeenNthCalledWith(
        2,
        'user-1/avatar.webp',
        'user-1',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('mantém a última foto quando a renovação falha sem entrar em loop', async () => {
    vi.useFakeTimers();
    vi.mocked(resolveCurrentProfileAvatar)
      .mockResolvedValueOnce('https://signed.example/initial')
      .mockRejectedValueOnce(new Error('Storage indisponível'));
    mockAuthQueries({
      profile: {
        id: 'user-1',
        full_name: 'Ana Silva',
        email: 'ana@example.com',
        role: 'ADMIN',
        platform_role: 'USER',
        avatar_url: 'user-1/avatar.webp',
        active: true,
      },
    });

    try {
      renderAuthProvider(<ProfileProbe />);

      await vi.waitFor(() => {
        expect(screen.getByTestId('avatar-url').textContent).toBe(
          'https://signed.example/initial',
        );
      });

      await vi.advanceTimersByTimeAsync(
        PROFILE_AVATAR_REFRESH_DELAY_MS,
      );

      await vi.waitFor(() => {
        expect(screen.getByTestId('avatar-url').textContent).toBe(
          'https://signed.example/initial',
        );
      });
      expect(resolveCurrentProfileAvatar).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(1000);
      expect(resolveCurrentProfileAvatar).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('atualiza o nome no contexto e preserva e-mail e papéis', async () => {
    vi.mocked(updateCurrentProfile).mockResolvedValue({
      id: 'user-1',
      full_name: 'Novo Nome',
    });

    renderAuthProvider(<ProfileProbe />);

    await screen.findByText('Ana Silva');
    fireEvent.click(
      screen.getByRole('button', { name: 'Atualizar nome' }),
    );

    await waitFor(() => {
      expect(updateCurrentProfile).toHaveBeenCalledWith({
        fullName: '  Novo Nome  ',
      });
      expect(screen.getByText('Novo Nome')).toBeTruthy();
    });

    expect(screen.getByText('ana@example.com')).toBeTruthy();
    expect(screen.getByText('ADMIN')).toBeTruthy();
    expect(screen.getByText('USER')).toBeTruthy();
  });

  it('encaminha a senha sem persistir no perfil global', async () => {
    vi.mocked(updateCurrentPassword).mockResolvedValue(undefined);

    renderAuthProvider(<ProfileProbe />);

    await screen.findByText('Ana Silva');
    fireEvent.click(
      screen.getByRole('button', { name: 'Atualizar senha' }),
    );

    await waitFor(() => {
      expect(updateCurrentPassword).toHaveBeenCalledWith(
        'SenhaSegura123!',
      );
    });

    expect(screen.getByText('Ana Silva')).toBeTruthy();
  });

  it('não restaura um perfil quando a atualização termina após o logout', async () => {
    let resolveProfile:
      | ((value: { id: string; full_name: string }) => void)
      | undefined;
    vi.mocked(updateCurrentProfile).mockReturnValue(
      new Promise((resolve) => {
        resolveProfile = resolve;
      }),
    );

    renderAuthProvider(<ProfileProbe />);

    await screen.findByText('Ana Silva');
    fireEvent.click(
      screen.getByRole('button', { name: 'Atualizar nome' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Sair' }),
    );

    await screen.findByText('Carregando perfil');
    resolveProfile?.({
      id: 'user-1',
      full_name: 'Nome Tardio',
    });

    await waitFor(() => {
      expect(screen.queryByText('Nome Tardio')).toBeNull();
      expect(screen.getByText('Carregando perfil')).toBeTruthy();
    });
  });

  it('encerra a sessao restaurada quando o perfil esta desativado', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    mockAuthQueries({
      profile: {
        id: 'user-1',
        full_name: 'Ana Silva',
        email: 'ana@example.com',
        role: 'ADMIN',
        platform_role: 'USER',
        avatar_url: null,
        active: false,
      },
    });

    try {
      renderAuthProvider(<ProfileProbe />);

      await waitFor(() => {
        expect(supabase.auth.signOut).toHaveBeenCalled();
      });

      expect(screen.getByText('Carregando perfil')).toBeTruthy();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('bloqueia login quando a conta vinculada foi excluida', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: null,
      },
      error: null,
    } as never);
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      data: {
        user: authUser,
        session: { user: authUser },
      },
      error: null,
    } as never);
    mockAuthQueries({
      ownedAccounts: [
        {
          id: 'account-1',
          status: 'CANCELED',
        },
      ],
    });

    function SignInProbe() {
      const { signIn, profile } = useAuth();
      const [message, setMessage] = useState('');

      return (
        <div>
          <p>{profile?.full_name ?? 'Sem perfil'}</p>
          <p>{message}</p>
          <button
            type="button"
            onClick={() =>
              void signIn('ana@example.com', 'senha').catch(
                (error: unknown) => {
                  setMessage(
                    error instanceof Error
                      ? error.message
                      : 'Falha no login',
                  );
                },
              )
            }
          >
            Entrar
          </button>
        </div>
      );
    }

    try {
      renderAuthProvider(<SignInProbe />);

      await screen.findByText('Sem perfil');
      fireEvent.click(
        screen.getByRole('button', { name: 'Entrar' }),
      );

      await waitFor(() => {
        expect(supabase.auth.signOut).toHaveBeenCalled();
        expect(
          screen.getByText(
            'Voce nao tem acesso a esta plataforma. Procure a administracao da sua instituicao.',
          ),
        ).toBeTruthy();
      });

      expect(screen.getByText('Sem perfil')).toBeTruthy();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});
