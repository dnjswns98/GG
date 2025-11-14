import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, User, Menu } from 'lucide-react';

// 경로 에러를 수정하기 위해 상대 경로로 변경합니다.
import { useAuth } from '../contexts/AuthContext';

interface HeaderProps {
  /** 모바일 메뉴 토글 핸들러 */
  onToggleMobileMenu: () => void;
}

/**
 * 애플리케이션의 헤더 컴포넌트입니다.
 * 로고, 네비게이션 링크, 검색창, 테마 토글 버튼을 포함합니다.
 */
const SEARCH_MAX_LENGTH = 50;

const Header = ({ onToggleMobileMenu }: HeaderProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn, user } = useAuth();

  /**
   * 검색 폼 제출 시 호출되는 핸들러입니다.
   * 검색어를 포함하여 검색 결과 페이지로 이동합니다.
   */
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedQuery = searchQuery.trim().slice(0, SEARCH_MAX_LENGTH);
    if (normalizedQuery) {
      setSearchQuery(normalizedQuery);
      navigate(`/search?q=${encodeURIComponent(normalizedQuery)}`);
    }
  };

  const ensureAuthenticated = (e: React.MouseEvent) => {
    if (!isLoggedIn) {
      e.preventDefault();
      navigate('/login');
    }
  };

  const handleProfileClick = ensureAuthenticated;
  const handleProtectedNavigation = ensureAuthenticated;

  const profileLink = isLoggedIn && user ? `/profile/${user.user_name}` : '/login';
  const wishlistLink = isLoggedIn && user ? `/profile/${user.user_name}/wishlist` : '/login';
  const libraryLink = isLoggedIn && user ? `/profile/${user.user_name}/library` : '/login';

  useEffect(() => {
    const isSearchPage = location.pathname === '/search';
    const nextQuery = isSearchPage ? new URLSearchParams(location.search).get('q') ?? '' : '';
    const clampedQuery = nextQuery.slice(0, SEARCH_MAX_LENGTH);
    setSearchQuery((prev) => (prev === clampedQuery ? prev : clampedQuery));
  }, [location.pathname, location.search]);

  // 현재 경로와 링크 경로가 일치하는지 확인하는 헬퍼 함수
  const isActive = (path: string) => {
    // 정확히 일치하거나, 하위 경로인 경우에도 활성화 상태로 표시할 수 있습니다.
    // 여기서는 단순화를 위해 정확한 일치 또는 시작 부분 일치(예: /profile)를 확인합니다.
    if (path === '/') {
        return location.pathname === '/';
    }
    // 프로필은 정확히 /profile/username 일치할 때만 활성화
    if (path.startsWith('/profile')) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  // 활성화된 링크와 비활성화된 링크의 스타일 클래스
  const activeLinkClass = "text-blue-00 font-semibold";
  const inactiveLinkClass = "text-neutral-400 hover:text-neutral-100 transition-colors";

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-700 bg-zinc-950/50 backdrop-blur-sm">
      <nav className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <button
            onClick={onToggleMobileMenu}
            // 'md:hidden'을 'lg:hidden'으로 변경하여 네비게이션 메뉴와 동일한 중단점에서 전환되도록 합니다.
            className="lg:hidden p-2 -ml-2 focus-ring rounded-md"
            aria-label="메뉴 열기" 
          >
            <Menu className="w-6 h-6" />
          </button>
          <Link to="/" className="flex items-center gap-2" aria-label="홈페이지로 이동">
            <img src="/header-icon.png" alt="GG" className="w-8 h-8" />
          </Link>
        </div>

        {/* 이 네비게이션 바는 'lg' (1024px) 이상에서 보입니다. */}
        <div className="hidden lg:flex items-center gap-8" role="navigation" aria-label="메인 네비게이션">
          <Link
            to="/all-games"
            className={isActive('/all-games') ? activeLinkClass : inactiveLinkClass}
            aria-label="전체 게임 페이지로 이동"
          >
            전체게임
          </Link>
          <Link
            to="/recommend"
            className={isActive('/recommend') ? activeLinkClass : inactiveLinkClass}
            aria-label="추천 페이지로 이동"
          >
            추천
          </Link>
          <Link
            to="/game/rankings"
            className={isActive('/game/rankings') ? activeLinkClass : inactiveLinkClass}
            aria-label="랭킹 페이지로 이동"
          >
            랭킹
          </Link>
          <Link
            to={wishlistLink}
            onClick={handleProtectedNavigation}
            className={isActive(wishlistLink) && wishlistLink !== '/login' ? activeLinkClass : inactiveLinkClass}
            aria-label="위시리스트로 이동"
          >
            위시리스트
          </Link>
          <Link
            to={libraryLink}
            onClick={handleProtectedNavigation}
            className={isActive(libraryLink) && libraryLink !== '/login' ? activeLinkClass : inactiveLinkClass}
            aria-label="라이브러리로 이동"
          >
            라이브러리
          </Link>
          {isLoggedIn && (
            <Link
              to="/akinator"
              className={isActive('/akinator') ? activeLinkClass : inactiveLinkClass}
              aria-label="아키네이터로 이동"
            >
              아키네이터
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          {/* 검색창은 'md' (768px) 이상에서 보입니다. */}
          <form onSubmit={handleSearch} className="relative hidden md:block">
            <input
              type="search"
              placeholder="게임 검색..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value.slice(0, SEARCH_MAX_LENGTH))}
              maxLength={SEARCH_MAX_LENGTH}
              className="bg-zinc-800 border border-zinc-700 rounded-md py-2 pl-10 pr-4 w-36 sm:w-40 md:w-64 focus:outline-none focus:ring-2 focus:ring-blue-600 text-neutral-200 placeholder-neutral-400"
              aria-label="게임 검색"
            />
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
          </form>
          {isLoggedIn ? (
            <Link
              to={profileLink}
              onClick={handleProfileClick}
              aria-label="프로필 열기"
              className={`p-2 focus-ring rounded-md ${isActive(profileLink) ? 'text-blue-600' : 'text-neutral-400 hover:text-neutral-100'}`}
            >
              <User className="w-6 h-6" />
            </Link>
          ) : (
            <Link
              to="/login"
              className="py-2 px-4 rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              aria-label="로그인"
            >
              로그인
            </Link>
          )}

        </div>
      </nav>
    </header>
  );
};

export default Header;
