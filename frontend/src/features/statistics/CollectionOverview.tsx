import { Box, LinearProgress, Paper, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { chartColors } from '@/theme';
import type { CollectionStatistics } from '@/types';
import { formatPercentage } from '@/utils/format';

interface CollectionOverviewProps {
  statistics: CollectionStatistics;
}

export function CollectionOverview({ statistics }: CollectionOverviewProps) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
        Completitud por colección
      </Typography>
      {statistics.collectionsByCompletion.length === 0 ? (
        <Typography color="text.secondary">Aún no tienes cromos en ninguna colección.</Typography>
      ) : (
        <Box sx={{ display: 'grid', gap: 2 }}>
          {statistics.collectionsByCompletion.map((collection) => (
            <Box
              key={collection.collectionId}
              component={Link}
              to={`/album?collection=${collection.collectionId}&page=1`}
              sx={{ color: 'inherit', textDecoration: 'none', display: 'block' }}
            >
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 2,
                  mb: 0.5,
                }}
              >
                <Typography variant="body2" noWrap>
                  {collection.collectionName} {collection.season}
                </Typography>
                <Typography variant="body2" sx={{ flexShrink: 0 }}>
                  {collection.ownedCards} de {collection.totalCards} ·{' '}
                  <Box component="span" sx={{ fontWeight: 600 }}>
                    {formatPercentage(collection.completionPercentage)}
                  </Box>
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={collection.completionPercentage}
                aria-label={`${collection.collectionName}: ${collection.completionPercentage} %`}
                sx={{
                  height: 8,
                  backgroundColor: chartColors.seriesTrack,
                  '& .MuiLinearProgress-bar': { backgroundColor: chartColors.series },
                }}
              />
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
}
