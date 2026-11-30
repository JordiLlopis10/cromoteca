import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, Button, Typography } from '@mui/material';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** En la vista de doble página se ven dos páginas a la vez y se avanza de dos en dos. */
  pagesShown?: 1 | 2;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  pagesShown = 1,
}: PaginationProps) {
  const lastShown = Math.min(currentPage + pagesShown - 1, totalPages);
  const label =
    lastShown > currentPage
      ? `Páginas ${currentPage}–${lastShown} de ${totalPages}`
      : `Página ${currentPage} de ${totalPages}`;

  return (
    <Box
      component="nav"
      aria-label="Páginas del álbum"
      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
    >
      <Button
        startIcon={<ChevronLeftIcon />}
        disabled={currentPage <= 1}
        onClick={() => onPageChange(Math.max(1, currentPage - pagesShown))}
      >
        Anterior
      </Button>
      <Typography className="page-indicator" color="text.secondary">
        {label}
      </Typography>
      <Button
        endIcon={<ChevronRightIcon />}
        disabled={lastShown >= totalPages}
        onClick={() => onPageChange(currentPage + pagesShown)}
      >
        Siguiente
      </Button>
    </Box>
  );
}
