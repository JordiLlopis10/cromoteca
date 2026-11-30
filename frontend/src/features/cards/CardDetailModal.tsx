import CloseIcon from '@mui/icons-material/Close';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { lazy, Suspense, useState } from 'react';
import { toast } from 'react-toastify';
import { useDeleteCardMutation, useGetPricesQuery } from '@/api/api';
import { errorMessage } from '@/api/errors';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import type { Card } from '@/types';
import { acquisitionLabels, cardCost, formatMoney } from '@/utils/format';
import { CardFace } from './CardFace';
import { PriceInformation } from './PriceInformation';
import { photoCredit, usePlayerPhoto } from './usePlayerPhoto';

// Recharts es la dependencia más pesada: solo se descarga al abrir la ficha de un cromo.
const MarketHistory = lazy(() => import('./MarketHistory'));

interface CardDetailModalProps {
  card: Card;
  onClose: () => void;
  onEdit: (card: Card) => void;
}

/** Las licencias libres piden citar al autor; y conviene dejar claro que no es tu cromo. */
function ReferencePhotoNote({ playerName, team }: { playerName: string; team: string }) {
  const { photo } = usePlayerPhoto(playerName, team);
  return (
    <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
      {photo ? (
        <>
          Foto de referencia del jugador, no de tu cromo.{' '}
          {photo.sourceUrl ? (
            <Link href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">
              {photoCredit(photo)}
            </Link>
          ) : (
            photoCredit(photo)
          )}
          , vía Wikimedia Commons.
        </>
      ) : (
        'Este cromo no tiene foto.'
      )}{' '}
      Puedes subir la foto de tu cromo desde «Editar».
    </Typography>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" display="block">
        {label}
      </Typography>
      <Typography>{value}</Typography>
    </Box>
  );
}

export function CardDetailModal({ card, onClose, onEdit }: CardDetailModalProps) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteCard, { isLoading: isDeleting }] = useDeleteCardMutation();
  // El historial se actualiza al consultar los precios: se pide cuando estos ya han llegado.
  const { isFetching: isFetchingPrices } = useGetPricesQuery(card.id);

  const handleDelete = async () => {
    const result = await deleteCard(card.id);
    if ('error' in result) {
      toast.error(errorMessage(result.error));
      return;
    }
    toast.success('Cromo eliminado');
    onClose();
  };

  const costLabel = card.acquisitionSource === 'purchased' ? 'Precio de compra' : 'Coste del sobre';

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" fullScreen={fullScreen}>
      <DialogTitle
        component="h2"
        variant="h2"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        {card.playerName}
        <IconButton aria-label="Cerrar" onClick={onClose} edge="end">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '260px minmax(0, 1fr)' },
          }}
        >
          <Box sx={{ alignSelf: 'start', maxWidth: 320, width: '100%', mx: 'auto' }}>
            <Box
              sx={{
                borderRadius: 2,
                overflow: 'hidden',
                boxShadow: '0 6px 18px rgba(20, 20, 10, 0.25)',
              }}
            >
              {card.optimizedUrl ? (
                <Box
                  component="img"
                  src={card.optimizedUrl}
                  alt={`Cromo de ${card.playerName}`}
                  sx={{ display: 'block', width: '100%', height: 'auto' }}
                />
              ) : (
                <CardFace
                  playerName={card.playerName}
                  team={card.team}
                  sequenceNumber={card.sequenceNumber}
                />
              )}
            </Box>
            {!card.optimizedUrl && (
              <ReferencePhotoNote playerName={card.playerName} team={card.team} />
            )}
          </Box>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              alignContent: 'start',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            }}
          >
            <Detail label="Equipo" value={card.team} />
            <Detail label="Temporada" value={String(card.season)} />
            <Detail label="Colección" value={card.collectionName} />
            <Detail
              label="Número"
              value={card.sequenceNumber === null ? 'Sin número' : `#${card.sequenceNumber}`}
            />
            <Detail
              label="Fuente de adquisición"
              value={acquisitionLabels[card.acquisitionSource]}
            />
            <Detail
              label={costLabel}
              value={
                cardCost(card) > 0 ? formatMoney(cardCost(card), card.currency) : 'No indicado'
              }
            />
          </Box>
        </Box>

        <Divider sx={{ my: 3 }} />
        <Typography variant="h2" component="h3" gutterBottom>
          Precio de mercado
        </Typography>
        <PriceInformation cardId={card.id} />

        <Divider sx={{ my: 3 }} />
        <Typography variant="h2" component="h3" gutterBottom>
          Precio medio diario, últimos 30 días
        </Typography>
        <Suspense fallback={<LoadingSpinner label="Cargando el historial de precios" />}>
          <MarketHistory cardId={card.id} skip={isFetchingPrices} />
        </Suspense>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'space-between', px: 3 }}>
        <Button color="error" onClick={() => setConfirmingDelete(true)}>
          Eliminar
        </Button>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button color="inherit" onClick={onClose}>
            Cerrar
          </Button>
          <Button variant="contained" onClick={() => onEdit(card)}>
            Editar
          </Button>
        </Box>
      </DialogActions>

      <Dialog open={confirmingDelete} onClose={() => setConfirmingDelete(false)}>
        <DialogTitle>¿Eliminar este cromo?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {card.playerName} ({card.collectionName}) y su imagen se borrarán definitivamente.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirmingDelete(false)}>
            Cancelar
          </Button>
          <Button color="error" disabled={isDeleting} onClick={() => void handleDelete()}>
            Eliminar
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
