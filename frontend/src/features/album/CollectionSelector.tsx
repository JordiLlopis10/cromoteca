import { MenuItem, TextField } from '@mui/material';
import type { CollectionSummary } from '@/types';
import { formatPercentage } from '@/utils/format';

interface CollectionSelectorProps {
  collections: CollectionSummary[];
  value: string;
  onChange: (collectionId: string) => void;
}

export function CollectionSelector({ collections, value, onChange }: CollectionSelectorProps) {
  return (
    <TextField
      select
      name="collection"
      label="Colección"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{ maxWidth: 440 }}
    >
      {collections.map((collection) => (
        <MenuItem key={collection.id} value={collection.id}>
          {collection.name} {collection.season} ·{' '}
          {formatPercentage(collection.completionPercentage)}
        </MenuItem>
      ))}
    </TextField>
  );
}
