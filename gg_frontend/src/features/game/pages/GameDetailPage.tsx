import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Game, GameDetailResponse, SimilarGameItem } from '@/features/game/types';
import { gameApi } from '@/features/game/api/gameApi';
import Section from '@/shared/components/Section';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import ReviewList from '@/features/profile/components/ReviewList';
import SkeletonCard from '@/shared/components/SkeletonCard';
import ImageWithFallback from '@/shared/components/ImageWithFallback';
import { Star, Tag, Calendar, Gamepad, Heart, ChevronLeft, ChevronRight, Globe, Building2, User, Hash, ExternalLink, Play } from 'lucide-react';
import EmptyState from '@/shared/components/EmptyState';
import { formatKRW } from '@/shared/lib/utils';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useWishlist } from '@/features/profile/hooks/useWishlist';
import { getSimilarGames } from '@/features/game/api/recommendationApi';

// ... (convertToGameType 함수는 기존과 동일) ...
const convertToGameType = (response: GameDetailResponse): Game => {
    // ... 기존 코드 유지 ...
  return {
    game_id: response.gameId,
    game_name: response.gameName,
    release_date: response.releaseDate,
    game_initial_price: response.gameInitialPrice,
    game_discount: response.gameDiscount,
    game_final_price: response.gameFinalPrice,
    game_description: response.gameDescription,
    positive: response.positive,
    negative: response.negative,
    is_window: response.isWindow,
    is_mac: response.isMac,
    is_linux: response.isLinux,
    average_playtime_2weeks: response.averagePlaytime2weeks,
    average_playtime_forever: response.averagePlaytimeForever,
    peak_ccu: response.peakCcu,
    rating: response.rating,
    like_count: response.likeCount,
    genres: response.genres,
    categories: response.categories,
    tags: response.tags,
    developers: response.developers,
    publishers: response.publishers,
    supported_languages: response.languages,
    header_image: '',
    screenshots: response.screenshots || [],
    movies: response.movies || [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_deleted: false,
  };
};

// [최적화] 유사 게임 DTO를 UI 표시용 Game 타입으로 변환하는 헬퍼 함수 추가
const convertSimilarToGameType = (item: SimilarGameItem): Game => {
  return {
    game_id: item.gameId,
    game_name: item.gameName,
    game_final_price: item.gameFinalPrice,
    game_initial_price: item.gameInitialPrice,
    game_discount: item.gameDiscount,
    header_image: item.headerImage,
    rating: item.rating,
    genres: item.genres,
    // 카드 표시에 필요하지 않은 나머지 필수 필드는 기본값으로 채움
    release_date: new Date().toISOString(),
    game_description: item.explanation || '', // API에서 제공하는 설명 활용
    positive: 0,
    negative: 0,
    is_window: true, // 플랫폼 정보가 DTO에 없다면 기본값 설정 (필요 시 API 수정 요청)
    is_mac: false,
    is_linux: false,
    average_playtime_2weeks: 0,
    average_playtime_forever: 0,
    peak_ccu: 0,
    like_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_deleted: false,
  };
};

const GameDetail = () => {
  // ... (기존 state 및 hooks 유지) ...
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const [game, setGame] = useState<Game | null>(null);
  const [similarGames, setSimilarGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeScreenshot, setActiveScreenshot] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const { isWishlisted: checkWishlisted, toggle, isLoading: wishlistLoading, isPending } = useWishlist();

  useEffect(() => {
    const fetchGameData = async () => {
      if (!id) return;
      setLoading(true);
      setError(null);

      try {
        const numericId = parseInt(id, 10);
        
        // 1. 메인 게임 상세 정보 병렬 요청 시작
        const gameDetailPromise = gameApi.getGameDetail(numericId);
        // 2. 유사 게임 정보 병렬 요청 시작 (새로운 최적화된 API 사용)
        const similarGamesPromise = getSimilarGames(numericId, { size: 4 });

        // 두 요청이 모두 완료될 때까지 대기 (Promise.all로 병렬 처리하여 속도 향상)
        const [gameData, similarResponse] = await Promise.all([
          gameDetailPromise,
          similarGamesPromise
        ]);

        // 메인 게임 정보 변환 및 설정
        const convertedGame = convertToGameType(gameData);
        convertedGame.header_image = gameData.headerImage || '';
        setGame(convertedGame);
        setActiveScreenshot(0);

        // ✅ [최적화] 유사 게임 정보 변환 및 설정 (추가 API 호출 없음)
        if (similarResponse && similarResponse.items) {
             const convertedSimilarGames = similarResponse.items.map(convertSimilarToGameType);
             setSimilarGames(convertedSimilarGames);
        }

      } catch (err) {
        console.error('Failed to fetch game data:', err);
        setError('게임 정보를 불러오는데 실패했습니다.');
        setGame(null);
      } finally {
        setLoading(false);
      }
    };

    fetchGameData();
  }, [id]);

  const wishlisted = game ? checkWishlisted(game.game_id) : false;

  const toggleWishlist = useCallback(async () => {
    if (!game) return;
    if (!isLoggedIn) {
      navigate('/login');
      return;
    }
    if (wishlistLoading || isPending) return;

    try {
      await toggle(
        {
          gameId: game.game_id,
          gameName: game.game_name,
          headerImage: game.header_image,
        },
        !wishlisted,
      );
    } catch (err) {
      console.error('위시리스트 업데이트에 실패했습니다.', err);
    }
  }, [game, isLoggedIn, wishlistLoading, isPending, toggle, wishlisted, navigate]);

  const wishlistButtonDisabled = useMemo(
    () => wishlistLoading || isPending,
    [wishlistLoading, isPending],
  );

  if (loading) return <div className="text-center py-20">게임 정보를 불러오는 중...</div>;
  if (error) return <EmptyState message={error} />;
  if (!game) return <EmptyState message="게임을 찾을 수 없습니다." />;

  // --- 태그와 장르를 합쳐서 중복 제거 후 표시하기 위한 준비 ---
  const uniqueTags = Array.from(new Set([...(game.genres || []), ...(game.tags || [])]));

  return (
    <div>
      {/* --- 상단 히어로 섹션 (기존과 동일) --- */}
      <div className="relative h-64 md:h-96 rounded-xl overflow-hidden mb-8">
        <ImageWithFallback src={game.header_image} alt={`${game.game_name} 커버`} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        <div className="absolute bottom-0 left-0 p-8">
           <h1 className="text-4xl md:text-5xl font-bold text-primary">{game.game_name}</h1>
           <p className="text-lg text-muted mt-2">{game.genres?.join(', ')}</p>
        </div>
        {isLoggedIn && (
          <button
            onClick={(e) => {
              e.preventDefault();
              toggleWishlist();
            }}
            disabled={wishlistButtonDisabled}
            className="absolute top-4 right-4 p-2 bg-background/60 text-foreground rounded-full hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-60"
            aria-label={wishlisted ? '위시리스트에서 제거' : '위시리스트에 추가'}
          >
            <Heart className="w-6 h-6" fill={wishlisted ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* 왼쪽 메인 영역 (기존과 동일) */}
        <div className="lg:col-span-2">
          <Section title="게임 설명">
            <div 
              className="text-muted leading-relaxed space-y-4" // space-y-4는 p태그 간 간격을 위해 추가 (선택사항)
              dangerouslySetInnerHTML={{ __html: game.game_description }} 
            />
          </Section>
          
           <Section title="스크린샷">
            {game.screenshots && game.screenshots.length > 0 ? (
              <div className="space-y-4">
                <div
                  className="relative aspect-video bg-background rounded-xl overflow-hidden shadow-soft select-none"
                  onPointerDown={(e) => { dragStartX.current = e.clientX; }}
                  onPointerMove={(e) => {
                    if (dragStartX.current === null) return;
                    if (Math.abs(e.clientX - dragStartX.current) > 12) e.preventDefault();
                  }}
                  onPointerUp={(e) => {
                    if (dragStartX.current === null) return;
                    const delta = e.clientX - dragStartX.current;
                    if (Math.abs(delta) > 60) {
                      if (delta > 0) setActiveScreenshot((prev) => (prev - 1 + game.screenshots!.length) % game.screenshots!.length);
                      else setActiveScreenshot((prev) => (prev + 1) % game.screenshots!.length);
                    }
                    dragStartX.current = null;
                  }}
                  onPointerLeave={() => { dragStartX.current = null; }}
                >
                  <ImageWithFallback
                    src={game.screenshots[activeScreenshot]}
                    alt={`스크린샷 ${activeScreenshot + 1}`}
                    className="w-full h-full object-cover pointer-events-none select-none"
                    draggable={false}
                  />
                  <button type="button" onClick={() => setActiveScreenshot((prev) => (prev - 1 + game.screenshots!.length) % game.screenshots!.length)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-background/70 hover:bg-background text-foreground shadow-soft p-2 focus-ring" aria-label="이전 스크린샷">
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <button type="button" onClick={() => setActiveScreenshot((prev) => (prev + 1) % game.screenshots!.length)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-background/70 hover:bg-background text-foreground shadow-soft p-2 focus-ring" aria-label="다음 스크린샷">
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </div>
                <div className="flex items-center justify-center gap-3">
                  {(() => {
                    const total = game.screenshots!.length;
                    const windowSize = Math.min(total, 7);
                    const half = Math.floor(windowSize / 2);
                    let start = activeScreenshot - half;
                    let end = activeScreenshot + half + 1;
                    if (start < 0) { end += -start; start = 0; }
                    if (end > total) { const diff = end - total; start = Math.max(0, start - diff); end = total; }
                    return Array.from({ length: end - start }, (_, idx) => start + idx).map((index) => {
                      const isActive = index === activeScreenshot;
                      return (
                        <button
                          type="button"
                          key={`${game.screenshots![index]}-${index}`}
                          onClick={() => setActiveScreenshot(index)}
                          className={`relative rounded-lg overflow-hidden border-2 transition-all duration-200 focus-ring ${isActive ? 'border-accent shadow-strong' : 'border-transparent opacity-70 hover:opacity-100'}`}
                        >
                          <ImageWithFallback src={game.screenshots![index]} alt={`썸네일 ${index + 1}`} className="w-24 h-16 md:w-28 md:h-20 object-cover pointer-events-none select-none" draggable={false} />
                          {isActive && <span className="absolute inset-0 ring-2 ring-offset-2 ring-accent/80 rounded-md pointer-events-none" />}
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">등록된 스크린샷이 없습니다.</p>
            )}
          </Section>

          <Section title="">
            <ReviewList gameId={game.game_id} />
          </Section>
        </div>

        {/* --- 오른쪽 사이드바 영역 --- */}
        <div className="lg:col-span-1">
          <div className="bg-surface p-6 rounded-lg shadow-soft space-y-6">

            {/* ✅ [추가됨] 스토어 바로가기 버튼 */}
            <a
              href={`https://store.steampowered.com/app/${game.game_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 p-4 bg-[#1b2838] text-white rounded-xl font-bold hover:bg-[#2a475e] transition-all duration-200 shadow-md hover:shadow-lg group"
            >
              <Gamepad className="w-5 h-5 group-hover:scale-110 transition-transform" />
              <span>스팀 상점 페이지 방문</span>
              <ExternalLink className="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity" />
            </a>
                    
            {/* 기본 정보 */}
            <div className="space-y-3 text-sm">
               <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                 게임 정보
               </h3>
               <div className="flex items-center justify-between py-1 border-b border-border/50">
                 <span className="text-muted-foreground flex items-center gap-2"><Star className="w-4 h-4" />평점</span>
                 <span className="font-medium">{game.rating != null ? Number(game.rating).toFixed(1) : 'N/A'}</span>
               </div>
               <div className="flex items-center justify-between py-1 border-b border-border/50">
                 <span className="text-muted-foreground flex items-center gap-2"><Tag className="w-4 h-4" />가격</span>
                 <span className="font-medium">{formatKRW(game.game_final_price)}</span>
               </div>
               <div className="flex items-center justify-between py-1 border-b border-border/50">
                 <span className="text-muted-foreground flex items-center gap-2"><Calendar className="w-4 h-4" />출시일</span>
                 <span className="font-medium">{new Date(game.release_date).toLocaleDateString()}</span>
               </div>
               <div className="flex items-center justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground flex items-center gap-2"><Gamepad className="w-4 h-4" />플랫폼</span>
                  <span className="font-medium text-right">
                    {[game.is_window && 'Win', game.is_mac && 'Mac', game.is_linux && 'Linux'].filter(Boolean).join(', ') || '-'}
                  </span>
               </div>
            </div>

            {/* 상세 메타 데이터 (개발사, 배급사 등) */}
            <div className="space-y-4 text-sm pt-2">
                {game.developers && game.developers.length > 0 && (
                  <div>
                    <strong className="text-foreground flex items-center gap-2 mb-1">
                       <User className="w-4 h-4 text-accent" /> 개발사
                    </strong>
                    <p className="text-muted-foreground pl-6">{game.developers.join(', ')}</p>
                  </div>
                )}
                {game.publishers && game.publishers.length > 0 && (
                   <div>
                    <strong className="text-foreground flex items-center gap-2 mb-1">
                       <Building2 className="w-4 h-4 text-accent" /> 배급사
                    </strong>
                    <p className="text-muted-foreground pl-6">{game.publishers.join(', ')}</p>
                  </div>
                )}
                 {game.supported_languages && game.supported_languages.length > 0 && (
                   <div>
                    <strong className="text-foreground flex items-center gap-2 mb-1">
                       <Globe className="w-4 h-4 text-accent" /> 지원 언어
                    </strong>
                    {/* 언어가 너무 많으면 3줄까지만 표시 */}
                    <p className="text-muted-foreground pl-6 line-clamp-3" title={game.supported_languages.join(', ')}>
                      {game.supported_languages.join(', ')}
                    </p>
                  </div>
                )}
            </div>

            {/* 태그 목록 */}
            {uniqueTags.length > 0 && (
              <div className="pt-4 border-t border-border">
                 <strong className="text-foreground flex items-center gap-2 mb-3">
                    <Hash className="w-4 h-4 text-accent" /> 태그
                 </strong>
                 <div className="flex flex-wrap gap-1.5">
                   {uniqueTags.slice(0, 20).map((tag, index) => (
                     <span 
                       key={`${tag}-${index}`} 
                       className="px-2.5 py-1 bg-background rounded-full text-xs text-muted-foreground border border-border hover:border-accent/50 transition-colors cursor-default"
                     >
                       #{tag}
                     </span>
                   ))}
                 </div>
              </div>
            )}

          </div>
        </div>
      </div>

      {/* --- 하단 유사한 게임 섹션 (기존과 동일) --- */}
      <Section title="유사한 게임">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {loading 
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : similarGames.map(g => (<GameCardWithWishlist key={g.game_id} game={g} />))
          }
        </div>
      </Section>
    </div>
  );
};

export default GameDetail;