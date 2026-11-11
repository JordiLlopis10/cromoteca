import { Dialog, DialogContent, DialogTitle, useMediaQuery, useTheme } from '@mui/material';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { api, CARD_DEPENDENT_TAGS } from '@/api/api';
import { isPersistenceFailure, toApiError } from '@/api/errors';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import type { Card } from '@/types';
import { toCardPayload, type CardFormValues } from './cardFormSchema';
import { CardForm } from './CardForm';
import { createCardRequest, updateCardRequest, uploadCardImage } from './cardRequests';
import { addPendingCard } from './pendingCards';

interface CardFormDialogProps {
  open: boolean;
  /** Si se indica, se edita ese cromo; si no, se crea uno nuevo. */
  card?: Card;
  onClose: () => void;
}

export function CardFormDialog({ open, card, onClose }: CardFormDialogProps) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.id);
  const [progress, setProgress] = useState<number | null>(null);

  const save = async (values: CardFormValues, image: File | null): Promise<Card> => {
    const payload = toCardPayload(values);
    if (!card) {
      return createCardRequest(payload, image, setProgress);
    }
    const updated = await updateCardRequest(card.id, payload);
    return image ? uploadCardImage(card.id, image, setProgress) : updated;
  };

  const handleSubmit = async (values: CardFormValues, image: File | null) => {
    setProgress(image ? 0 : null);
    try {
      const saved = await save(values, image);
      dispatch(api.util.invalidateTags([...CARD_DEPENDENT_TAGS, { type: 'Price', id: saved.id }]));
      toast.success(card ? 'Cromo actualizado' : 'Cromo añadido a tu colección');
      onClose();
    } catch (error) {
      const apiError = toApiError(error);
      // Con imagen y fallo de red el formulario sigue abierto para reintentar sin perderla;
      // si es la base de datos la que falla, los datos se guardan aquí hasta que vuelva.
      const keepForLater =
        !card &&
        userId !== undefined &&
        isPersistenceFailure(apiError) &&
        (!image || apiError.category === 'DATABASE_ERROR');

      if (!keepForLater) throw apiError;

      addPendingCard(userId, toCardPayload(values), Boolean(image));
      toast.warning('No se ha podido guardar el cromo. Sus datos se conservan en este navegador.');
      onClose();
    } finally {
      setProgress(null);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle component="h2" variant="h2">
        {card ? 'Editar cromo' : 'Añadir cromo'}
      </DialogTitle>
      <DialogContent sx={{ '&&': { pt: 1 } }}>
        <CardForm
          mode={card ? 'edit' : 'create'}
          initialData={card}
          uploadProgress={progress}
          onSubmit={handleSubmit}
          onCancel={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}
