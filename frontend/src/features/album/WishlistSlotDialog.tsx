import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from '@mui/material';
import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  useAddToWishlistMutation,
  useRemoveFromWishlistMutation,
  useUpdateWishlistItemMutation,
} from '@/api/api';
import { errorMessage } from '@/api/errors';
import type { AlbumSlot, CollectionSummary, WishlistPriority, WishlistStatus } from '@/types';
import { priorityLabels, statusLabels } from '@/utils/format';

interface WishlistSlotDialogProps {
  slot: AlbumSlot;
  collection: CollectionSummary;
  onClose: () => void;
}

export function WishlistSlotDialog({ slot, collection, onClose }: WishlistSlotDialogProps) {
  const entry = slot.wishlistEntry;
  const [status, setStatus] = useState<WishlistStatus>(entry?.status ?? 'wanted');
  const [priority, setPriority] = useState<WishlistPriority>(entry?.priority ?? 'medium');
  const [problem, setProblem] = useState<string | null>(null);

  const [addToWishlist, addState] = useAddToWishlistMutation();
  const [updateItem, updateState] = useUpdateWishlistItemMutation();
  const [removeItem, removeState] = useRemoveFromWishlistMutation();
  const isBusy = addState.isLoading || updateState.isLoading || removeState.isLoading;

  const handleSave = async () => {
    const result = entry
      ? await updateItem({ id: entry.id, status, priority })
      : await addToWishlist({
          collectionId: collection.id,
          sequenceNumber: slot.sequenceNumber,
          status,
          priority,
        });

    if ('error' in result) {
      setProblem(errorMessage(result.error));
      return;
    }
    toast.success(
      `Cromo ${slot.sequenceNumber} marcado como ${statusLabels[status].toLowerCase()}`,
    );
    onClose();
  };

  const handleRemove = async () => {
    if (!entry) return;
    const result = await removeItem(entry.id);
    if ('error' in result) {
      setProblem(errorMessage(result.error));
      return;
    }
    toast.success('Cromo quitado de la lista de deseos');
    onClose();
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>
        Cromo {slot.sequenceNumber} de {collection.name}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {problem && <Alert severity="error">{problem}</Alert>}
          <FormControl>
            <FormLabel id="wishlist-status">Marcar como</FormLabel>
            <RadioGroup
              row
              aria-labelledby="wishlist-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as WishlistStatus)}
            >
              <FormControlLabel value="wanted" control={<Radio />} label={statusLabels.wanted} />
              <FormControlLabel value="needed" control={<Radio />} label={statusLabels.needed} />
            </RadioGroup>
          </FormControl>
          <TextField
            select
            name="priority"
            label="Prioridad"
            value={priority}
            onChange={(event) => setPriority(event.target.value as WishlistPriority)}
          >
            {(['low', 'medium', 'high'] as const).map((value) => (
              <MenuItem key={value} value={value}>
                {priorityLabels[value]}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        {entry && (
          <Button color="error" disabled={isBusy} onClick={() => void handleRemove()}>
            Quitar
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="contained" disabled={isBusy} onClick={() => void handleSave()}>
          {entry ? 'Guardar' : 'Añadir a la lista'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
