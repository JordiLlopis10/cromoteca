import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { mockApi, renderApp } from '@/test/utils';
import { formatDate, formatMoney, formatPercentage, parseDecimal } from '@/utils/format';
import { ErrorBoundary } from './ErrorBoundary';
import { LoadingSpinner } from './LoadingSpinner';
import { Navbar } from './Navbar';

describe('Navbar', () => {
  it('muestra los enlaces de navegación', () => {
    mockApi({});
    renderApp(<Navbar />);

    for (const name of [
      'Dashboard',
      'Cromos',
      'Buscar',
      'Álbum',
      'Wishlist',
      'Estadísticas',
      'Exportar',
    ]) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
  });

  it('el botón de salir cierra la sesión y vuelve al login (Req 13.4)', async () => {
    const api = mockApi({ 'POST /auth/logout': { data: { success: true } } });
    const user = userEvent.setup();
    const { store } = renderApp(
      <Routes>
        <Route path="/" element={<Navbar />} />
        <Route path="/login" element={<p>Pantalla de login</p>} />
      </Routes>,
    );

    await user.click(screen.getByRole('button', { name: 'Salir' }));

    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument();
    expect(api.callsTo('POST /auth/logout')).toHaveLength(1);
    expect(store.getState().auth.token).toBeNull();
  });

  it('cierra la sesión local aunque el servidor no responda', async () => {
    mockApi({ 'POST /auth/logout': { status: 500 } });
    const user = userEvent.setup();
    const { store } = renderApp(<Navbar />);

    await user.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(store.getState().auth.token).toBeNull());
  });
});

describe('LoadingSpinner', () => {
  it('se anuncia como estado de carga', () => {
    render(<LoadingSpinner label="Cargando cromos" />);
    expect(screen.getByRole('status', { name: 'Cargando cromos' })).toBeInTheDocument();
  });
});

describe('ErrorBoundary', () => {
  function Broken(): never {
    throw new Error('fallo de renderizado');
  }

  it('muestra un mensaje amable en lugar de una pantalla en blanco', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const silenceJsdom = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener('error', silenceJsdom);

    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Algo ha ido mal');
    expect(screen.getByRole('button', { name: 'Recargar la aplicación' })).toBeInTheDocument();
    window.removeEventListener('error', silenceJsdom);
    consoleError.mockRestore();
  });

  it('no interfiere si no hay errores', () => {
    render(
      <ErrorBoundary>
        <p>Contenido</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('Contenido')).toBeInTheDocument();
  });
});

describe('formato', () => {
  it('formatea importes en español con 2 decimales', () => {
    // Intl separa la cifra del símbolo con un espacio duro.
    expect(formatMoney(35)).toBe('35,00 €');
    expect(formatMoney(12.5, 'USD')).toBe('12,50 US$');
  });

  it('formatea porcentajes con 1 decimal', () => {
    expect(formatPercentage(33.333)).toBe('33,3 %');
    expect(formatPercentage(50)).toBe('50,0 %');
    expect(formatPercentage(100)).toBe('100,0 %');
  });

  it('formatea fechas en UTC', () => {
    expect(formatDate('2026-03-05T23:30:00.000Z')).toBe('5 mar 2026');
  });

  it('acepta coma y punto decimales', () => {
    expect(parseDecimal('12,50')).toBe(12.5);
    expect(parseDecimal(' 12.50 ')).toBe(12.5);
    expect(parseDecimal('abc')).toBeNaN();
  });
});
