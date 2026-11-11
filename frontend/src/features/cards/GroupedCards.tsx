import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';
import { useGetGroupedCardsQuery } from '@/api/api';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import type { Card, GroupingCategory } from '@/types';
import { CardGrid } from './CardGrid';

interface GroupedCardsProps {
  category: GroupingCategory;
  onSelect: (card: Card) => void;
}

export function GroupedCards({ category, onSelect }: GroupedCardsProps) {
  const { data: groups, error, isLoading, refetch } = useGetGroupedCardsQuery(category);

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!groups || groups.length === 0) {
    return <EmptyState title="Aún no tienes cromos" />;
  }

  return (
    <Box>
      {groups.map((group, index) => (
        <Accordion
          key={group.key}
          disableGutters
          variant="outlined"
          defaultExpanded={index === 0 && group.count > 0}
          disabled={group.count === 0}
          slotProps={{ transition: { unmountOnExit: true } }}
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="h3" component="h2" sx={{ flexGrow: 1 }}>
              {group.label}
            </Typography>
            <Typography color="text.secondary" sx={{ mr: 1, alignSelf: 'center' }}>
              {group.count === 1 ? '1 cromo' : `${group.count} cromos`}
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <CardGrid cards={group.cards} onSelect={onSelect} />
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  );
}
