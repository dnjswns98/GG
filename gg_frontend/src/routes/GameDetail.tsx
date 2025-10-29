import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Game, GameDetailResponse } from '@/types';
import { gameApi } from '@/api/gameApi';
import { getGames } from '@/mocks/api';
import Section from '@/components/Section';
import GameCard from '@/components/GameCard';
import SkeletonCard from '@/components/SkeletonCard';
import ImageWithFallback from '@/components/ImageWithFallback';
import { Star, Tag, Calendar, Gamepad, ThumbsUp, ThumbsDown, Clock, Users, Heart, ChevronLeft, ChevronRight } from 'lucide-react';
import EmptyState from '@/components/EmptyState';
import { FaWindows, FaApple, FaLinux } from 'react-icons/fa';
import { formatKRW } from '@/lib/utils';

/**
 * 백엔드 응답(camelCase)을 프론트엔드 타입(snake_case)으로 변환합니다.
 */
const convertToGameType = (response: GameDetailResponse): Game => {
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
    is_window: response.isWindow, // 수정: window → is_window
    is_mac: response.isMac, // 수정: mac → is_mac
    is_linux: response.isLinux, // 수정: linux → is_linux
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
    // 누락된 필수 속성 추가
    header_image: '', // 백엔드 응답에 없으므로 빈 문자열로 설정
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_deleted: false,
  };
};

/**
 * 게임 상세 정보 페이지 컴포넌트입니다.
 * 선택된 게임의 상세 정보와 유사한 게임 목록을 표시합니다.
 */
const GameDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [game, setGame] = useState<Game | null>(null);
  const [similarGames, setSimilarGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeScreenshot, setActiveScreenshot] = useState(0);
  const dragStartX = useRef<number | null>(null);

  useEffect(() => {
    /**
     * 컴포넌트가 마운트되거나 게임 ID가 변경될 때 게임 데이터를 가져옵니다.
     */
    const fetchGameData = async () => {
      if (!id) return;
      setLoading(true);
      setError(null);

      try {
        const numericId = parseInt(id, 10);

        // 게임 상세 정보와 미디어 정보를 동시에 호출
        const [gameData, mediaData] = await Promise.all([
          gameApi.getGameDetail(numericId),
          gameApi.getGameMedia(numericId),
        ]);

        // 두 응답을 병합하여 Game 객체 생성
        const convertedGame = convertToGameType(gameData);
        // mediaData가 null일 수 있음 (401 에러 등)
        convertedGame.header_image = mediaData?.headerImage || '';
        convertedGame.screenshots = mediaData?.screenshots || [];
        setGame(convertedGame);
        setActiveScreenshot(0);

        // 유사한 게임은 임시로 mock 데이터 사용 (추후 실제 API로 교체 가능)
        const similarData = await getGames({ limit: 4 });
        setSimilarGames(similarData);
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

  if (loading) {
    return <div className="text-center py-20">게임 정보를 불러오는 중...</div>;
  }

  if (error) {
    return <EmptyState message={error} />;
  }

  if (!game) {
    return <EmptyState message="게임을 찾을 수 없습니다." />;
  }

  const formatPlaytime = (minutes: number) => {
    if (minutes < 60) return `${minutes}분`;
    return `${(minutes / 60).toFixed(1)}시간`;
  }

  return (
    <div>
      {/* 게임 커버 이미지 및 제목 */}
      <div className="relative h-64 md:h-96 rounded-xl overflow-hidden mb-8">
        <ImageWithFallback src={game.header_image} alt={`${game.game_name} 커버`} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        <div className="absolute bottom-0 left-0 p-8">
           <h1 className="text-4xl md:text-5xl font-bold text-primary">{game.game_name}</h1>
           <p className="text-lg text-muted mt-2">{game.genres?.join(', ')}</p>
        </div>
        <button 
          onClick={(e) => {
            e.preventDefault();
            console.log(`Added ${game.game_name} to wishlist`);
          }}
          className="absolute top-4 right-4 p-2 bg-background/60 text-foreground rounded-full hover:bg-accent hover:text-accent-foreground transition-colors"
          aria-label="위시리스트에 추가"
        >
          <Heart className="w-6 h-6" />
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {/* 게임 개요 */}
          <Section title="게임 설명">
            <p className="text-muted leading-relaxed">{game.game_description}</p>
          </Section>
          {/* 스크린샷 */}
           <Section title="스크린샷">
            {game.screenshots && game.screenshots.length > 0 ? (
              <div className="space-y-4">
                <div
                  className="relative aspect-video bg-background rounded-xl overflow-hidden shadow-soft select-none"
                  onPointerDown={(e) => {
                    dragStartX.current = e.clientX;
                  }}
                  onPointerMove={(e) => {
                    if (dragStartX.current === null) return;
                    const delta = e.clientX - dragStartX.current;
                    if (Math.abs(delta) > 12) {
                      e.preventDefault();
                    }
                  }}
                  onPointerUp={(e) => {
                    if (dragStartX.current === null) return;
                    const delta = e.clientX - dragStartX.current;
                    if (Math.abs(delta) > 60) {
                      if (delta > 0) {
                        setActiveScreenshot((prev) => (prev - 1 + game.screenshots!.length) % game.screenshots!.length);
                      } else {
                        setActiveScreenshot((prev) => (prev + 1) % game.screenshots!.length);
                      }
                    }
                    dragStartX.current = null;
                  }}
                  onPointerLeave={() => {
                    dragStartX.current = null;
                  }}
                >
                  <ImageWithFallback
                    src={game.screenshots[activeScreenshot]}
                    alt={`스크린샷 ${activeScreenshot + 1}`}
                    className="w-full h-full object-cover pointer-events-none select-none"
                    draggable={false}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveScreenshot((prev) => (prev - 1 + game.screenshots!.length) % game.screenshots!.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-background/70 hover:bg-background text-foreground shadow-soft p-2 focus-ring"
                    aria-label="이전 스크린샷"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveScreenshot((prev) => (prev + 1) % game.screenshots!.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-background/70 hover:bg-background text-foreground shadow-soft p-2 focus-ring"
                    aria-label="다음 스크린샷"
                  >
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

                    if (start < 0) {
                      end += -start;
                      start = 0;
                    }
                    if (end > total) {
                      const diff = end - total;
                      start = Math.max(0, start - diff);
                      end = total;
                    }

                    const visibleIndexes = Array.from({ length: end - start }, (_, idx) => start + idx);

                    return visibleIndexes.map((index) => {
                      const screenshot = game.screenshots![index];
                      const isActive = index === activeScreenshot;
                      return (
                        <button
                          type="button"
                          key={`${screenshot}-${index}`}
                          onClick={() => setActiveScreenshot(index)}
                          className={`relative rounded-lg overflow-hidden border-2 transition-all duration-200 focus-ring ${isActive ? 'border-accent shadow-strong' : 'border-transparent opacity-70 hover:opacity-100'}`}
                        >
                          <ImageWithFallback
                            src={screenshot}
                            alt={`스크린샷 썸네일 ${index + 1}`}
                            className="w-24 h-16 md:w-28 md:h-20 object-cover pointer-events-none select-none"
                            draggable={false}
                          />
                          {isActive && (
                            <span className="absolute inset-0 ring-2 ring-offset-2 ring-accent/80 rounded-md pointer-events-none" />
                          )}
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
        </div>
        <div className="lg:col-span-1">
          {/* 게임 정보 및 '위시리스트' 버튼 */}
          <div className="bg-surface p-6 rounded-lg shadow-soft sticky top-24">

            <div className="space-y-4 text-sm text-muted-foreground">
               <div className="flex items-center gap-2"><Star className="w-5 h-5 text-yellow-400"/> <span><strong>평점:</strong> {game.rating} / 5.0</span></div>
               <div className="flex items-center gap-2"><Tag className="w-5 h-5 text-accent"/> <span><strong className="text-foreground">가격:</strong> {formatKRW(game.game_final_price)}</span></div>
               <div className="flex items-center gap-2"><Calendar className="w-5 h-5 text-accent"/> <span><strong className="text-foreground">출시일:</strong> {new Date(game.release_date).toLocaleDateString()}</span></div>
               <div className="flex items-center gap-2"><Gamepad className="w-5 h-5 text-accent"/> <span><strong className="text-foreground">플랫폼:</strong> {[game.is_window && 'Windows', game.is_mac && 'Mac', game.is_linux && 'Linux'].filter(Boolean).join(', ') || 'N/A'}</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* 유사한 게임 */}
      <Section title="유사한 게임">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {loading 
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : similarGames.map(g => <GameCard key={g.game_id} game={g} />)
          }
        </div>
      </Section>
    </div>
  );
};

export default GameDetail;
