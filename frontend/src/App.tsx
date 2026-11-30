import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ProtectedRoute } from '@/components/ProtectedRoute';

const LoginPage = lazy(() => import('@/features/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/features/auth/RegisterPage'));
const OAuthCallbackPage = lazy(() => import('@/features/auth/OAuthCallbackPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const CardManagementPage = lazy(() => import('@/features/cards/CardManagementPage'));
const SearchPage = lazy(() => import('@/features/search/SearchPage'));
const AlbumShelfPage = lazy(() => import('@/features/album/AlbumShelfPage'));
const AlbumViewerPage = lazy(() => import('@/features/album/AlbumViewerPage'));
const WishlistPage = lazy(() => import('@/features/wishlist/WishlistPage'));
const StatisticsPage = lazy(() => import('@/features/statistics/StatisticsPage'));
const ExportPage = lazy(() => import('@/features/export/ExportPage'));

export function App() {
  return (
    <Suspense fallback={<LoadingSpinner size="large" fullPage />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/auth/callback" element={<OAuthCallbackPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/cards" element={<CardManagementPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/album" element={<AlbumShelfPage />} />
            <Route path="/album/:collectionId" element={<AlbumViewerPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/statistics" element={<StatisticsPage />} />
            <Route path="/export" element={<ExportPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
