import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useGetCollectionsQuery } from '@/api/api';
import { isApiError } from '@/api/errors';
import type { Card, CollectionSummary } from '@/types';
import {
  buildCardSchema,
  emptyFormValues,
  findCollection,
  toFormValues,
  type CardFormValues,
} from './cardFormSchema';
import { ImageUpload } from './ImageUpload';

const CURRENCIES = ['EUR', 'USD', 'GBP'];
const NO_COLLECTIONS: CollectionSummary[] = [];

interface CardFormProps {
  mode: 'create' | 'edit';
  initialData?: Card;
  uploadProgress?: number | null;
  onSubmit: (values: CardFormValues, image: File | null) => Promise<void>;
  onCancel: () => void;
}

export function CardForm({
  mode,
  initialData,
  uploadProgress = null,
  onSubmit,
  onCancel,
}: CardFormProps) {
  const { data: collections = NO_COLLECTIONS } = useGetCollectionsQuery();
  const schema = useMemo(() => buildCardSchema(collections), [collections]);

  const {
    control,
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CardFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialData ? toFormValues(initialData) : emptyFormValues(),
  });

  const [image, setImage] = useState<File | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const [collectionName, season, acquisitionSource] = watch([
    'collectionName',
    'season',
    'acquisitionSource',
  ]);
  const isNewCollection =
    collectionName.trim() !== '' && !findCollection(collections, collectionName, season);
  const collectionNames = useMemo(
    () => [...new Set(collections.map((collection) => collection.name))],
    [collections],
  );

  const submit = async (values: CardFormValues) => {
    setServerError(null);
    try {
      await onSubmit(values, image);
    } catch (error) {
      if (!isApiError(error)) throw error;
      setServerError(error.message);
      for (const [field, message] of Object.entries(error.details ?? {})) {
        if (field in values) {
          setError(field as keyof CardFormValues, { message });
        }
      }
    }
  };

  const field = (name: keyof CardFormValues) => ({
    error: Boolean(errors[name]),
    helperText: errors[name]?.message,
  });

  return (
    <Stack
      component="form"
      noValidate
      spacing={2}
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      {serverError && <Alert severity="error">{serverError}</Alert>}

      <ImageUpload
        value={image}
        currentImageUrl={initialData?.thumbnailUrl}
        progress={uploadProgress}
        onChange={setImage}
      />

      <TextField {...register('playerName')} label="Jugador" {...field('playerName')} />

      <Box sx={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 2 }}>
        <TextField {...register('team')} label="Equipo" {...field('team')} />
        <TextField
          {...register('season')}
          label="Temporada"
          inputMode="numeric"
          {...field('season')}
        />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 2 }}>
        <Controller
          name="collectionName"
          control={control}
          render={({ field: { value, onChange, onBlur } }) => (
            <Autocomplete
              freeSolo
              options={collectionNames}
              value={value}
              onInputChange={(_event, newValue) => onChange(newValue)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  name="collectionName"
                  label="Colección"
                  onBlur={onBlur}
                  {...field('collectionName')}
                />
              )}
            />
          )}
        />
        <TextField
          {...register('sequenceNumber')}
          label="Número"
          inputMode="numeric"
          {...field('sequenceNumber')}
        />
      </Box>

      {isNewCollection && (
        <Stack spacing={1}>
          <Typography variant="body2" color="text.secondary">
            Esta colección es nueva: indica sus datos para poder mostrarla como álbum.
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <Controller
              name="publisher"
              control={control}
              render={({ field: { value, onChange } }) => (
                <TextField
                  select
                  name="publisher"
                  label="Editorial"
                  value={value}
                  onChange={onChange}
                  {...field('publisher')}
                >
                  <MenuItem value="Panini">Panini</MenuItem>
                  <MenuItem value="Topps">Topps</MenuItem>
                </TextField>
              )}
            />
            <TextField
              {...register('totalSequenceNumbers')}
              label="Total de cromos"
              inputMode="numeric"
              {...field('totalSequenceNumbers')}
            />
          </Box>
        </Stack>
      )}

      <Controller
        name="acquisitionSource"
        control={control}
        render={({ field: { value, onChange } }) => (
          <ToggleButtonGroup
            exclusive
            fullWidth
            color="primary"
            value={value}
            aria-label="Fuente de adquisición"
            onChange={(_event, newValue: string | null) => {
              if (newValue) onChange(newValue);
            }}
          >
            <ToggleButton value="pack_opening">Apertura de sobre</ToggleButton>
            <ToggleButton value="purchased">Comprado</ToggleButton>
          </ToggleButtonGroup>
        )}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 2 }}>
        {acquisitionSource === 'purchased' ? (
          <TextField
            {...register('purchasePrice')}
            label="Precio de compra"
            inputMode="decimal"
            {...field('purchasePrice')}
          />
        ) : (
          <TextField
            {...register('packCost')}
            label="Coste del sobre (opcional)"
            inputMode="decimal"
            {...field('packCost')}
          />
        )}
        <Controller
          name="currency"
          control={control}
          render={({ field: { value, onChange } }) => (
            <TextField select name="currency" label="Moneda" value={value} onChange={onChange}>
              {CURRENCIES.map((currency) => (
                <MenuItem key={currency} value={currency}>
                  {currency}
                </MenuItem>
              ))}
            </TextField>
          )}
        />
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        <Button color="inherit" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting
            ? 'Guardando…'
            : serverError
              ? 'Reintentar'
              : mode === 'create'
                ? 'Añadir cromo'
                : 'Guardar cambios'}
        </Button>
      </Box>
    </Stack>
  );
}
