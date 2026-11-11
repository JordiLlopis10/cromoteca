import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import type { WishlistPriority } from '@/types';
import { priorityLabels } from '@/utils/format';

export type PriorityFilter = WishlistPriority | 'all';

interface WishlistFiltersProps {
  value: PriorityFilter;
  onChange: (value: PriorityFilter) => void;
}

export function WishlistFilters({ value, onChange }: WishlistFiltersProps) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      color="primary"
      value={value}
      aria-label="Filtrar por prioridad"
      onChange={(_event, newValue: PriorityFilter | null) => {
        if (newValue) onChange(newValue);
      }}
    >
      <ToggleButton value="all">Todas</ToggleButton>
      <ToggleButton value="high">{priorityLabels.high}</ToggleButton>
      <ToggleButton value="medium">{priorityLabels.medium}</ToggleButton>
      <ToggleButton value="low">{priorityLabels.low}</ToggleButton>
    </ToggleButtonGroup>
  );
}
