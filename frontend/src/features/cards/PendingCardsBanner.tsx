import { Alert, Button } from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { api, CARD_DEPENDENT_TAGS } from '@/api/api';
import { isPersistenceFailure, toApiError } from '@/api/errors';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { createCardRequest } from './cardRequests';
import { removePendingCard, usePendingCards } from './pendingCards';

export function PendingCardsBanner() {
  const userId = useAppSelector((state) => state.auth.user?.id);
  const pending = usePendingCards(userId);
  const dispatch = useAppDispatch();
  const [isSyncing, setIsSyncing] = useState(false);

  const pendingRef = useRef(pending);
  pendingRef.current = pending;

  const sync = useCallback(async () => {
    if (!userId || pendingRef.current.length === 0) return;
    setIsSyncing(true);

    let saved = 0;
    for (const card of pendingRef.current) {
      try {
        await createCardRequest(card.payload);
        removePendingCard(userId, card.id);
        saved += 1;
        if (card.hadImage) {
          toast.info(`Vuelve a añadir la imagen de ${card.payload.playerName}.`);
        }
      } catch (error) {
        const apiError = toApiError(error);
        if (isPersistenceFailure(apiError)) break;
        // Lo rechazan los datos, no la conexión: reintentar no lo arreglaría.
        removePendingCard(userId, card.id);
        toast.error(`${card.payload.playerName}: ${apiError.message}`);
      }
    }

    if (saved > 0) {
      dispatch(api.util.invalidateTags([...CARD_DEPENDENT_TAGS]));
      toast.success(
        saved === 1 ? 'Cromo pendiente guardado' : `${saved} cromos pendientes guardados`,
      );
    }
    setIsSyncing(false);
  }, [dispatch, userId]);

  useEffect(() => {
    void sync();
    const handleOnline = () => void sync();
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [sync]);

  if (pending.length === 0) return null;

  return (
    <Alert
      severity="warning"
      sx={{ mb: 2 }}
      action={
        <Button color="inherit" size="small" disabled={isSyncing} onClick={() => void sync()}>
          Reintentar
        </Button>
      }
    >
      {pending.length === 1
        ? 'Hay 1 cromo pendiente de guardar. Sus datos están a salvo en este navegador.'
        : `Hay ${pending.length} cromos pendientes de guardar. Sus datos están a salvo en este navegador.`}
    </Alert>
  );
}
