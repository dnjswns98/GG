import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { X, Search, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * 모바일 환경을 위한 사이드 메뉴 컴포넌트입니다.
 * 헤더의 네비게이션 링크와 검색 기능을 포함합니다.
 */
const MobileMenu = ({ isOpen, onClose }: MobileMenuProps) => {
  const { isLoggedIn, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      onClose();
    }
  };

  // 기존 ensureAuthenticated 로직을 함수 내부에 통합
  const handleProtectedNavigation = (path: string) => {
    if (!isLoggedIn) {
      navigate('/login');
    } else {
      navigate(path);
    }
    onClose(); // 메뉴 닫기
  };

  // 동적 링크 생성
  const profileLink = isLoggedIn && user ? `/profile/${user.user_name}` : '/login';
  const wishlistLink = isLoggedIn && user ? `/profile/${user.user_name}/wishlist` : '/login';
  const libraryLink = isLoggedIn && user ? `/profile/${user.user_name}/library` : '/login';

  // 활성 링크 확인
  const isActive = (path: string) => {
    if (path === '/') {
        return location.pathname === '/';
    }
    // 로그인 페이지로 연결될 링크는 active 상태를 체크하지 않습니다.
    if (path === '/login') return false; 
    
    // '/profile/:userName' 형태의 경로를 처리
    if (path.startsWith('/profile/') && location.pathname.startsWith('/profile/')) {
      const pathParts = path.split('/');
      const locationParts = location.pathname.split('/');
      // '/profile/userName' 과 '/profile/userName/wishlist' 같은 경우를 구분하기 위해 길이가 같고 시작 부분이 일치하는지 확인
      return pathParts.length === locationParts.length && location.pathname === path;
    }

    return location.pathname.startsWith(path);
  };

  const activeLinkClass = "text-blue-600 font-semibold";
  const inactiveLinkClass = "text-neutral-300 hover:text-neutral-100 transition-colors";

  if (!isOpen) return null;

  // 수정된 handleLinkClick 함수
  const handleLinkClick = (path: string, isProtected = false) => {
    if (isProtected) {
      handleProtectedNavigation(path);
    } else {
      navigate(path);
      onClose(); // 메뉴 닫기
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 lg:hidden"
      onClick={onClose}
      aria-hidden={!isOpen}
    >
      <div
        className="fixed inset-y-0 left-0 w-64 max-w-[80vw] bg-zinc-950 p-4 shadow-xl flex flex-col"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="메인 메뉴"
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-white">메뉴</h2>
          <button
            onClick={onClose}
            className="p-2 -mr-2 text-neutral-400 hover:text-white rounded-md focus-ring"
            aria-label="메뉴 닫기"
          >
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSearch} className="relative mb-6">
          <input
            type="search"
            placeholder="게임 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-800 border border-zinc-700 rounded-md py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-600 text-neutral-200 placeholder-neutral-400"
            aria-label="게임 검색"
          />
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
        </form>

        <nav className="flex flex-col space-y-4 text-lg">
          <Link
            to="/"
            className={isActive('/') ? activeLinkClass : inactiveLinkClass}
            onClick={() => handleLinkClick('/')}
          >
            홈
          </Link>
          <Link
            to="/all-games"
            className={isActive('/all-games') ? activeLinkClass : inactiveLinkClass}
            onClick={() => handleLinkClick('/all-games')}
          >
            전체게임
          </Link>
          <Link
            to="/game/rankings"
            className={isActive('/games/rankings') ? activeLinkClass : inactiveLinkClass}
            onClick={() => handleLinkClick('/games/rankings')}
          >
            랭킹
          </Link>
          <Link
            to={wishlistLink}
            className={isActive(wishlistLink) ? activeLinkClass : inactiveLinkClass}
            onClick={() => handleLinkClick(wishlistLink, true)}
          >
            위시리스트
          </Link>
          <Link
            to={libraryLink}
            className={isActive(libraryLink) ? activeLinkClass : inactiveLinkClass}
            onClick={() => handleLinkClick(libraryLink, true)}
          >
            라이브러리
          </Link>
          <Link
            to="/akinator"
            className={isActive('/akinator') ? activeLinkClass : inactiveLinkClass}
            onClick={() => handleLinkClick('/akinator')}
          >
            아키네이터
          </Link>
        </nav>

        <div className="mt-auto pt-6 border-t border-zinc-700">
          {isLoggedIn ? (
            <Link
              to={profileLink}
              onClick={() => handleLinkClick(profileLink, true)}
              aria-label="프로필 열기"
              className={`flex items-center gap-3 p-2 rounded-md ${isActive(profileLink) ? activeLinkClass : inactiveLinkClass}`}
            >
              <User className="w-6 h-6" />
              <span>내 프로필</span>
            </Link>
          ) : (
            <Link
              to="/login"
              onClick={() => handleLinkClick('/login')}
              className="w-full block text-center py-2 px-4 rounded-md bg-blue-600 text-white hover:bg-blue-600 transition-colors"
              aria-label="로그인"
            >
              로그인
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default MobileMenu;