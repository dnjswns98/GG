import { ChevronLeft, Filter, X } from 'lucide-react';
import { GameFilters } from '@/features/game/types';

interface SidebarProps {
  /** 현재 적용된 게임 필터 */
  filters: GameFilters;
  /** 필터 변경 시 호출되는 함수 */
  onFilterChange: (newFilters: GameFilters) => void;
  /** 사이드바 축소 여부 */
  isCollapsed: boolean;
  /** 사이드바 축소/확대 토글 함수 */
  onToggleCollapse: () => void;
  /** 모바일에서 사이드바가 열려있는지 여부 */
  isMobileOpen: boolean;
  /** 모바일에서 사이드바를 닫는 함수 */
  onMobileClose: () => void;
}

/**
 * 게임 목록을 필터링하기 위한 사이드바 컴포넌트입니다.
 * 데스크톱에서는 축소/확대가 가능하고, 모바일에서는 오버레이로 표시됩니다.
 */
const Sidebar = ({ 
  filters: _filters, onFilterChange, 
  isCollapsed, onToggleCollapse,
  isMobileOpen, onMobileClose 
}: SidebarProps) => {

  /**
   * 모든 필터를 초기화하는 핸들러입니다.
   */
  const handleClear = () => {
    onFilterChange({});
  };

  const sidebarContent = (
    <>
      <div className="flex justify-between items-center mb-6">
        {!isCollapsed && <h2 className="text-lg font-semibold">필터</h2>}
        <button onClick={onToggleCollapse} aria-label={isCollapsed ? "사이드바 확장" : "사이드바 축소"} className="hidden md:block p-1 rounded-md focus-ring">
          {isCollapsed ? <Filter className="w-6 h-6" /> : <ChevronLeft className="w-6 h-6" />}
        </button>
         <button onClick={onMobileClose} aria-label="필터 닫기" className="md:hidden p-1 rounded-md focus-ring">
          <X className="w-6 h-6" />
        </button>
      </div>
      <div className={`${isCollapsed ? 'hidden' : 'block'}`}>
        <div className="space-y-6 text-primary">
          <div>
            <h3 className="font-semibold mb-2">카테고리</h3>
            <div className="space-y-1">
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-accent focus-ring" /> 액션</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-accent focus-ring" /> RPG</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-accent focus-ring" /> 전략</label>
            </div>
          </div>
          <div>
            <h3 className="font-semibold mb-2">가격</h3>
            <div className="space-y-1">
              <label className="flex items-center gap-2"><input type="radio" name="price" className="accent-accent focus-ring" /> 무료</label>
              <label className="flex items-center gap-2"><input type="radio" name="price" className="accent-accent focus-ring" /> 유료</label>
            </div>
          </div>
          <div>
            <h3 className="font-semibold mb-2">평점</h3>
            <select className="w-full p-2 bg-surface border border-lines rounded-md text-foreground focus-ring focus:border-accent focus:ring-2 focus:ring-accent/30">
              <option className="bg-surface text-foreground">모두</option>
              <option className="bg-surface text-foreground">&ge; 4.0</option>
              <option className="bg-surface text-foreground">&ge; 3.5</option>
            </select>
          </div>
          <div className="flex gap-2 pt-4">
            <button onClick={handleClear} className="flex-1 p-2 border border-lines rounded-md hover:bg-background transition-colors focus-ring">초기화</button>
          </div>
        </div>
      </div>
    </>
  );


return (
  <>
    {/* 모바일 오버레이 */}
    <div
      className={`fixed inset-0 z-40 bg-black/50 transition-opacity md:hidden ${
        isMobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onMobileClose}
      aria-hidden="true"
    />
    {/* 사이드바 */}
    <aside
      className={`fixed md:absolute top-0 md:top-auto md:h-auto z-50 md:z-20 bg-surface p-6 shadow-strong md:shadow-soft md:rounded-lg transition-all duration-300 h-full w-64 ${
        isMobileOpen ? 'left-0' : '-left-64'
      } md:left-auto md:translate-x-0 ${
        isCollapsed ? 'md:w-20' : 'md:w-64'
      }`}
      style={{ color: 'var(--color-primary)' }}
    >
      {sidebarContent}
    </aside>
  </>
);
};

export default Sidebar;


