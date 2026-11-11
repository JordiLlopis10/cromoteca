import { Alert, Divider, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useLoginMutation } from '@/api/api';
import { errorMessage } from '@/api/errors';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { AuthLayout } from './AuthLayout';
import { setCredentials } from './authSlice';
import { EmailPasswordForm, type CredentialsValues } from './EmailPasswordForm';
import { GoogleOAuthButton } from './GoogleOAuthButton';

const OAUTH_ERRORS: Record<string, string> = {
  oauth_timeout: 'Se ha agotado el tiempo de inicio de sesión con Google. Inténtalo de nuevo.',
  oauth_denied: 'No se ha concedido permiso a Google. Puedes usar tu email y contraseña.',
  oauth_failed: 'No se ha podido iniciar sesión con Google. Inténtalo de nuevo.',
  oauth_not_configured: 'El inicio de sesión con Google no está configurado en este servidor.',
};

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.auth.token);
  const [login, { isLoading, error }] = useLoginMutation();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  if (token) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? '/dashboard'} replace />;
  }

  const oauthError = OAUTH_ERRORS[searchParams.get('error') ?? ''];

  const handleSubmit = async (values: CredentialsValues) => {
    const result = await login(values);
    if ('data' in result && result.data) {
      const { token: newToken, user } = result.data;
      dispatch(setCredentials({ token: newToken, user }));
    }
  };

  return (
    <AuthLayout title="Iniciar sesión">
      <Stack spacing={2}>
        {oauthError && <Alert severity="warning">{oauthError}</Alert>}
        <EmailPasswordForm
          submitLabel="Entrar"
          autoComplete="current-password"
          isSubmitting={isLoading}
          serverError={error ? errorMessage(error) : undefined}
          onSubmit={(values) => void handleSubmit(values)}
        />
        <Divider>o</Divider>
        <GoogleOAuthButton />
        <Typography variant="body2" textAlign="center">
          ¿Aún no tienes cuenta?{' '}
          <Link component={RouterLink} to="/register">
            Regístrate
          </Link>
        </Typography>
      </Stack>
    </AuthLayout>
  );
}
