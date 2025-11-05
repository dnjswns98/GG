import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '@/shared/components/Header';
import Sidebar from '@/features/game/components/Sidebar';
import { useQueryParams } from '@/features/game/lib/query';
import { GameFilters } from '@/features/game/types';

/**
 * 기본 레이아웃 컴포넌트
 * 헤더, 사이드바, 메인 콘텐츠 영역을 포함
 */
const Layout = () => {
  const location = useLocation();
  const isAllGamesPage = location.pathname === '/all-games'; // all-games 페이지 여부

  const { filters, setFilters } = useQueryParams(); // 쿼리 파라미터(필터) 관리

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false); // 사이드바 축소 상태
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false); // 모바일 메뉴 오픈 상태

  /**
   * 필터 변경 핸들러
   * @param newFilters - 새로운 필터 객체
   */
  const handleFilterChange = (newFilters: GameFilters) => {
    setFilters(newFilters);
  };

  // all-games 페이지 여부 및 사이드바 축소 상태에 따른 메인 콘텐츠 클래스
  // 이제 isAllGamesPage에 따라 클래스가 결정됩니다.
  const mainContentClass = isAllGamesPage
    ? `transition-all duration-300 ${isSidebarCollapsed ? 'md:pl-24' : 'md:pl-72'}`
    : '';

  return (
    <div className="bg-background min-h-screen text-primary">
      {/* 헤더 컴포넌트 */}
      <Header
        isHomePage={location.pathname === '/'} // 여전히 홈페이지 여부를 헤더에 전달합니다.
        onToggleMobileMenu={() => setMobileMenuOpen(!isMobileMenuOpen)}
      />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* all-games 페이지일 때만 사이드바 렌더링 */}
        {isAllGamesPage && (
          <Sidebar
            filters={filters}
            onFilterChange={handleFilterChange}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            isMobileOpen={isMobileMenuOpen}
            onMobileClose={() => setMobileMenuOpen(false)}
          />
        )}
        {/* 메인 콘텐츠 영역 */}
        <main className={`py-8 ${mainContentClass}`}>
          <Outlet /> {/* 라우트된 컴포넌트가 렌더링되는 위치 */}
        </main>
      </div>
    </div>
  );
};

export default Layout;