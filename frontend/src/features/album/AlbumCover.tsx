import MoreVertIcon from '@mui/icons-material/MoreVert';
import {
  Box,
  ButtonBase,
  CircularProgress,
  IconButton,
  LinearProgress,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import { useRef, useState, type ChangeEvent } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useRemoveCollectionCoverMutation, useSetCollectionCoverMutation } from '@/api/api';
import { errorMessage } from '@/api/errors';
import { chartColors } from '@/theme';
import type { CollectionSummary } from '@/types';
import { formatPercentage } from '@/utils/format';
import { AlbumCoverArt } from './AlbumCoverArt';

const MAX_COVER_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface AlbumCoverProps {
  collection: CollectionSummary;
}

/** Opciones de la portada: subir una foto del álbum real o volver a la generada. */
function CoverMenu({ collection }: AlbumCoverProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [setCover, { isLoading: uploading }] = useSetCollectionCoverMutation();
  const [removeCover, { isLoading: removing }] = useRemoveCollectionCoverMutation();

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const image = event.target.files?.[0];
    event.target.value = '';
    if (!image) return;
    if (!ACCEPTED_TYPES.includes(image.type)) {
      toast.error('Formato no compatible. Formatos admitidos: JPEG, PNG y WEBP');
      return;
    }
    if (image.size > MAX_COVER_BYTES) {
      toast.error('La imagen supera el límite de 10 MB');
      return;
    }
    const result = await setCover({ collectionId: collection.id, image });
    if ('error' in result) {
      toast.error(errorMessage(result.error));
      return;
    }
    toast.success('Portada actualizada');
  };

  const handleRemove = async () => {
    setAnchor(null);
    const result = await removeCover(collection.id);
    if ('error' in result) {
      toast.error(errorMessage(result.error));
      return;
    }
    toast.success('Se ha quitado la portada');
  };

  return (
    <>
      <IconButton
        aria-label={`Opciones de la portada de ${collection.name}`}
        aria-busy={uploading || removing}
        disabled={uploading || removing}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ flexShrink: 0, mr: -1, mt: -0.5 }}
      >
        {uploading || removing ? (
          <CircularProgress size={20} aria-label="Guardando la portada" />
        ) : (
          <MoreVertIcon />
        )}
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            input.current?.click();
          }}
        >
          <ListItemText
            primary={collection.coverUrl ? 'Cambiar la portada' : 'Subir una portada'}
            secondary="Una foto de la tapa de tu álbum"
          />
        </MenuItem>
        {collection.coverUrl && (
          <MenuItem onClick={() => void handleRemove()}>
            <ListItemText primary="Quitar la portada" secondary="Vuelve a la portada generada" />
          </MenuItem>
        )}
      </Menu>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        hidden
        aria-label={`Portada de ${collection.name}`}
        onChange={(event) => void handleFile(event)}
      />
    </>
  );
}

/** Un álbum de la estantería: la tapa abre el álbum y debajo va el progreso. */
export function AlbumCover({ collection }: AlbumCoverProps) {
  const started = collection.ownedCards > 0;

  return (
    <Box className="album-cover" component="article" sx={{ minWidth: 0 }}>
      <ButtonBase
        component={RouterLink}
        to={`/album/${collection.id}`}
        focusRipple
        aria-label={`Abrir el álbum ${collection.name} ${collection.season}`}
        sx={{
          display: 'block',
          width: '100%',
          borderRadius: '4px 10px 10px 4px',
          boxShadow: started
            ? '0 2px 4px rgba(30, 25, 10, 0.25), 0 12px 24px rgba(30, 25, 10, 0.22)'
            : '0 2px 4px rgba(30, 25, 10, 0.18)',
          filter: started ? 'none' : 'saturate(0.55)',
          transition: 'transform 160ms ease, box-shadow 160ms ease, filter 160ms ease',
          '&:hover': {
            transform: 'translateY(-4px)',
            filter: 'none',
            boxShadow: '0 4px 8px rgba(30, 25, 10, 0.25), 0 18px 32px rgba(30, 25, 10, 0.28)',
          },
          '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'secondary.main' },
        }}
      >
        <AlbumCoverArt collection={collection} />
      </ButtonBase>

      <Box sx={{ mt: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="h3" component="h3" noWrap title={collection.name}>
              {collection.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {collection.publisher} · {collection.season}
            </Typography>
          </Box>
          <CoverMenu collection={collection} />
        </Box>
        <LinearProgress
          variant="determinate"
          value={collection.completionPercentage}
          aria-label={`${collection.name}: completado al ${collection.completionPercentage} %`}
          sx={{
            mt: 1,
            height: 6,
            backgroundColor: chartColors.seriesTrack,
            '& .MuiLinearProgress-bar': { backgroundColor: chartColors.series },
          }}
        />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
          <Typography variant="caption" color="text.secondary">
            {collection.ownedCards} de {collection.totalCards}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>
            {formatPercentage(collection.completionPercentage)}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
