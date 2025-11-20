import { useState } from "react";
import { Outlet, useLocation, matchPath } from "react-router-dom";
import Header from "@/shared/components/Header";
import Sidebar from "@/features/game/components/Sidebar";
import { useQueryParams } from "@/features/game/lib/query";
import { GameFilters } from "@/features/game/types";
import MobileMenu from "./MobileMenu"; // 모바일 메뉴 컴포넌트 임포트
import { Button } from "./ui/button";
import { Filter } from "lucide-react";
import Chatbot from "@/features/game/components/Chatbot";
import { useAuth } from "@/shared/contexts/AuthContext";


const Layout = () => {
  const location = useLocation();

  // 사이드바를 표시할 페이지 조건들
  const isAllGamesPage = location.pathname === "/all-games";
  const isWishlistPage =
    matchPath("/profile/:username/wishlist", location.pathname) !== null;
  // 라이브러리 페이지 조건 추가
  const isLibraryPage =
    matchPath("/profile/:username/library", location.pathname) !== null;

  const isHomePage = location.pathname === "/";
  const isAkinatorPage = location.pathname === "/akinator";

  // 세 페이지 중 하나라도 해당되면 사이드바 표시
  const showSidebar = isAllGamesPage || isWishlistPage || isLibraryPage;

  const { filters, setFilters } = useQueryParams();
  const { isLoggedIn } = useAuth();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isFilterSidebarOpen, setFilterSidebarOpen] = useState(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);

  const handleFilterChange = (newFilters: GameFilters) => {
    setFilters(newFilters);
  };

  const mainContentClass = showSidebar
    ? `transition-all duration-300 ${
        isSidebarCollapsed ? "md:pl-24" : "md:pl-72"
      }`
    : "";

  const renderMainContent = () => (
    <main
      className={`${
        !isHomePage && !isAkinatorPage ? "py-8" : ""
      } ${mainContentClass}`}
    >
      <Outlet />
    </main>
  );

  return (
    <div className="bg-background min-h-screen text-primary">
      <Header onToggleMobileMenu={() => setMobileMenuOpen(!isMobileMenuOpen)} />
      <MobileMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {isAkinatorPage ? (
        <div className="w-full overflow-x-hidden">{renderMainContent()}</div>
      ) : (
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {showSidebar && (
            <>
              <div className="md:hidden mt-4">
                <Button
                  onClick={() => setFilterSidebarOpen(true)}
                  variant="outline"
                  className="w-full"
                >
                  <Filter className="w-4 h-4 mr-2" />
                  필터
                </Button>
              </div>
              <Sidebar
                filters={filters}
                onFilterChange={handleFilterChange}
                isCollapsed={isSidebarCollapsed}
                onToggleCollapse={() =>
                  setIsSidebarCollapsed(!isSidebarCollapsed)
                }
                isMobileOpen={isFilterSidebarOpen}
                onMobileClose={() => setFilterSidebarOpen(false)}
              />
            </>
          )}
          {renderMainContent()}
        </div>
      )}

      {/* Global Chatbot Button */}
      {isLoggedIn && (
        <>
          <div className="fixed bottom-6 right-6 z-[9999]">
            <button
              type="button"
              onClick={() => setIsChatbotOpen(true)}
              className="focus:outline-none rounded-full hover:scale-105 transition-transform duration-200 cursor-pointer"
              aria-label="추천 챗봇 열기"
            >
              <img
                src="/chatbot.png"
                alt="추천 챗봇"
                className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 object-contain drop-shadow-2xl max-w-full"
                loading="lazy"
              />
            </button>
          </div>

          {isChatbotOpen && <Chatbot onClose={() => setIsChatbotOpen(false)} />}
        </>
      )}
    </div>
  );
};

export default Layout;
