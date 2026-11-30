import { Box, keyframes } from '@mui/material';
import { initials, publisherStyle, teamColors } from '@/utils/cardStyle';
import { photoCredit, usePlayerPhoto } from './usePlayerPhoto';

const headingFont = '"Barlow Condensed", "Arial Narrow", sans-serif';

const pulse = keyframes`
  0%, 100% { opacity: 0.35; }
  50% { opacity: 0.6; }
`;

export interface CardFaceProps {
  playerName: string;
  team: string;
  sequenceNumber?: number | null;
  /** Editorial de la colección: da la marca del cromo. */
  publisher?: string;
  /** Foto propia del cromo. Si existe, se muestra tal cual y no se busca otra. */
  imageUrl?: string | null;
  /** `card`: vertical (5:7) con nombre, como un cromo; `square`: para cuadrículas. */
  shape?: 'card' | 'square';
}

function Silhouette({ playerName, loading }: { playerName: string; loading: boolean }) {
  return (
    <Box
      role="img"
      aria-label={`${playerName}, sin foto`}
      sx={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      <Box
        component="svg"
        viewBox="0 0 100 100"
        aria-hidden
        sx={{
          width: '78%',
          color: '#FFFFFF',
          opacity: 0.45,
          animation: loading ? `${pulse} 1.4s ease-in-out infinite` : 'none',
        }}
      >
        <circle cx="50" cy="34" r="18" fill="currentColor" />
        <path d="M14 100 Q16 60 50 60 Q84 60 86 100 Z" fill="currentColor" />
      </Box>
      <Box
        component="span"
        aria-hidden
        sx={{
          position: 'absolute',
          top: '38%',
          fontFamily: headingFont,
          fontWeight: 700,
          fontSize: '16cqi',
          color: 'rgba(255, 255, 255, 0.85)',
          display: loading ? 'none' : 'block',
        }}
      >
        {initials(playerName)}
      </Box>
    </Box>
  );
}

/**
 * Cara de un cromo. Con foto propia muestra esa foto; sin ella compone un cromo con los
 * colores del equipo y la foto de referencia del jugador (o su silueta si no hay foto).
 */
export function CardFace({
  playerName,
  team,
  sequenceNumber,
  publisher,
  imageUrl,
  shape = 'card',
}: CardFaceProps) {
  const isCard = shape === 'card';
  const { photo, isLoading } = usePlayerPhoto(playerName, team, { skip: Boolean(imageUrl) });

  if (imageUrl) {
    return (
      <Box
        component="img"
        src={imageUrl}
        alt={`Cromo de ${playerName}`}
        loading="lazy"
        sx={{
          display: 'block',
          width: '100%',
          aspectRatio: isCard ? '5 / 7' : '1',
          objectFit: 'cover',
          backgroundColor: '#1D2823',
        }}
      />
    );
  }

  const colors = teamColors(team);
  const brand = publisher ? publisherStyle(publisher) : null;

  return (
    <Box
      className="card-face"
      sx={{
        position: 'relative',
        width: '100%',
        aspectRatio: isCard ? '5 / 7' : '1',
        overflow: 'hidden',
        containerType: 'inline-size',
        color: '#FFFFFF',
        background: `linear-gradient(155deg, ${colors.primary} 0%, ${colors.secondary} 100%)`,
      }}
    >
      {/* Trama diagonal, como el fondo impreso de un cromo. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'repeating-linear-gradient(135deg, rgba(255,255,255,0.07) 0 2px, transparent 2px 11px)',
        }}
      />

      <Box
        sx={{
          position: 'absolute',
          inset: isCard ? '5% 5% 23% 5%' : 0,
          overflow: 'hidden',
          borderRadius: isCard ? '5cqi' : 0,
          border: isCard ? '1.1cqi solid rgba(255, 255, 255, 0.88)' : 'none',
          background:
            'radial-gradient(circle at 50% 28%, rgba(255,255,255,0.28), rgba(0,0,0,0.18) 75%)',
        }}
      >
        {photo ? (
          <Box
            component="img"
            src={photo.url}
            alt={`Foto de ${playerName}`}
            title={photoCredit(photo)}
            loading="lazy"
            sx={{
              display: 'block',
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center 20%',
            }}
          />
        ) : (
          <Silhouette playerName={playerName} loading={isLoading} />
        )}
      </Box>

      {sequenceNumber != null && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            top: isCard ? '2.5%' : '5cqi',
            left: isCard ? '2.5%' : '5cqi',
            minWidth: isCard ? '17cqi' : '22cqi',
            height: isCard ? '17cqi' : '22cqi',
            px: '2cqi',
            borderRadius: '999px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0F172A',
            border: `0.8cqi solid ${brand?.accent ?? '#FFFFFF'}`,
            fontFamily: headingFont,
            fontWeight: 700,
            fontSize: isCard ? '8.5cqi' : '11cqi',
            lineHeight: 1,
            boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
          }}
        >
          {sequenceNumber}
        </Box>
      )}

      {isCard && brand && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            top: '7%',
            right: '8%',
            px: '2cqi',
            borderRadius: '1.5cqi',
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            color: brand.accent,
            fontWeight: 800,
            fontSize: '5cqi',
            letterSpacing: '0.12em',
            lineHeight: 1.6,
          }}
        >
          {brand.label}
        </Box>
      )}

      {isCard && (
        <Box
          sx={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '23%',
            px: '6cqi',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            textAlign: 'left',
            background: 'linear-gradient(180deg, rgba(8,12,24,0.35), rgba(8,12,24,0.88))',
          }}
        >
          <Box
            component="span"
            sx={{
              fontFamily: headingFont,
              fontWeight: 700,
              fontSize: playerName.length > 16 ? '8.5cqi' : '10.5cqi',
              lineHeight: 1.05,
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {playerName}
          </Box>
          <Box
            component="span"
            sx={{
              fontSize: '5.8cqi',
              opacity: 0.85,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {team}
          </Box>
        </Box>
      )}
    </Box>
  );
}
