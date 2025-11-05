import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { GameFilters } from '@/features/game/types';
import { Button } from '@/shared/components/ui/button';
import { useState } from 'react';

interface SidebarProps {
  filters: GameFilters;
  onFilterChange: (newFilters: GameFilters) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onMobileClose: () => void;
}

const Sidebar = ({
  filters, onFilterChange,
  isCollapsed, onToggleCollapse,
  isMobileOpen, onMobileClose,
}: SidebarProps) => {
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 100000]);
  const [minRating, setMinRating] = useState<number>(0);

  const handleClear = () => {
    setPriceRange([0, 100000]);
    setMinRating(0);
    onFilterChange({});
  };
  const toggleGenre = (genre: string) => {
    const cur = filters.genres || [];
    onFilterChange({ ...filters, genres: cur.includes(genre) ? cur.filter(g => g !== genre) : [...cur, genre] });
  };
  const togglePlatform = (p: 'windows' | 'mac' | 'linux') => onFilterChange({ ...filters, [p]: !filters[p] });
  const toggleOnSale = () => onFilterChange({ ...filters, onSale: !filters.onSale });
  const handlePriceChange = (i: number, v: number) => {
    const next: [number, number] = [...priceRange] as [number, number];
    next[i] = v;
    if (next[0] <= next[1]) {
      setPriceRange(next);
      onFilterChange({ ...filters, priceRange: next });
    }
  };
  const handleRatingChange = (v: number) => { setMinRating(v); onFilterChange({ ...filters, minRating: v }); };

  const sidebarContent = (
    <>
      {/* 헤더 (제목 + 접기 버튼) */}
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/15">
        {!isCollapsed ? (
          <h2 className="text-lg font-semibold text-white">필터</h2>
        ) : (
          <span className="text-white text-sm font-semibold">필터</span>
        )}

        <button
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 transition-colors"
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4 text-white" /> : <ChevronLeft className="w-4 h-4 text-white" />}
        </button>
      </div>

      <div className={`${isCollapsed ? 'hidden' : 'block'} space-y-6`}>
        {/* 장르 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">카테고리</h3>
          <div className="flex flex-wrap gap-2">
            {['액션', 'RPG', '전략', '어드벤처', '인디', '시뮬레이션', '퍼즐', '스포츠'].map((g) => {
              const active = !!filters.genres?.includes(g);
              return (
                <Button
                  key={g}
                  variant={active ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => toggleGenre(g)}
                  className={`rounded-full text-xs px-3 py-1 h-auto border ${
                    active
                      ? 'bg-white text-black hover:bg-white/90 border-white'
                      : 'bg-transparent border-white/25 text-white hover:bg-white/10'
                  }`}
                >
                  {g}
                </Button>
              );
            })}
          </div>
        </div>

        {/* 가격 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">가격</h3>
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-white/70">₩{priceRange[0].toLocaleString()}</span>
              <span className="text-white/70">-</span>
              <span className="text-white/70">₩{priceRange[1].toLocaleString()}</span>
            </div>
            <div className="space-y-2">
              <label className="text-xs text-white/70">최소 가격</label>
              <input
                type="range"
                min="0" max="100000" step="1000"
                value={priceRange[0]}
                onChange={(e) => handlePriceChange(0, parseInt(e.target.value))}
                className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs text-white/70">최대 가격</label>
              <input
                type="range"
                min="0" max="100000" step="1000"
                value={priceRange[1]}
                onChange={(e) => handlePriceChange(1, parseInt(e.target.value))}
                className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>
          </div>
        </div>

        {/* 할인 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">특별 할인</h3>
          <Button
            variant={filters.onSale ? 'default' : 'outline'}
            size="sm"
            onClick={toggleOnSale}
            className={`rounded-full text-xs px-3 py-1 h-auto border ${
              filters.onSale
                ? 'bg-white text-black hover:bg-white/90 border-white'
                : 'bg-transparent border-white/25 text-white hover:bg-white/10'
            }`}
          >
            할인 중
          </Button>
        </div>

        {/* 평점 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">평점</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-white/90">{minRating.toFixed(1)}점 이상</span>
              <span className="text-xs text-white/70">최대 5.0점</span>
            </div>
            <input
              type="range"
              min="0" max="5" step="0.1"
              value={minRating}
              onChange={(e) => handleRatingChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <div className="flex justify-between text-xs text-white/70">
              <span>0.0</span><span>1.0</span><span>2.0</span>
              <span>3.0</span><span>4.0</span><span>5.0</span>
            </div>
          </div>
        </div>

        {/* 플랫폼 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">플랫폼</h3>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Windows', value: 'windows' as const },
              { label: 'Mac', value: 'mac' as const },
              { label: 'Linux', value: 'linux' as const },
            ].map((p) => {
              const active = !!filters[p.value];
              return (
                <Button
                  key={p.value}
                  variant={active ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => togglePlatform(p.value)}
                  className={`rounded-full text-xs px-3 py-1 h-auto border ${
                    active
                      ? 'bg-white text-black hover:bg-white/90 border-white'
                      : 'bg-transparent border-white/25 text-white hover:bg-white/10'
                  }`}
                >
                  {p.label}
                </Button>
              );
            })}
          </div>
        </div>

        {/* 초기화 */}
        <div className="pt-4 space-y-2 border-t border-white/15">
          <Button
            onClick={handleClear}
            variant="outline"
            className="w-full rounded-lg border border-white/20 bg-transparent text-white hover:bg-white/10 transition-colors"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            초기화
          </Button>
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
        className={`fixed left-0 top-0 z-50 md:z-20 bg-surface shadow-strong transition-all duration-300 h-full overflow-y-auto border-r border-white/15
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0
          ${isCollapsed ? 'md:w-16 w-16' : 'md:w-72 w-72'}
        `}
        style={{ color: 'var(--color-primary)' }}
      >
        <div className="p-6 text-white">
          {sidebarContent}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
