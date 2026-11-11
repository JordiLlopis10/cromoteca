import { createTheme } from '@mui/material/styles';

/** Colores de los gráficos, validados contra la superficie `paper`. */
export const chartColors = {
  series: '#0B7F58',
  seriesTrack: '#D5EBE2',
  grid: '#EBE5D8',
  axis: '#6A6F63',
  surface: '#FFFDF8',
};

const headingFont = '"Barlow Condensed", "Arial Narrow", sans-serif';

/** Tamaño mínimo de los controles táctiles en móvil. */
const TOUCH_TARGET = 44;

export const theme = createTheme({
  breakpoints: {
    // móvil < 768, tableta 768-1023, escritorio >= 1024 (Req 9.9-9.11)
    values: { xs: 0, sm: 768, md: 1024, lg: 1280, xl: 1536 },
  },
  palette: {
    mode: 'light',
    primary: { main: '#0F5B45', dark: '#0A3D2E', light: '#2F8A6C', contrastText: '#FFFFFF' },
    secondary: { main: '#E0A100', dark: '#B07E00', contrastText: '#1F1A0E' },
    background: { default: '#F4EEE1', paper: '#FFFDF8' },
    text: { primary: '#1D2823', secondary: '#55615A' },
    divider: '#E3DBC9',
    error: { main: '#B3261E' },
    warning: { main: '#A15C00' },
    success: { main: '#0B7F58' },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Inter Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
    h1: { fontFamily: headingFont, fontWeight: 700, fontSize: '2.5rem', lineHeight: 1.1 },
    h2: { fontFamily: headingFont, fontWeight: 700, fontSize: '1.75rem', lineHeight: 1.15 },
    h3: { fontFamily: headingFont, fontWeight: 600, fontSize: '1.375rem', lineHeight: 1.2 },
    button: { textTransform: 'none', fontWeight: 600 },
    overline: { fontWeight: 600, letterSpacing: '0.06em' },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 44, transition: 'background-color 80ms ease, transform 80ms ease' },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { minWidth: TOUCH_TARGET, minHeight: TOUCH_TARGET } },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: ({ theme: currentTheme }) => ({
          [currentTheme.breakpoints.down('sm')]: {
            minWidth: TOUCH_TARGET,
            minHeight: TOUCH_TARGET,
          },
        }),
      },
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: ({ theme: currentTheme }) => ({
          [currentTheme.breakpoints.down('sm')]: {
            minWidth: TOUCH_TARGET,
            height: TOUCH_TARGET,
          },
        }),
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: ({ theme: currentTheme }) => ({
          [currentTheme.breakpoints.down('sm')]: { minHeight: TOUCH_TARGET },
        }),
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
    },
    MuiCard: {
      styleOverrides: {
        root: ({ theme: currentTheme }) => ({
          border: `1px solid ${currentTheme.palette.divider}`,
        }),
      },
    },
    MuiTextField: {
      defaultProps: { fullWidth: true },
    },
    MuiLinearProgress: {
      styleOverrides: { root: { borderRadius: 4 } },
    },
  },
});
