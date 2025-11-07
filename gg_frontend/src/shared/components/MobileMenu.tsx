import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { X, Search, User } from 'lucide-react'; // 필요한 아이콘 추가
import { useAuth } from '../contexts/AuthContext'; // Header와 동일한 경로 사용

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

  // 헤더의 로직을 그대로 가져옵니다.
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      onClose(); // 검색 후 메뉴 닫기
    }
  };

  const ensureAuthenticated = (e: React.MouseEvent) => {
    if (!isLoggedIn) {
      e.preventDefault();
      navigate('/login');
      onClose(); // 로그인 페이지로 이동 시 메뉴 닫기
    }
  };

  const handleProtectedNavigation = ensureAuthenticated;
  const handleProfileClick = ensureAuthenticated;

  // 동적 링크 생성
  const profileLink = isLoggedIn && user ? `/profile/${user.user_name}` : '/login';
  const wishlistLink = isLoggedIn && user ? `/profile/${user.user_name}/wishlist` : '/login';
  const libraryLink = isLoggedIn && user ? `/profile/${user.user_name}/library` : '/login';

  // 활성 링크 확인
  const isActive = (path: string) => {
    if (path === '/') {
        return location.pathname === '/';
    }
    if (path.startsWith('/profile')) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  // 링크 스타일
  const activeLinkClass = "text-blue-500 font-semibold";
  // 모바일 메뉴에서는 기본 텍스트 색상을 조금 더 밝게 조정할 수 있습니다 (예: neutral-200)
  const inactiveLinkClass = "text-neutral-300 hover:text-neutral-100 transition-colors";

  // 메뉴가 열려있지 않으면 아무것도 렌더링하지 않습니다.
  if (!isOpen) return null;

  // 메뉴 클릭 핸들러: 네비게이션 시 메뉴를 닫습니다.
  const handleLinkClick = (e: React.MouseEvent, path: string, isProtected = false) => {
    if (isProtected) {
      handleProtectedNavigation(e);
    }
    // 네비게이션이 중단되지 않았다면 메뉴를 닫습니다.
    if (!e.isDefaultPrevented()) {
      onClose();
    }
  };


  return (
    // 배경 오버레이
    <div 
      className="fixed inset-0 z-50 bg-black/80 lg:hidden" 
      onClick={onClose}
      aria-hidden={!isOpen}
    >
      {/* 메뉴 컨텐츠 */}
      <div 
        className="fixed inset-y-0 left-0 w-64 max-w-[80vw] bg-zinc-950 p-4 shadow-xl flex flex-col" 
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="메인 메뉴"
      >
        {/* 메뉴 헤더 (로고/제목 + 닫기 버튼) */}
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

        {/* 모바일 검색창 */}
        <form onSubmit={handleSearch} className="relative mb-6">
          <input
            type="search"
            placeholder="게임 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-800 border border-zinc-700 rounded-md py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500 text-neutral-200 placeholder-neutral-400"
            aria-label="게임 검색"
          />
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
        </form>

        {/* 네비게이션 링크 */}
        <nav className="flex flex-col space-y-4 text-lg">
          <Link 
            to="/" 
            className={isActive('/') ? activeLinkClass : inactiveLinkClass} 
            onClick={(e) => handleLinkClick(e, '/')}
          >
            홈
          </Link>
          <Link 
            to="/all-games" 
            className={isActive('/all-games') ? activeLinkClass : inactiveLinkClass} 
            onClick={(e) => handleLinkClick(e, '/all-games')}
          >
            전체게임
          </Link>
          <Link 
            to={wishlistLink} 
            className={isActive(wishlistLink) && wishlistLink !== '/login' ? activeLinkClass : inactiveLinkClass} 
            onClick={(e) => handleLinkClick(e, wishlistLink, true)}
          >
            위시리스트
          </Link>
          <Link 
            to={libraryLink} 
            className={isActive(libraryLink) && libraryLink !== '/login' ? activeLinkClass : inactiveLinkClass} 
            onClick={(e) => handleLinkClick(e, libraryLink, true)}
          >
            라이브러리
          </Link>
          <Link
            to="/akinator"
            className={isActive('/akinator') ? activeLinkClass : inactiveLinkClass}
            onClick={(e) => handleLinkClick(e, '/akinator')}
          >
            아키네이터
          </Link>
        </nav>

        {/* 메뉴 푸터 (프로필 / 로그인) */}
        <div className="mt-auto pt-6 border-t border-zinc-700">
          {isLoggedIn ? (
            <Link
              to={profileLink}
              onClick={(e) => handleLinkClick(e, profileLink, true)}
              aria-label="프로필 열기"
              className={`flex items-center gap-3 p-2 rounded-md ${isActive(profileLink) ? activeLinkClass : inactiveLinkClass}`}
            >
              <User className="w-6 h-6" />
              <span>내 프로필</span>
            </Link>
          ) : (
            <Link
              to="/login"
              onClick={(e) => handleLinkClick(e, '/login')}
              className="w-full block text-center py-2 px-4 rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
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