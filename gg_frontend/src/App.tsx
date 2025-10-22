import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from '@/contexts/ThemeProvider';
import Layout from '@/routes/Layout';
import SuspenseFallback from '@/components/SuspenseFallback';

const Home = lazy(() => import('@/routes/Home'));
const Search = lazy(() => import('@/routes/Search'));
const GameDetail = lazy(() => import('@/routes/GameDetail'));
const Profile = lazy(() => import('@/routes/Profile'));
const ProfileWishlist = lazy(() => import('@/routes/ProfileWishlist'));
const ProfileLibrary = lazy(() => import('@/routes/ProfileLibrary'));
const Settings = lazy(() => import('@/routes/Settings'));
const Login = lazy(() => import('@/routes/Login'));
const Signup = lazy(() => import('@/routes/Signup'));
const Recommend = lazy(() => import('@/routes/Recommend'));
const NotFound = lazy(() => import('@/routes/NotFound'));

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Suspense fallback={<SuspenseFallback />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/search" element={<Search />} />
              <Route path="/game/:id" element={<GameDetail />} />
              <Route path="/profile/:username" element={<Profile />} />
              <Route path="/profile/:username/wishlist" element={<ProfileWishlist />} />
              <Route path="/profile/:username/library" element={<ProfileLibrary />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/recommend" element={<Recommend />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
