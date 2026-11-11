import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

const credentialsSchema = z.object({
  email: z.email('Introduce un email válido'),
  password: z
    .string()
    .min(8, 'La contraseña debe tener entre 8 y 128 caracteres')
    .max(128, 'La contraseña debe tener entre 8 y 128 caracteres'),
});

export type CredentialsValues = z.infer<typeof credentialsSchema>;

interface EmailPasswordFormProps {
  submitLabel: string;
  autoComplete: 'current-password' | 'new-password';
  isSubmitting: boolean;
  serverError?: string;
  onSubmit: (values: CredentialsValues) => void;
}

export function EmailPasswordForm({
  submitLabel,
  autoComplete,
  isSubmitting,
  serverError,
  onSubmit,
}: EmailPasswordFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CredentialsValues>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: '', password: '' },
  });

  return (
    <Stack
      component="form"
      noValidate
      spacing={2}
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
    >
      {serverError && <Alert severity="error">{serverError}</Alert>}
      <TextField
        {...register('email')}
        label="Email"
        type="email"
        autoComplete="email"
        error={Boolean(errors.email)}
        helperText={errors.email?.message}
      />
      <TextField
        {...register('password')}
        label="Contraseña"
        type="password"
        autoComplete={autoComplete}
        error={Boolean(errors.password)}
        helperText={errors.password?.message}
      />
      <Button type="submit" variant="contained" size="large" disabled={isSubmitting}>
        {isSubmitting ? 'Un momento…' : submitLabel}
      </Button>
    </Stack>
  );
}
