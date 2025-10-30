import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '@/shared/components/Header';
import Sidebar from '@/features/game/components/Sidebar';
import { useQueryParams } from '@/features/game/lib/query';
import { GameFilters } from '@/features/game/types';

/**
 * 애플리케이션의 기본 레이아웃 컴포넌트입니다.
 * 헤더, 사이드바 및 메인 콘텐츠 영역을 포함합니다.
 * 홈페이지에서는 사이드바가 표시됩니다.
 */
const Layout = () => {
  const location = useLocation();
  const isHomePage = location.pathname === '/';

  const { filters, setFilters } = useQueryParams();
  
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);

  /**
   * 필터가 변경될 때 호출되는 핸들러입니다.
   * @param newFilters - 새로운 필터 객체
   */
  const handleFilterChange = (newFilters: GameFilters) => {
    setFilters(newFilters);
  };
  
  // 홈페이지이고 사이드바가 축소되었는지 여부에 따라 메인 콘텐츠의 클래스를 동적으로 설정합니다.
  const mainContentClass = isHomePage 
    ? `transition-all duration-300 ${isSidebarCollapsed ? 'md:pl-24' : 'md:pl-72'}`
    : '';

  return (
    <div className="bg-background min-h-screen text-primary">
      <Header 
        isHomePage={isHomePage} 
        onToggleMobileMenu={() => setMobileMenuOpen(!isMobileMenuOpen)}
      />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {isHomePage && (
          <Sidebar
            filters={filters}
            onFilterChange={handleFilterChange}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            isMobileOpen={isMobileMenuOpen}
            onMobileClose={() => setMobileMenuOpen(false)}
          />
        )}
        <main className={`py-8 ${mainContentClass}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
