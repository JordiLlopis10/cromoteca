import { Button, MenuItem, Stack, TextField } from '@mui/material';
import { useMemo } from 'react';
import { useGetCollectionsQuery } from '@/api/api';
import { acquisitionLabels } from '@/utils/format';

export const MIN_SEARCH_LENGTH = 2;
const MIN_LENGTH_MESSAGE = `Introduce al menos ${MIN_SEARCH_LENGTH} caracteres`;

export interface SearchFormValues {
  playerName: string;
  team: string;
  season: string;
  collectionName: string;
  acquisitionSource: string;
}

export const emptySearchForm: SearchFormValues = {
  playerName: '',
  team: '',
  season: '',
  collectionName: '',
  acquisitionSource: '',
};

export function isTooShort(value: string): boolean {
  const length = value.trim().length;
  return length > 0 && length < MIN_SEARCH_LENGTH;
}

interface SearchFiltersProps {
  value: SearchFormValues;
  onChange: (value: SearchFormValues) => void;
}

export function SearchFilters({ value, onChange }: SearchFiltersProps) {
  const { data: collections = [] } = useGetCollectionsQuery();

  const seasons = useMemo(
    () => [...new Set(collections.map(({ season }) => season))].sort((a, b) => b - a),
    [collections],
  );
  const collectionNames = useMemo(
    () => [...new Set(collections.map(({ name }) => name))].sort(),
    [collections],
  );

  const set = (field: keyof SearchFormValues) => (event: { target: { value: string } }) =>
    onChange({ ...value, [field]: event.target.value });

  return (
    <Stack spacing={2}>
      <TextField
        name="playerName"
        label="Jugador"
        value={value.playerName}
        onChange={set('playerName')}
        error={isTooShort(value.playerName)}
        helperText={isTooShort(value.playerName) ? MIN_LENGTH_MESSAGE : undefined}
      />
      <TextField
        name="team"
        label="Equipo"
        value={value.team}
        onChange={set('team')}
        error={isTooShort(value.team)}
        helperText={isTooShort(value.team) ? MIN_LENGTH_MESSAGE : undefined}
      />
      <TextField
        select
        name="season"
        label="Temporada"
        value={value.season}
        onChange={set('season')}
      >
        <MenuItem value="">Todas</MenuItem>
        {seasons.map((season) => (
          <MenuItem key={season} value={String(season)}>
            {season}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        name="collectionName"
        label="Colección"
        value={value.collectionName}
        onChange={set('collectionName')}
      >
        <MenuItem value="">Todas</MenuItem>
        {collectionNames.map((name) => (
          <MenuItem key={name} value={name}>
            {name}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        name="acquisitionSource"
        label="Fuente de adquisición"
        value={value.acquisitionSource}
        onChange={set('acquisitionSource')}
      >
        <MenuItem value="">Todas</MenuItem>
        <MenuItem value="purchased">{acquisitionLabels.purchased}</MenuItem>
        <MenuItem value="pack_opening">{acquisitionLabels.pack_opening}</MenuItem>
      </TextField>
      <Button color="inherit" onClick={() => onChange(emptySearchForm)}>
        Limpiar filtros
      </Button>
    </Stack>
  );
}
