import { Divider, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink, Navigate } from 'react-router-dom';
import { useRegisterMutation } from '@/api/api';
import { errorMessage } from '@/api/errors';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { AuthLayout } from './AuthLayout';
import { setCredentials } from './authSlice';
import { EmailPasswordForm, type CredentialsValues } from './EmailPasswordForm';
import { GoogleOAuthButton } from './GoogleOAuthButton';

export default function RegisterPage() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.auth.token);
  const [register, { isLoading, error }] = useRegisterMutation();

  if (token) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (values: CredentialsValues) => {
    const result = await register(values);
    if ('data' in result && result.data) {
      const { token: newToken, user } = result.data;
      dispatch(setCredentials({ token: newToken, user }));
    }
  };

  return (
    <AuthLayout title="Crear cuenta">
      <Stack spacing={2}>
        <EmailPasswordForm
          submitLabel="Crear cuenta"
          autoComplete="new-password"
          isSubmitting={isLoading}
          serverError={error ? errorMessage(error) : undefined}
          onSubmit={(values) => void handleSubmit(values)}
        />
        <Divider>o</Divider>
        <GoogleOAuthButton />
        <Typography variant="body2" textAlign="center">
          ¿Ya tienes cuenta?{' '}
          <Link component={RouterLink} to="/login">
            Inicia sesión
          </Link>
        </Typography>
      </Stack>
    </AuthLayout>
  );
}
