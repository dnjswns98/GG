import { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from '@/shared/components/Layout';
import SuspenseFallback from '@/shared/components/SuspenseFallback';
import ScrollToTop from '@/shared/components/ScrollToTop';

const HomePage = lazy(() => import('@/features/game/pages/HomePage'));
const SearchPage = lazy(() => import('@/features/game/pages/SearchPage'));
const GameDetailPage = lazy(() => import('@/features/game/pages/GameDetailPage'));
const RecommendPage = lazy(() => import('@/features/game/pages/RecommendPage'));
const AkinatorPage = lazy(() => import('@/features/game/pages/AkinatorPage'));
const AllGamesPage = lazy(() => import('@/features/game/pages/AllGamesPage'));
const PlayerRankingPage = lazy(() => import('@/features/game/pages/PlayerRankingPage'));

const ProfilePage = lazy(() => import('@/features/profile/pages/ProfilePage'));
const ProfileWishlistPage = lazy(() => import('@/features/profile/pages/ProfileWishlistPage'));
const ProfileLibraryPage = lazy(() => import('@/features/profile/pages/ProfileLibraryPage'));
const SettingsPage = lazy(() => import('@/features/profile/pages/SettingsPage'));

const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const SignupPage = lazy(() => import('@/features/auth/pages/SignupPage'));
const SteamCallbackPage = lazy(() => import('@/features/auth/pages/SteamCallbackPage'));

const NotFoundPage = lazy(() => import('@/shared/pages/NotFoundPage'));

export const AppRoutes = () => (
  <>
  <ScrollToTop />
  <Suspense fallback={<SuspenseFallback />}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/steam/callback" element={<SteamCallbackPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/game/:id" element={<GameDetailPage />} />
        <Route path="/profile/:username" element={<ProfilePage />} />
        <Route path="/profile/:username/wishlist" element={<ProfileWishlistPage />} />
        <Route path="/profile/:username/library" element={<ProfileLibraryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/recommend" element={<RecommendPage />} />
        <Route path="/akinator" element={<AkinatorPage />} />
        <Route path="/all-games" element={<AllGamesPage />} />
        <Route path="/game/rankings" element={<PlayerRankingPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  </Suspense>
  </>
);

export default AppRoutes;
