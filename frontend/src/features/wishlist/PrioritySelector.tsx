import { MenuItem, TextField } from '@mui/material';
import { toast } from 'react-toastify';
import { useUpdateWishlistItemMutation } from '@/api/api';
import { errorMessage } from '@/api/errors';
import type { WishlistItem, WishlistPriority } from '@/types';
import { priorityLabels } from '@/utils/format';

interface PrioritySelectorProps {
  item: WishlistItem;
}

export function PrioritySelector({ item }: PrioritySelectorProps) {
  const [updateItem, { isLoading }] = useUpdateWishlistItemMutation();

  const handleChange = async (priority: WishlistPriority) => {
    const result = await updateItem({ id: item.id, priority });
    if ('error' in result) {
      toast.error(errorMessage(result.error));
    }
  };

  return (
    <TextField
      select
      size="small"
      label="Prioridad"
      value={item.priority}
      disabled={isLoading}
      onChange={(event) => void handleChange(event.target.value as WishlistPriority)}
    >
      {(['low', 'medium', 'high'] as const).map((priority) => (
        <MenuItem key={priority} value={priority}>
          {priorityLabels[priority]}
        </MenuItem>
      ))}
    </TextField>
  );
}
