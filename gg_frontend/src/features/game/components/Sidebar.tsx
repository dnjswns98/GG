import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { GameFilters } from "@/features/game/types";
import { Button } from "@/shared/components/ui/button";
import { useState, useEffect, useMemo, useCallback, useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { gameApi, GenreAttribute } from "@/features/game/api/gameApi";


interface SidebarProps {
  filters: GameFilters;
  onFilterChange: (newFilters: GameFilters) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onMobileClose: () => void;
}

const shallowEqual = (a: any, b: any) =>
  JSON.stringify(a) === JSON.stringify(b);

const DEFAULT_MIN_PRICE = 0;
const DEFAULT_MAX_PRICE = 1000000;
const DEFAULT_MIN_RATING = 0;

const Sidebar = ({
  filters,
  onFilterChange,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onMobileClose,
}: SidebarProps) => {
  // --- local states
  // 실제 최대 가격 가져오기
  const { data: maxPriceData } = useQuery({
    queryKey: ["games", "maxPrice"],
    queryFn: async () => {
      const response = await gameApi.getGames({
        size: 1,
        sort: "price",
        order: "desc"
      });
      return response.content?.[0]?.gameFinalPrice || DEFAULT_MAX_PRICE;
    },
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60,
  });
  const actualMaxPrice = maxPriceData ?? DEFAULT_MAX_PRICE;

  const [priceRange, setPriceRange] = useState<[number, number]>([
    filters.minPrice ?? DEFAULT_MIN_PRICE,
    filters.maxPrice ?? actualMaxPrice,
  ]);
  const [minRating, setMinRating] = useState<number>(filters.minRating ?? DEFAULT_MIN_RATING);

  const [showAllGenres, setShowAllGenres] = useState(false);

  const genreListId = useId(); // aria-controls 안정화

  const { data: genreListData, error: genreListError } = useQuery<GenreAttribute[]>({
    queryKey: ["genreAttributes"],
    queryFn: () => gameApi.getGenres(),
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60,
    retry: 1,
    throwOnError: false,
  });
  // 장르를 가나다순으로 정렬
  const genreList = useMemo(() => {
    return (genreListData ?? []).sort((a, b) => 
      a.attributeName.localeCompare(b.attributeName, 'ko')
    );
  }, [genreListData]);

  useEffect(() => {
    if (genreListError) {
      console.error("장르 목록 로드 실패:", genreListError);
    }
  }, [genreListError]);

  // --- derive/memo
  const selectedGenreIds = useMemo(
    () => new Set<number>(filters.genres ?? []),
    [filters.genres]
  );

  const selectedGenres = useMemo(
    () => genreList.filter((g) => selectedGenreIds.has(g.attributeId)),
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
    setPriceRange([DEFAULT_MIN_PRICE, actualMaxPrice]);
    setMinRating(DEFAULT_MIN_RATING);
    if (!shallowEqual(filters, {})) {
      onFilterChange({});
    }
  }, [filters, onFilterChange, actualMaxPrice]);

  const toggleGenre = useCallback(
    (genreId: number) => {
      const cur = filters.genres ?? [];
      const next = cur.includes(genreId)
        ? cur.filter((g) => g !== genreId)
        : [...cur, genreId];
      if (cur.length === next.length && cur.every((v, i) => v === next[i]))
        return;
      onFilterChange({ ...filters, genres: next });
    },
    [filters, onFilterChange]
  );

  const togglePlatform = useCallback((p: 'windows' | 'mac' | 'linux') => {
    // 안전하게 빈 배열로 초기화하여 현재 상태 가져오기
    const cur = filters.platforms ?? [];
    const next = cur.includes(p)
      ? cur.filter(x => x !== p) // 이미 있으면 제거
      : [...cur, p];             // 없으면 추가
    
    onFilterChange({ ...filters, platforms: next });
  }, [filters, onFilterChange]);



  const toggleLanguage = useCallback((lang: 'ko' | 'en' | 'ja' | 'zh-cn' | 'zh-tw') => {
    const current = (filters.languages ?? []) as Array<'ko' | 'en' | 'ja' | 'zh-cn' | 'zh-tw'>;
    const next = current.includes(lang)
      ? current.filter(l => l !== lang) 
      : [...current, lang];             

    onFilterChange({ ...filters, languages: next });
  }, [filters, onFilterChange]);

  // --- sliders: local -> debounced filter sync
  useEffect(() => {
    setPriceRange((prev) => {
      const next: [number, number] = [
        filters.minPrice ?? DEFAULT_MIN_PRICE,
        filters.maxPrice ?? actualMaxPrice,
      ];
      if (prev[0] === next[0] && prev[1] === next[1]) {
        return prev;
      }
      return next;
    });
  }, [filters.minPrice, filters.maxPrice, actualMaxPrice]);

  useEffect(() => {
    setMinRating((prev) => {
      const next = filters.minRating ?? DEFAULT_MIN_RATING;
      return prev === next ? prev : next;
    });
  }, [filters.minRating]);

  useEffect(() => {
    const t = setTimeout(() => {
      const [min, max] = priceRange;
      const shouldRemoveMin = min <= DEFAULT_MIN_PRICE;
      const shouldRemoveMax = max >= actualMaxPrice;
      const next: GameFilters = { ...filters };
      let changed = false;

      if (shouldRemoveMin) {
        if (next.minPrice !== undefined) {
          delete next.minPrice;
          changed = true;
        }
      } else if (next.minPrice !== min) {
        next.minPrice = min;
        changed = true;
      }

      if (shouldRemoveMax) {
        if (next.maxPrice !== undefined) {
          delete next.maxPrice;
          changed = true;
        }
      } else if (next.maxPrice !== max) {
        next.maxPrice = max;
        changed = true;
      }

      if (changed) {
        onFilterChange(next);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [priceRange, filters, onFilterChange, actualMaxPrice]);

  useEffect(() => {
    const t = setTimeout(() => {
      const normalized = Number(minRating.toFixed(1));
      const shouldRemove = normalized <= DEFAULT_MIN_RATING;
      const next: GameFilters = { ...filters };
      let changed = false;

      if (shouldRemove) {
        if (next.minRating !== undefined) {
          delete next.minRating;
          changed = true;
        }
      } else if (next.minRating !== normalized) {
        next.minRating = normalized;
        changed = true;
      }

      if (changed) {
        onFilterChange(next);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [minRating, filters, onFilterChange]);

  // --- UI
  const sidebarContent = (
    <>
      {/* 헤더 (접기 버튼만) */}
      <div className={`flex items-center mb-6 pb-4 border-b border-white/15 ${
        isCollapsed ? 'justify-center' : 'justify-between'
      }`}>
        <button
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? "사이드바 펼치기" : "사이드바 접기"}
          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 transition-colors flex-shrink-0"
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4 text-white flex-shrink-0" />
          ) : (
            <ChevronLeft className="w-4 h-4 text-white flex-shrink-0" />
          )}
        </button>
      </div>

      <div className={`${isCollapsed ? "hidden" : "block"} space-y-6`}>
        {/* 장르 */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm text-white">
              카테고리
              {selectedGenreIds.size > 0 && (
                <span className="ml-2 text-xs text-white/70 align-middle">
                  선택 {selectedGenreIds.size}
                </span>
              )}
            </h3>
          </div>

          <div id={genreListId} className="flex flex-wrap gap-2">
            {displayedGenres.map((genre) => {
              const active = !!filters.genres?.includes(genre.attributeId);
              return (
                <Button
                  key={genre.attributeId}
                  variant={active ? "default" : "outline"}
                  size="sm"
                  onClick={() => toggleGenre(genre.attributeId)}
                  className={`rounded-full text-xs px-3 py-1 h-auto border ${
                    active
                      ? "bg-white text-black hover:bg-white/90 border-white"
                      : "bg-transparent border-white/25 text-white hover:bg-white/10"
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
                onClick={() => setShowAllGenres((v) => !v)}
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
                    더보기{remainingCount > 0 ? ` (+${remainingCount})` : ""}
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
              <span className="text-white/70">
                ₩{priceRange[0].toLocaleString()}
              </span>
              <span className="text-white/70">-</span>
              <span className="text-white/70">
                ₩{priceRange[1].toLocaleString()}
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs text-white/70">최소 가격</label>
                <input
                  type="number"
                  min={0}
                  max={actualMaxPrice}
                  value={priceRange[0]}
                  onChange={(e) => {
                    const v = Math.max(0, parseInt(e.target.value) || 0);
                    setPriceRange((prev) =>
                      v <= prev[1] ? ([v, prev[1]] as [number, number]) : prev
                    );
                  }}
                  className="w-16 px-0.5 py-0.5 text-xs bg-white/10 border border-white/20 rounded text-white placeholder-white/50 focus:outline-none focus:border-white/40 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  placeholder="0"
                />
              </div>
              <input
                type="range"
                min={0}
                max={actualMaxPrice}
                step={priceRange[0] < 100000 ? 1000 : 10000}
                value={priceRange[0]}
                onChange={(e) => {
                  const v = parseInt(e.target.value);
                  setPriceRange((prev) =>
                    v <= prev[1] ? ([v, prev[1]] as [number, number]) : prev
                  );
                }}
                className="w-full h-3 bg-gray-300 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-gray-400"
                style={{
                  background: `linear-gradient(to right, #d1d5db 0%, #d1d5db ${(priceRange[0] / actualMaxPrice) * 100}%, #3b82f6 ${(priceRange[0] / actualMaxPrice) * 100}%, #3b82f6 ${(priceRange[1] / actualMaxPrice) * 100}%, #d1d5db ${(priceRange[1] / actualMaxPrice) * 100}%, #d1d5db 100%)`
                }}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs text-white/70">최대 가격</label>
                <input
                  type="number"
                  min={0}
                  max={actualMaxPrice}
                  value={priceRange[1]}
                  onChange={(e) => {
                    const v = Math.min(actualMaxPrice, parseInt(e.target.value) || actualMaxPrice);
                    setPriceRange((prev) =>
                      prev[0] <= v ? ([prev[0], v] as [number, number]) : prev
                    );
                  }}
                  className="w-16 px-0.5 py-0.5 text-xs bg-white/10 border border-white/20 rounded text-white placeholder-white/50 focus:outline-none focus:border-white/40 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  placeholder={actualMaxPrice.toString()}
                />
              </div>
              <input
                type="range"
                min={0}
                max={actualMaxPrice}
                step={priceRange[1] < 100000 ? 1000 : 10000}
                value={priceRange[1]}
                onChange={(e) => {
                  const v = parseInt(e.target.value);
                  setPriceRange((prev) =>
                    prev[0] <= v ? ([prev[0], v] as [number, number]) : prev
                  );
                }}
                className="w-full h-3 bg-gray-300 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-gray-400"
                style={{
                  background: `linear-gradient(to right, #d1d5db 0%, #d1d5db ${(priceRange[0] / actualMaxPrice) * 100}%, #3b82f6 ${(priceRange[0] / actualMaxPrice) * 100}%, #3b82f6 ${(priceRange[1] / actualMaxPrice) * 100}%, #d1d5db ${(priceRange[1] / actualMaxPrice) * 100}%, #d1d5db 100%)`
                }}
              />
            </div>
          </div>
        </div>



        {/* 평점 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">평점</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-white/90">
                {minRating.toFixed(1)}점 이상
              </span>
              <span className="text-xs text-white/70">최대 5.0점</span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={0.1}
              value={minRating}
              onChange={(e) => setMinRating(parseFloat(e.target.value))}
              className="w-full h-3 bg-gray-300 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-gray-400"
              style={{
                background: `linear-gradient(to right, #d1d5db 0%, #d1d5db ${(minRating / 5) * 100}%, #3b82f6 ${(minRating / 5) * 100}%, #3b82f6 100%)`
              }}
            />
            <div className="flex justify-between text-xs text-white/70">
              <span>0.0</span>
              <span>1.0</span>
              <span>2.0</span>
              <span>3.0</span>
              <span>4.0</span>
              <span>5.0</span>
            </div>
          </div>
        </div>

        {/* 플랫폼 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">플랫폼</h3>
          <div className="flex flex-wrap gap-2">
            {/* 렌더링 전에 현재 선택된 플랫폼 목록을 안전하게 가져옴 */}
            {(() => {
              const currentPlatforms = filters.platforms ?? [];
              return [
                { label: 'Windows', value: 'windows' as const },
                { label: 'Mac', value: 'mac' as const },
                { label: 'Linux', value: 'linux' as const },
              ].map((p) => {
                // 안전한 배열에서 포함 여부 확인
                const active = currentPlatforms.includes(p.value);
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
              });
            })()}
          </div>
        </div>

        {/* 지원 언어 */}
        <div>
          <h3 className="font-semibold mb-3 text-sm text-white">지원 언어</h3>
          <div className="flex flex-wrap gap-2">
            {(() => {
               const currentLanguages = filters.languages ?? [];
               // 모든 지원 언어 목록 정의
               const allLanguages = [
                { label: '한국어', value: 'ko' as const },
                { label: '영어', value: 'en' as const },
                { label: '일본어', value: 'ja' as const },
                { label: '중국어(간체)', value: 'zh-cn' as const },
                { label: '중국어(번체)', value: 'zh-tw' as const },
              ];

              return allLanguages.map((lang) => {
                // 안전하게 포함 여부 확인
                const active = currentLanguages.includes(lang.value);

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
              });
            })()}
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
          isMobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onMobileClose}
        aria-hidden="true"
      />
      {/* 사이드바 */}
      <aside
        className={`fixed left-0 top-0 md:top-16 z-50 md:z-20 bg-surface shadow-strong transition-all duration-300 h-full md:h-[calc(100vh-4rem)] overflow-y-auto border-r border-white/15
          ${
            isMobileOpen ? "translate-x-0" : "-translate-x-full"
          } md:translate-x-0
          ${isCollapsed ? "md:w-16 w-16" : "md:w-72 w-72"}
          scrollbar-thin scrollbar-thumb-zinc-600 scrollbar-track-transparent hover:scrollbar-thumb-zinc-500
        `}
        style={{ color: "var(--color-primary)" }}
      >
        <div className="p-6 text-white">{sidebarContent}</div>
      </aside>
    </>
  );
};

export default Sidebar;
