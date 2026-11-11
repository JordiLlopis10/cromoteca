import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { client } from '@/api/client';
import { useAppDispatch } from '@/app/hooks';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import type { User } from '@/types';
import { setCredentials } from './authSlice';

/** Recibe el token de Google en el fragmento de la URL y abre la sesión. */
export default function OAuthCallbackPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (!token) {
      navigate('/login?error=oauth_failed', { replace: true });
      return;
    }

    client
      .get<{ user: User }>('/auth/session', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => {
        dispatch(setCredentials({ token, user: data.user }));
        navigate('/dashboard', { replace: true });
      })
      .catch(() => navigate('/login?error=oauth_failed', { replace: true }));
  }, [dispatch, navigate]);

  return <LoadingSpinner size="large" fullPage label="Completando el inicio de sesión" />;
}
