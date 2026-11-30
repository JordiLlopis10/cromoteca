import BookmarkIcon from '@mui/icons-material/Bookmark';
import { Box, ButtonBase, Typography } from '@mui/material';
import type { AlbumSlot } from '@/types';
import { priorityLabels, statusLabels } from '@/utils/format';

interface EmptyCardSlotProps {
  slot: AlbumSlot;
  onSelect: (slot: AlbumSlot) => void;
}

/** Hueco del álbum con la forma de un cromo, a la espera de pegarlo. */
export function EmptyCardSlot({ slot, onSelect }: EmptyCardSlotProps) {
  const wish = slot.wishlistEntry;
  const description = wish
    ? `${statusLabels[wish.status]}, prioridad ${priorityLabels[wish.priority].toLowerCase()}`
    : 'sin cromo';

  return (
    <ButtonBase
      className={`album-slot empty${wish ? ' wishlisted' : ''}`}
      focusRipple
      aria-label={`Ranura ${slot.sequenceNumber}: ${description}`}
      onClick={() => onSelect(slot)}
      sx={{
        position: 'relative',
        width: '100%',
        aspectRatio: '5 / 7',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 1.5,
        border: '2px dashed',
        borderColor: wish ? 'secondary.dark' : '#C9BC9C',
        backgroundColor: wish ? 'rgba(224, 161, 0, 0.12)' : 'rgba(120, 100, 60, 0.06)',
        // Hueco ligeramente hundido en el papel.
        boxShadow: 'inset 0 2px 6px rgba(90, 70, 30, 0.12)',
        transition: 'background-color 100ms ease, border-color 100ms ease',
        '&:hover': { backgroundColor: 'rgba(120, 100, 60, 0.13)', borderColor: '#A8976F' },
        '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'secondary.main' },
      }}
    >
      <Typography
        component="span"
        sx={{
          fontFamily: '"Barlow Condensed", sans-serif',
          fontWeight: 600,
          fontSize: { xs: '1.75rem', sm: '2.25rem' },
          lineHeight: 1,
          // Más de 4,5:1 sobre el papel del álbum, también en las ranuras marcadas (WCAG AA).
          color: '#6E6145',
        }}
      >
        {slot.sequenceNumber}
      </Typography>
      {wish && (
        <Box
          sx={{
            position: 'absolute',
            top: 4,
            right: 4,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.25,
            color: 'text.primary',
          }}
        >
          <BookmarkIcon sx={{ fontSize: 16, color: 'secondary.dark' }} />
          <Typography variant="caption" sx={{ display: { xs: 'none', sm: 'inline' } }}>
            {statusLabels[wish.status]}
          </Typography>
        </Box>
      )}
    </ButtonBase>
  );
}
