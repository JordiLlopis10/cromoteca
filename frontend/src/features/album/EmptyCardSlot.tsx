import BookmarkIcon from '@mui/icons-material/Bookmark';
import { Box, ButtonBase, Typography } from '@mui/material';
import type { AlbumSlot } from '@/types';
import { priorityLabels, statusLabels } from '@/utils/format';

interface EmptyCardSlotProps {
  slot: AlbumSlot;
  onSelect: (slot: AlbumSlot) => void;
}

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
        aspectRatio: '1',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 1.5,
        border: '2px dashed',
        borderColor: wish ? 'secondary.dark' : '#CFC4A9',
        backgroundColor: wish ? 'rgba(224, 161, 0, 0.1)' : 'rgba(120, 100, 60, 0.05)',
        transition: 'background-color 100ms ease, border-color 100ms ease',
        '&:hover': { backgroundColor: 'rgba(120, 100, 60, 0.12)' },
      }}
    >
      <Typography
        component="span"
        sx={{
          fontFamily: '"Barlow Condensed", sans-serif',
          fontWeight: 600,
          fontSize: { xs: '1.75rem', sm: '2.5rem' },
          color: '#A69A7E',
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
