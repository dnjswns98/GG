import { ChevronLeft, ChevronRight, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { GameFilters } from '@/features/game/types';
import { Button } from '@/shared/components/ui/button';
import { useState, useEffect, useMemo, useCallback, useId } from 'react';
import { gameApi, GenreAttribute } from '@/features/game/api/gameApi';

interface SidebarProps {
  filters: GameFilters;
  onFilterChange: (newFilters: GameFilters) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onMobileClose: () => void;
}

const shallowEqual = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);

const Sidebar = ({
  filters, onFilterChange,
  isCollapsed, onToggleCollapse,
  isMobileOpen, onMobileClose,
}: SidebarProps) => {
  // --- local states
  const [priceRange, setPriceRange] = useState<[number, number]>([filters.minPrice ?? 0, filters.maxPrice ?? 100000]);
  const [minRating, setMinRating] = useState<number>(filters.minRating ?? 0);
  const [genreList, setGenreList] = useState<GenreAttribute[]>([]);
  const [showAllGenres, setShowAllGenres] = useState(false);

  const genreListId = useId(); // aria-controls 안정화

  // --- fetch genres (once)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await gameApi.getGenres();
        if (mounted) setGenreList(data);
      } catch (err) {
        console.error('장르 목록 로드 실패:', err);
      }
    })();
    return () => { mounted = false; };
  }, []);

  // --- derive/memo
  const selectedGenreIds = useMemo(() => new Set<number>(filters.genres ?? []), [filters.genres]);

  const selectedGenres = useMemo(
    () => genreList.filter(g => selectedGenreIds.has(g.attributeId)),
    [genreList, selectedGenreIds]
  );

  const collapsedBase = useMemo(() => genreList.slice(0, 8), [genreList]);

  const uniqueById = useCallback((items: GenreAttribute[]) => {
    const map = new Map<number, GenreAttribute>();
    for (const it of items) map.set(it.attributeId, it);
    return Array.from(map.values());
  }, []);

  const displayedGenres = useMemo(() => {
    if (showAllGenres) return genreList;
    return uniqueById([...selectedGenres, ...collapsedBase]);
  }, [showAllGenres, selectedGenres, collapsedBase, genreList, uniqueById]);

  const hasToggle = genreList.length > 8;
  const remainingCount = Math.max(genreList.length - displayedGenres.length, 0);

  // --- handlers (stable)
  const handleClear = useCallback(() => {
    setPriceRange([0, 100000]);
    setMinRating(0);
    if (!shallowEqual(filters, {})) onFilterChange({});
  }, [filters, onFilterChange]);

  const toggleGenre = useCallback((genreId: number) => {
    const cur = filters.genres ?? [];
    const next = cur.includes(genreId) ? cur.filter(g => g !== genreId) : [...cur, genreId];
    if (cur.length === next.length && cur.every((v, i) => v === next[i])) return;
    onFilterChange({ ...filters, genres: next });
  }, [filters, onFilterChange]);

  const togglePlatform = useCallback((p: 'windows' | 'mac' | 'linux') => {
    const cur = filters.platforms ?? [];
    const next = cur.includes(p) ? cur.filter(x => x !== p) : [...cur, p];
    if (cur.length === next.length && cur.every((v, i) => v === next[i])) return;
    onFilterChange({ ...filters, platforms: next });
  }, [filters, onFilterChange]);

  const toggleOnSale = useCallback(() => {
    const next = { ...filters, discountFrom: filters.discountFrom ? undefined : 1 as 1 | undefined };
    if (!shallowEqual(filters, next)) onFilterChange(next);
  }, [filters, onFilterChange]);

  const toggleLanguage = useCallback((lang: 'ko' | 'en' | 'etc') => {
    const current = (filters.languages ?? []) as Array<'ko' | 'en' | 'ja' | 'zh-cn' | 'zh-tw'>;
    let updated: Array<'ko' | 'en' | 'ja' | 'zh-cn' | 'zh-tw'> = current;

    if (lang === 'ko') {
      updated = current.includes('ko') ? current.filter(l => l !== 'ko') : [...current, 'ko'];
    } else if (lang === 'en') {
      updated = current.includes('en') ? current.filter(l => l !== 'en') : [...current, 'en'];
    } else {
      const etc: Array<'ja' | 'zh-cn' | 'zh-tw'> = ['ja', 'zh-cn', 'zh-tw'];
      const allActive = etc.every(l => current.includes(l));
      updated = allActive ? current.filter(l => !etc.includes(l as any)) : [...current, ...etc.filter(l => !current.includes(l))];
    }

    if (!shallowEqual(current, updated)) onFilterChange({ ...filters, languages: updated });
  }, [filters, onFilterChange]);

  // --- sliders: local -> debounced filter sync
  useEffect(() => {
    const t = setTimeout(() => {
      const next = { ...filters, minPrice: priceRange[0], maxPrice: priceRange[1] };
      if (!shallowEqual(
        { minPrice: filters.minPrice, maxPrice: filters.maxPrice },
        { minPrice: next.minPrice, maxPrice: next.maxPrice }
      )) onFilterChange(next);
    }, 150);
    return () => clearTimeout(t);
  }, [priceRange, filters, onFilterChange]);

  useEffect(() => {
    const t = setTimeout(() => {
      const next = { ...filters, minRating };
      if (filters.minRating !== next.minRating) onFilterChange(next);
    }, 150);
    return () => clearTimeout(t);
  }, [minRating, filters, onFilterChange]);

  // --- UI
  const sidebarContent = (
    <>
      {/* 헤더 (접기 버튼만) */}
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/15">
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
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm text-white">
              카테고리
              {selectedGenreIds.size > 0 && (
                <span className="ml-2 text-xs text-white/70 align-middle">선택 {selectedGenreIds.size}</span>
              )}
            </h3>
          </div>

          <div id={genreListId} className="flex flex-wrap gap-2">
            {displayedGenres.map((genre) => {
              const active = !!filters.genres?.includes(genre.attributeId);
              return (
                <Button
                  key={genre.attributeId}
                  variant={active ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => toggleGenre(genre.attributeId)}
                  className={`rounded-full text-xs px-3 py-1 h-auto border ${
                    active
                      ? 'bg-white text-black hover:bg-white/90 border-white'
                      : 'bg-transparent border-white/25 text-white hover:bg-white/10'
                  }`}
                >
                  {genre.attributeName}
                </Button>
              );
            })}
          </div>

          {hasToggle && (
            <div className="mt-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAllGenres(v => !v)}
                aria-expanded={showAllGenres}
                aria-controls={genreListId}
                className="text-xs"
              >
                {showAllGenres ? (
                  <span className="inline-flex items-center">
                    <ChevronUp className="w-4 h-4 mr-1" />
                    접기
                  </span>
                ) : (
                  <span className="inline-flex items-center">
                    <ChevronDown className="w-4 h-4 mr-1" />
                    더보기{remainingCount > 0 ? ` (+${remainingCount})` : ''}
                  </span>
                )}
              </Button>
            </div>
          )}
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
                min={0} max={100000} step={1000}
                value={priceRange[0]}
                onChange={(e) => {
                  const v = parseInt(e.target.value);
                  setPriceRange(prev => (v <= prev[1] ? [v, prev[1]] as [number, number] : prev));
                }}
                className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs text-white/70">최대 가격</label>
              <input
                type="range"
                min={0} max={100000} step={1000}
                value={priceRange[1]}
                onChange={(e) => {
                  const v = parseInt(e.target.value);
                  setPriceRange(prev => (prev[0] <= v ? [prev[0], v] as [number, number] : prev));
                }}
                className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>
          </div>
        </div>

        {/* 할인 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">특별 할인</h3>
          <Button
            variant={filters.discountFrom === 1 ? 'default' : 'outline'}
            size="sm"
            onClick={toggleOnSale}
            className={`rounded-full text-xs px-3 py-1 h-auto border ${
              filters.discountFrom === 1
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
              min={0} max={5} step={0.1}
              value={minRating}
              onChange={(e) => setMinRating(parseFloat(e.target.value))}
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
              const active = filters.platforms?.includes(p.value);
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

        {/* 언어 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">지원 언어</h3>
          <div className="flex flex-wrap gap-2">
            {[
              { label: '한국어', value: 'ko' as const },
              { label: '영어', value: 'en' as const },
              { label: '기타 언어', value: 'etc' as const },
            ].map((lang) => {
              let active = false;
              if (lang.value === 'ko') active = !!filters.languages?.includes('ko');
              else if (lang.value === 'en') active = !!filters.languages?.includes('en');
              else active = ['ja', 'zh-cn', 'zh-tw'].every(l => filters.languages?.includes(l as any));

              return (
                <Button
                  key={lang.value}
                  variant={active ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => toggleLanguage(lang.value)}
                  className={`rounded-full text-xs px-3 py-1 h-auto border ${
                    active
                      ? 'bg-white text-black hover:bg-white/90 border-white'
                      : 'bg-transparent border-white/25 text-white hover:bg-white/10'
                  }`}
                >
                  {lang.label}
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
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity md:hidden ${isMobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onMobileClose}
        aria-hidden="true"
      />
      {/* 사이드바 */}
      <aside
        className={`fixed left-0 top-0 md:top-16 z-50 md:z-20 bg-surface shadow-strong transition-all duration-300 h-full md:h-[calc(100vh-4rem)] overflow-y-auto border-r border-white/15
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0
          ${isCollapsed ? 'md:w-16 w-16' : 'md:w-72 w-72'}
          scrollbar-thin scrollbar-thumb-zinc-600 scrollbar-track-transparent hover:scrollbar-thumb-zinc-500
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
