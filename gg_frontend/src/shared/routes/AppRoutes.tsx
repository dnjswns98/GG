import { Routes, Route } from 'react-router-dom';
import Layout from '@/shared/components/Layout';

// Game Pages
import HomePage from '@/features/game/pages/HomePage';
import GameDetailPage from '@/features/game/pages/GameDetailPage';
import AllGamesPage from '@/features/game/pages/AllGamesPage';
import SearchPage from '@/features/game/pages/SearchPage';
import RecommendPage from '@/features/game/pages/RecommendPage';
import PlayerRankingPage from '@/features/game/pages/PlayerRankingPage';
import AkinatorPage from '@/features/game/pages/AkinatorPage';

// Auth Pages
import LoginPage from '@/features/auth/pages/LoginPage';
import SignupPage from '@/features/auth/pages/SignupPage';
import SteamCallbackPage from '@/features/auth/pages/SteamCallbackPage';

// Profile Pages
import ProfilePage from '@/features/profile/pages/ProfilePage';
import ProfileLibraryPage from '@/features/profile/pages/ProfileLibraryPage';
import ProfileWishlistPage from '@/features/profile/pages/ProfileWishlistPage';
import SettingsPage from '@/features/profile/pages/SettingsPage';

// Shared Pages
import NotFoundPage from '@/shared/pages/NotFoundPage';

export const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        {/* Home */}
        <Route index element={<HomePage />} />
        
        {/* Game Routes */}
        <Route path="game/:id" element={<GameDetailPage />} />
        <Route path="games" element={<AllGamesPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="recommend" element={<RecommendPage />} />
        <Route path="game/rankings" element={<PlayerRankingPage />} />
        <Route path="akinator" element={<AkinatorPage />} />
        
        {/* Profile Routes */}
        <Route path="profile" element={<ProfilePage />} />
        <Route path="profile/library" element={<ProfileLibraryPage />} />
        <Route path="profile/wishlist" element={<ProfileWishlistPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      
      {/* Auth Routes (without layout) */}
      <Route path="login" element={<LoginPage />} />
      <Route path="signup" element={<SignupPage />} />
      <Route path="auth/steam/callback" element={<SteamCallbackPage />} />
      
      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};