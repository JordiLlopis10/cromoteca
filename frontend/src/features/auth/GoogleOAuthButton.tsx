import GoogleIcon from '@mui/icons-material/Google';
import { Button } from '@mui/material';
import { API_BASE_URL } from '@/api/client';

export function GoogleOAuthButton() {
  return (
    <Button
      component="a"
      href={`${API_BASE_URL}/auth/google`}
      variant="outlined"
      size="large"
      fullWidth
      startIcon={<GoogleIcon />}
    >
      Continuar con Google
    </Button>
  );
}
