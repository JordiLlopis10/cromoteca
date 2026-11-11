import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import {
  AppBar,
  Box,
  Button,
  Container,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Toolbar,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { api, useLogoutMutation } from '@/api/api';
import { useAppDispatch } from '@/app/hooks';
import { clearCredentials } from '@/features/auth/authSlice';
import { Logo } from './Logo';

const LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/cards', label: 'Cromos' },
  { to: '/search', label: 'Buscar' },
  { to: '/album', label: 'Álbum' },
  { to: '/wishlist', label: 'Wishlist' },
  { to: '/statistics', label: 'Estadísticas' },
  { to: '/export', label: 'Exportar' },
];

const activeLink = { '&.active': { backgroundColor: 'rgba(255, 255, 255, 0.16)' } };

export function Navbar() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(theme.breakpoints.between('sm', 'md'));
  const [menuOpen, setMenuOpen] = useState(false);
  const [logout, { isLoading }] = useLogoutMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleLogout = async () => {
    // Aunque falle la llamada, en este navegador la sesión se cierra igualmente.
    await logout();
    dispatch(clearCredentials());
    dispatch(api.util.resetApiState());
    navigate('/login');
  };

  return (
    <AppBar position="sticky" sx={{ backgroundColor: 'primary.dark' }}>
      <Container maxWidth="xl" disableGutters={isTablet}>
        <Toolbar disableGutters={!isTablet} sx={{ gap: 1 }}>
          {isMobile && (
            <IconButton
              color="inherit"
              edge="start"
              aria-label="Abrir menú"
              onClick={() => setMenuOpen(true)}
            >
              <MenuIcon />
            </IconButton>
          )}
          <Box component={NavLink} to="/dashboard" sx={{ textDecoration: 'none', mr: 1 }}>
            <Logo light />
          </Box>

          {!isMobile && (
            <Box component="nav" sx={{ display: 'flex', gap: isTablet ? 0 : 0.5, flexGrow: 1 }}>
              {LINKS.map(({ to, label }) => (
                <Button
                  key={to}
                  component={NavLink}
                  to={to}
                  color="inherit"
                  size={isTablet ? 'small' : 'medium'}
                  sx={{ ...activeLink, px: isTablet ? 0.75 : 1.5, minWidth: 0 }}
                >
                  {label}
                </Button>
              ))}
            </Box>
          )}
          {isMobile && <Box sx={{ flexGrow: 1 }} />}

          <Button
            color="inherit"
            onClick={() => void handleLogout()}
            disabled={isLoading}
            startIcon={isTablet ? undefined : <LogoutIcon />}
            size={isTablet ? 'small' : 'medium'}
            sx={{ flexShrink: 0 }}
          >
            Salir
          </Button>
        </Toolbar>
      </Container>

      <Drawer anchor="left" open={menuOpen} onClose={() => setMenuOpen(false)}>
        <Box sx={{ width: 260, p: 2 }}>
          <Logo />
        </Box>
        <List component="nav" sx={{ width: 260 }}>
          {LINKS.map(({ to, label }) => (
            <ListItemButton
              key={to}
              component={NavLink}
              to={to}
              onClick={() => setMenuOpen(false)}
              sx={{ minHeight: 48, '&.active': { backgroundColor: 'action.selected' } }}
            >
              <ListItemText primary={label} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>
    </AppBar>
  );
}
