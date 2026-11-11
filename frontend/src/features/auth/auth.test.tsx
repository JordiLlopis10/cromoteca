import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { connectSession } from '@/app/session';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { apiError, loggedIn, mockApi, renderApp } from '@/test/utils';
import { loadStoredAuth, persistAuth } from './authSlice';
import LoginPage from './LoginPage';
import OAuthCallbackPage from './OAuthCallbackPage';
import RegisterPage from './RegisterPage';

const anonymous = { auth: { token: null, user: null } };

function renderLogin(route = '/login') {
  return renderApp(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<p>Pantalla del dashboard</p>} />
    </Routes>,
    { route, preloadedState: anonymous },
  );
}

async function fillCredentials(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Contraseña'), password);
  return user;
}

describe('LoginPage', () => {
  it('muestra el formulario y el acceso con Google', () => {
    renderLogin();

    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continuar con Google' })).toHaveAttribute(
      'href',
      '/api/auth/google',
    );
  });

  it('valida el formato del email antes de llamar a la API', async () => {
    const api = mockApi({});
    renderLogin();

    const user = await fillCredentials('no-es-un-email', 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Introduce un email válido')).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it('valida la longitud de la contraseña', async () => {
    mockApi({});
    renderLogin();

    const user = await fillCredentials('ana@example.com', '1234567');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByText('La contraseña debe tener entre 8 y 128 caracteres'),
    ).toBeInTheDocument();
  });

  it('con credenciales válidas entra en la aplicación', async () => {
    const api = mockApi({
      'POST /auth/login': {
        data: {
          success: true,
          token: 'nuevo-token',
          expiresAt: '2026-01-02T00:00:00.000Z',
          user: { id: 'user-1', email: 'ana@example.com' },
        },
      },
    });
    const { store } = renderLogin();

    const user = await fillCredentials('ana@example.com', 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Pantalla del dashboard')).toBeInTheDocument();
    expect(store.getState().auth.token).toBe('nuevo-token');
    expect(api.bodyOf('POST /auth/login')).toEqual({
      email: 'ana@example.com',
      password: 'Password123!',
    });
  });

  it('muestra el error que devuelve el backend', async () => {
    mockApi({ 'POST /auth/login': apiError(401, 'Email o contraseña incorrectos') });
    renderLogin();

    const user = await fillCredentials('ana@example.com', 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Email o contraseña incorrectos')).toBeInTheDocument();
  });

  it.each([
    ['oauth_timeout', 'Se ha agotado el tiempo'],
    ['oauth_denied', 'No se ha concedido permiso'],
    ['oauth_failed', 'No se ha podido iniciar sesión con Google'],
    ['oauth_not_configured', 'no está configurado'],
  ])('explica el error de OAuth %s', (code, message) => {
    renderLogin(`/login?error=${code}`);

    expect(screen.getByText(new RegExp(message))).toBeInTheDocument();
  });

  it('con sesión activa redirige al dashboard', () => {
    renderApp(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<p>Pantalla del dashboard</p>} />
      </Routes>,
      { route: '/login' },
    );

    expect(screen.getByText('Pantalla del dashboard')).toBeInTheDocument();
  });
});

describe('RegisterPage', () => {
  it('crea la cuenta y entra en la aplicación', async () => {
    mockApi({
      'POST /auth/register': {
        status: 201,
        data: {
          success: true,
          token: 'token-registro',
          expiresAt: '2026-01-02T00:00:00.000Z',
          user: { id: 'user-2', email: 'nuevo@example.com' },
        },
      },
    });
    const { store } = renderApp(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<p>Pantalla del dashboard</p>} />
      </Routes>,
      { route: '/register', preloadedState: anonymous },
    );

    const user = await fillCredentials('nuevo@example.com', 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(await screen.findByText('Pantalla del dashboard')).toBeInTheDocument();
    expect(store.getState().auth.user?.email).toBe('nuevo@example.com');
  });

  it('informa si el email ya está registrado', async () => {
    mockApi({ 'POST /auth/register': apiError(409, 'Ya existe una cuenta con ese email') });
    renderApp(<RegisterPage />, { preloadedState: anonymous });

    const user = await fillCredentials('ana@example.com', 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(await screen.findByText('Ya existe una cuenta con ese email')).toBeInTheDocument();
  });
});

describe('OAuthCallbackPage', () => {
  function renderCallback() {
    return renderApp(
      <Routes>
        <Route path="/" element={<OAuthCallbackPage />} />
        <Route path="/dashboard" element={<p>Pantalla del dashboard</p>} />
        <Route path="/login" element={<p>Pantalla de login</p>} />
      </Routes>,
      { preloadedState: anonymous },
    );
  }

  afterEach(() => {
    window.location.hash = '';
  });

  it('guarda el token del fragmento de la URL y entra', async () => {
    window.location.hash = '#token=token-google';
    mockApi({ 'GET /auth/session': { data: { user: { id: 'u', email: 'g@example.com' } } } });

    const { store } = renderCallback();

    expect(await screen.findByText('Pantalla del dashboard')).toBeInTheDocument();
    expect(store.getState().auth).toEqual({
      token: 'token-google',
      user: { id: 'u', email: 'g@example.com' },
    });
  });

  it('sin token vuelve al login', async () => {
    mockApi({});
    renderCallback();
    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument();
  });

  it('con un token inválido vuelve al login', async () => {
    window.location.hash = '#token=malo';
    mockApi({ 'GET /auth/session': apiError(401, 'Sesión expirada') });

    const { store } = renderCallback();

    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument();
    expect(store.getState().auth.token).toBeNull();
  });
});

describe('ProtectedRoute', () => {
  function renderProtected(preloadedState: Parameters<typeof renderApp>[1]) {
    return renderApp(
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/cards" element={<p>Contenido privado</p>} />
        </Route>
        <Route path="/login" element={<p>Pantalla de login</p>} />
      </Routes>,
      preloadedState,
    );
  }

  it('sin sesión redirige al login', () => {
    renderProtected({ route: '/cards', preloadedState: anonymous });
    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
  });

  it('con sesión muestra el contenido', () => {
    renderProtected({ route: '/cards', preloadedState: loggedIn });
    expect(screen.getByText('Contenido privado')).toBeInTheDocument();
  });
});

describe('persistencia de la sesión', () => {
  it('recupera la sesión guardada al recargar', () => {
    const auth = { token: 't', user: { id: 'u', email: 'a@example.com' } };
    persistAuth(auth);
    expect(loadStoredAuth()).toEqual(auth);
  });

  it('olvida la sesión al cerrarla', () => {
    persistAuth({ token: 't', user: { id: 'u', email: 'a@example.com' } });
    persistAuth({ token: null, user: null });
    expect(loadStoredAuth()).toEqual({ token: null, user: null });
  });

  it('tolera datos corruptos en localStorage', () => {
    localStorage.setItem('cromoteca.auth', '{no es json');
    expect(loadStoredAuth()).toEqual({ token: null, user: null });
  });

  it('una respuesta 401 con sesión activa la cierra y vuelve al login (Req 13.3)', async () => {
    mockApi({ 'GET /cards': apiError(401, 'Sesión expirada') });
    const { store } = renderApp(
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<LoaderProbe />} />
        </Route>
        <Route path="/login" element={<p>Pantalla de login</p>} />
      </Routes>,
    );
    connectSession(store);

    await userEvent.click(screen.getByRole('button', { name: 'Cargar' }));

    await waitFor(() => expect(store.getState().auth.token).toBeNull());
    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument();
  });
});

function LoaderProbe() {
  return (
    <button
      onClick={() => {
        void import('@/api/client').then(({ client }) => client.get('/cards').catch(() => null));
      }}
    >
      Cargar
    </button>
  );
}
