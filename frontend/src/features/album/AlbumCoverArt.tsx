import SportsSoccerIcon from '@mui/icons-material/SportsSoccer';
import { Box } from '@mui/material';
import { CardFace } from '@/features/cards/CardFace';
import type { CollectionSummary } from '@/types';
import { publisherStyle } from '@/utils/cardStyle';

const headingFont = '"Barlow Condensed", "Arial Narrow", sans-serif';

interface AlbumCoverArtProps {
  collection: Pick<
    CollectionSummary,
    'name' | 'publisher' | 'season' | 'coverThumbnailUrl' | 'featuredPlayers'
  >;
}

/** Posición de cada cromo del abanico de la portada generada. */
const FAN = [
  { rotate: -11, x: '-58%', y: '6%', z: 1 },
  { rotate: 0, x: '0%', y: '0%', z: 3 },
  { rotate: 11, x: '58%', y: '6%', z: 2 },
];

/** Lomo del libro: franja oscura con un brillo, a la izquierda de la tapa. */
function Spine() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        width: '7%',
        background:
          'linear-gradient(90deg, rgba(0,0,0,0.42) 0, rgba(0,0,0,0.15) 55%, rgba(255,255,255,0.22) 75%, rgba(0,0,0,0.12) 100%)',
        zIndex: 5,
      }}
    />
  );
}

/**
 * Tapa del álbum. Con portada subida se muestra esa foto; sin ella se compone una con
 * los colores de la editorial y los cromos del usuario en abanico.
 */
export function AlbumCoverArt({ collection }: AlbumCoverArtProps) {
  const style = publisherStyle(collection.publisher);
  const players = collection.featuredPlayers.slice(0, FAN.length);
  // Con uno o dos cromos se usan las posiciones centrales del abanico.
  const positions = players.length === 1 ? [FAN[1]] : players.length === 2 ? [FAN[0], FAN[2]] : FAN;

  return (
    <Box
      sx={{
        position: 'relative',
        aspectRatio: '3 / 4',
        overflow: 'hidden',
        borderRadius: '4px 10px 10px 4px',
        containerType: 'inline-size',
        background: style.background,
        color: style.text,
      }}
    >
      {collection.coverThumbnailUrl ? (
        <Box
          component="img"
          src={collection.coverThumbnailUrl}
          alt={`Portada de ${collection.name}`}
          loading="lazy"
          sx={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        <>
          {/* Rayos de fondo, como en las portadas de los álbumes de cromos. */}
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              inset: '-30%',
              background:
                'repeating-conic-gradient(from 0deg at 50% 55%, rgba(255,255,255,0.07) 0deg 8deg, transparent 8deg 16deg)',
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              top: '6%',
              left: '12%',
              right: '6%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontWeight: 800,
              fontSize: '6.5cqi',
              letterSpacing: '0.14em',
            }}
          >
            <Box component="span" sx={{ color: style.accent }}>
              {style.label}
            </Box>
            <Box
              component="span"
              sx={{
                px: '2.5cqi',
                borderRadius: '99px',
                backgroundColor: style.accent,
                color: '#1A1A1A',
                letterSpacing: 0,
                fontFamily: headingFont,
                fontSize: '7cqi',
              }}
            >
              {collection.season}
            </Box>
          </Box>

          <Box sx={{ position: 'absolute', left: '7%', right: 0, top: '18%', height: '50%' }}>
            {players.length ? (
              players.map((player, index) => {
                const position = positions[index] ?? FAN[1];
                return (
                  <Box
                    key={player.playerName}
                    sx={{
                      position: 'absolute',
                      left: '50%',
                      top: 0,
                      width: '38%',
                      zIndex: position?.z,
                      transform: `translateX(-50%) translate(${position?.x}, ${position?.y}) rotate(${position?.rotate}deg)`,
                      borderRadius: '6px',
                      overflow: 'hidden',
                      boxShadow: '0 6px 14px rgba(0,0,0,0.45)',
                    }}
                  >
                    <CardFace
                      playerName={player.playerName}
                      team={player.team}
                      imageUrl={player.imageUrl}
                      publisher={collection.publisher}
                    />
                  </Box>
                );
              })
            ) : (
              <SportsSoccerIcon
                aria-hidden
                sx={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  fontSize: '40cqi',
                  opacity: 0.25,
                }}
              />
            )}
          </Box>

          <Box
            sx={{
              position: 'absolute',
              left: '12%',
              right: '6%',
              bottom: '7%',
              fontFamily: headingFont,
              fontWeight: 700,
              textTransform: 'uppercase',
              lineHeight: 0.95,
              fontSize: collection.name.length > 18 ? '10cqi' : '12.5cqi',
              textShadow: '0 2px 6px rgba(0,0,0,0.45)',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {collection.name}
          </Box>
        </>
      )}
      <Spine />
      {/* Brillo de tapa plastificada. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          zIndex: 6,
          pointerEvents: 'none',
          background:
            'linear-gradient(120deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 38%, rgba(255,255,255,0) 70%, rgba(255,255,255,0.08) 100%)',
        }}
      />
    </Box>
  );
}
