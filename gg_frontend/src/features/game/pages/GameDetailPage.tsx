import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Game,
  GameDetailResponse,
  SimilarGameItem,
} from "@/features/game/types";
import { gameApi } from "@/features/game/api/gameApi";
import Section from "@/shared/components/Section";
import GameCardWithWishlist from "@/features/profile/components/GameCardWithWishlist";
import ReviewList from "@/features/profile/components/ReviewList";
import SkeletonCard from "@/shared/components/SkeletonCard";
import ImageWithFallback from "@/shared/components/ImageWithFallback";
import {
  Star,
  Calendar,
  Gamepad,
  Heart,
  ChevronLeft,
  ChevronRight,
  Building2,
  User,
  Hash,
  ExternalLink,
  Play,
} from "lucide-react";
import EmptyState from "@/shared/components/EmptyState";
import { formatKRW } from "@/shared/lib/utils";
import { useAuth } from "@/shared/contexts/AuthContext";
import { useWishlist } from "@/features/profile/hooks/useWishlist";
import { getSimilarGames } from "@/features/game/api/recommendationApi";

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
    header_image: "",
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
    game_description: item.explanation || "", // API에서 제공하는 설명 활용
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
  const [activeMedia, setActiveMedia] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const thumbnailScrollRef = useRef<HTMLDivElement>(null);
  const thumbnailRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const {
    isWishlisted: checkWishlisted,
    toggle,
    isLoading: wishlistLoading,
    isPending,
  } = useWishlist();
  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    return `${year}년 ${month}월 ${day}일`;
  };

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
          similarGamesPromise,
        ]);

        // 메인 게임 정보 변환 및 설정
        const convertedGame = convertToGameType(gameData);
        convertedGame.header_image = gameData.headerImage || "";
        setGame(convertedGame);
        setActiveMedia(0);

        // ✅ [최적화] 유사 게임 정보 변환 및 설정 (추가 API 호출 없음)
        if (similarResponse && similarResponse.items) {
          const convertedSimilarGames = similarResponse.items.map(
            convertSimilarToGameType
          );
          setSimilarGames(convertedSimilarGames);
        }
      } catch (err) {
        console.error("Failed to fetch game data:", err);
        setError("게임 정보를 불러오는데 실패했습니다.");
        setGame(null);
      } finally {
        setLoading(false);
      }
    };

    fetchGameData();
  }, [id]);

  // activeMedia 변경 시 해당 썸네일이 보이도록 스크롤
  useEffect(() => {
    const activeThumbnail = thumbnailRefs.current[activeMedia];
    const scrollContainer = thumbnailScrollRef.current;

    if (activeThumbnail && scrollContainer) {
      const scrollLeft = scrollContainer.scrollLeft;
      const thumbnailLeft = activeThumbnail.offsetLeft;
      const thumbnailWidth = activeThumbnail.offsetWidth;
      const containerWidth = scrollContainer.offsetWidth;

      // 썸네일이 왼쪽에 가려져 있으면
      if (thumbnailLeft < scrollLeft) {
        scrollContainer.scrollTo({
          left: thumbnailLeft - 12, // 약간의 여백
          behavior: "smooth",
        });
      }
      // 썸네일이 오른쪽에 가려져 있으면
      else if (thumbnailLeft + thumbnailWidth > scrollLeft + containerWidth) {
        scrollContainer.scrollTo({
          left: thumbnailLeft + thumbnailWidth - containerWidth + 12, // 약간의 여백
          behavior: "smooth",
        });
      }
    }
  }, [activeMedia]);

  const wishlisted = game ? checkWishlisted(game.game_id) : false;

  const toggleWishlist = useCallback(async () => {
    if (!game) return;
    if (!isLoggedIn) {
      navigate("/login");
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
        !wishlisted
      );
    } catch (err) {
      console.error("위시리스트 업데이트에 실패했습니다.", err);
    }
  }, [
    game,
    isLoggedIn,
    wishlistLoading,
    isPending,
    toggle,
    wishlisted,
    navigate,
  ]);

  const wishlistButtonDisabled = useMemo(
    () => wishlistLoading || isPending,
    [wishlistLoading, isPending]
  );

  if (loading)
    return <div className="text-center py-20">게임 정보를 불러오는 중...</div>;
  if (error) return <EmptyState message={error} />;
  if (!game) return <EmptyState message="게임을 찾을 수 없습니다." />;

  // --- 태그와 장르를 합쳐서 중복 제거 후 표시하기 위한 준비 ---
  const uniqueTags = Array.from(
    new Set([...(game.genres || []), ...(game.tags || [])])
  );

  return (
    <div>
      {/* 게임 제목 최상단 */}
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold text-primary mb-2">
          {game.game_name}
        </h1>
        <p className="text-lg text-muted-foreground">
          {game.genres?.join(", ")}
        </p>
      </div>

      {/* Epic Games Store 스타일 레이아웃 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        {/* 왼쪽 미디어 영역 */}
        <div className="lg:col-span-2">
          <div className="space-y-4">
            {(() => {
              const movies = game.movies || [];
              const screenshots = game.screenshots || [];

              // movies가 2개 이상이면 처음 2개만 앞에, 나머지는 screenshots 뒤로
              let allMedia: Array<{
                url: string;
                type: "video" | "screenshot";
              }>;
              if (movies.length >= 2) {
                const firstTwoMovies = movies.slice(0, 2);
                const remainingMovies = movies.slice(2);
                allMedia = [
                  ...firstTwoMovies.map((url) => ({
                    url,
                    type: "video" as const,
                  })),
                  ...screenshots.map((url) => ({
                    url,
                    type: "screenshot" as const,
                  })),
                  ...remainingMovies.map((url) => ({
                    url,
                    type: "video" as const,
                  })),
                ];
              } else {
                allMedia = [
                  ...movies.map((url) => ({ url, type: "video" as const })),
                  ...screenshots.map((url) => ({
                    url,
                    type: "screenshot" as const,
                  })),
                ];
              }

              if (allMedia.length === 0) {
                return (
                  <p className="text-muted-foreground">
                    등록된 미디어가 없습니다.
                  </p>
                );
              }

              const currentMedia = allMedia[activeMedia];
              const isVideo = currentMedia.type === "video";

              return (
                <div className="space-y-4">
                  <div
                    className="relative aspect-video bg-background rounded-xl overflow-hidden shadow-soft select-none"
                    onPointerDown={(e) => {
                      // 비디오 컨트롤 영역이 아닐 때만 드래그 시작
                      const target = e.target as HTMLElement;
                      if (
                        target.tagName === "VIDEO" ||
                        target.closest("video")
                      ) {
                        // 비디오 컨트롤 영역을 클릭한 경우 드래그 시작하지 않음
                        return;
                      }
                      dragStartX.current = e.clientX;
                    }}
                    onPointerMove={(e) => {
                      if (dragStartX.current === null) return;
                      if (Math.abs(e.clientX - dragStartX.current) > 12)
                        e.preventDefault();
                    }}
                    onPointerUp={(e) => {
                      if (dragStartX.current === null) return;
                      const delta = e.clientX - dragStartX.current;
                      if (Math.abs(delta) > 60) {
                        if (delta > 0)
                          setActiveMedia(
                            (prev) =>
                              (prev - 1 + allMedia.length) % allMedia.length
                          );
                        else
                          setActiveMedia(
                            (prev) => (prev + 1) % allMedia.length
                          );
                      }
                      dragStartX.current = null;
                    }}
                    onPointerLeave={() => {
                      dragStartX.current = null;
                    }}
                  >
                    {isVideo ? (
                      <video
                        key={currentMedia.url}
                        src={currentMedia.url}
                        className="w-full h-full object-cover select-none"
                        controls
                        playsInline
                        autoPlay
                        muted
                      />
                    ) : (
                      <ImageWithFallback
                        src={currentMedia.url}
                        alt={`스크린샷 ${activeMedia + 1}`}
                        className="w-full h-full object-cover pointer-events-none select-none"
                        draggable={false}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMedia(
                          (prev) =>
                            (prev - 1 + allMedia.length) % allMedia.length
                        )
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-background/70 hover:bg-background text-foreground shadow-soft p-2 focus-ring"
                      aria-label="이전 미디어"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMedia((prev) => (prev + 1) % allMedia.length)
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-background/70 hover:bg-background text-foreground shadow-soft p-2 focus-ring"
                      aria-label="다음 미디어"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  </div>
                  <div className="relative">
                    <div
                      ref={thumbnailScrollRef}
                      className="flex gap-3 overflow-x-auto pb-2 scroll-smooth"
                      style={{
                        scrollbarColor: "rgba(128, 128, 128, 0.5) transparent",
                      }}
                    >
                      {allMedia.map((mediaItem, index) => {
                        const isActive = index === activeMedia;
                        const isVideoItem = mediaItem.type === "video";
                        return (
                          <button
                            ref={(el) => {
                              thumbnailRefs.current[index] = el;
                            }}
                            type="button"
                            key={`${mediaItem.url}-${index}`}
                            onClick={() => setActiveMedia(index)}
                            className={`relative flex-shrink-0 rounded-lg overflow-hidden border-2 transition-all duration-200 focus-ring ${
                              isActive
                                ? "border-accent shadow-strong"
                                : "border-transparent opacity-70 hover:opacity-100"
                            }`}
                          >
                            {isVideoItem ? (
                              <div className="relative w-24 h-16 md:w-28 md:h-20 bg-background rounded-lg overflow-hidden">
                                <video
                                  src={mediaItem.url}
                                  className="w-full h-full object-cover pointer-events-none select-none"
                                  muted
                                  playsInline
                                  preload="metadata"
                                />
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/30">
                                  <Play
                                    className="w-8 h-8 text-white drop-shadow-lg"
                                    fill="currentColor"
                                  />
                                </div>
                              </div>
                            ) : (
                              <ImageWithFallback
                                src={mediaItem.url}
                                alt={`썸네일 ${index + 1}`}
                                className="w-24 h-16 md:w-28 md:h-20 object-cover pointer-events-none select-none"
                                draggable={false}
                              />
                            )}
                            {isActive && (
                              <span className="absolute inset-0 ring-2 ring-offset-2 ring-accent/80 rounded-md pointer-events-none" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 게임 설명 */}
            <div className="mt-8">
              <h2 className="text-2xl font-bold mb-4">게임 설명</h2>
              <div
                className="text-muted-foreground leading-relaxed space-y-4"
                dangerouslySetInnerHTML={{ __html: game.game_description }}
              />
            </div>
          </div>
        </div>

        {/* 오른쪽 게임 정보 영역 */}
        <div className="lg:col-span-1">
          <div className="space-y-6">
            {/* 게임 헤더 이미지 */}
            <div className="relative h-48 rounded-xl overflow-hidden mb-4">
              <ImageWithFallback
                src={game.header_image}
                alt={`${game.game_name} 커버`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
              {isLoggedIn && (
                <button
                  onClick={toggleWishlist}
                  disabled={wishlistButtonDisabled}
                  className="absolute top-4 right-4 p-2 bg-background/60 text-foreground rounded-full hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-60"
                  aria-label={
                    wishlisted ? "위시리스트에서 제거" : "위시리스트에 추가"
                  }
                >
                  <Heart
                    className="w-6 h-6"
                    fill={wishlisted ? "currentColor" : "none"}
                  />
                </button>
              )}
            </div>

            {/* 가격 및 구매 버튼 */}
            <div className="bg-surface p-6 rounded-lg shadow-soft space-y-4">
              <div className="text-2xl font-bold text-primary">
                {formatKRW(game.game_final_price)}
              </div>

              <div className="space-y-3">
                <a
                  href={`https://store.steampowered.com/app/${game.game_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 p-4 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-all duration-200"
                >
                  <Gamepad className="w-5 h-5" />
                  <span>스팀에서 구매</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>

            {/* 게임 정보 */}
            <div className="bg-surface p-6 rounded-lg shadow-soft space-y-4">
              <h3 className="font-bold text-lg mb-4">게임 정보</h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Star className="w-4 h-4" />
                    평점
                  </span>
                  <span className="font-medium">
                    {game.rating != null
                      ? Number(game.rating).toFixed(1)
                      : "N/A"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    출시일
                  </span>
                  <span className="font-medium">
                    {formatDate(game.release_date)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Gamepad className="w-4 h-4" />
                    플랫폼
                  </span>
                  <span className="font-medium text-right">
                    {[
                      game.is_window && "Win",
                      game.is_mac && "Mac",
                      game.is_linux && "Linux",
                    ]
                      .filter(Boolean)
                      .join(", ") || "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* 개발사/배급사 정보 */}
            <div className="bg-surface p-6 rounded-lg shadow-soft space-y-4">
              {game.developers && game.developers.length > 0 && (
                <div>
                  <strong className="text-foreground flex items-center gap-2 mb-2">
                    <User className="w-4 h-4 text-accent" /> 개발사
                  </strong>
                  <p className="text-muted-foreground text-sm">
                    {game.developers.join(", ")}
                  </p>
                </div>
              )}
              {game.publishers && game.publishers.length > 0 && (
                <div>
                  <strong className="text-foreground flex items-center gap-2 mb-2">
                    <Building2 className="w-4 h-4 text-accent" /> 배급사
                  </strong>
                  <p className="text-muted-foreground text-sm">
                    {game.publishers.join(", ")}
                  </p>
                </div>
              )}
            </div>

            {/* 태그 목록 */}
            {uniqueTags.length > 0 && (
              <div className="bg-surface p-6 rounded-lg shadow-soft">
                <strong className="text-foreground flex items-center gap-2 mb-3">
                  <Hash className="w-4 h-4 text-accent" /> 태그
                </strong>
                <div className="flex flex-wrap gap-1.5">
                  {uniqueTags.slice(0, 15).map((tag, index) => (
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

      {/* 리뷰 섹션 */}
      <Section title="리뷰">
        <ReviewList gameId={game.game_id} />
      </Section>

      {/* 유사한 게임 섹션 */}
      <Section title="유사한 게임">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : similarGames.map((g) => (
                <GameCardWithWishlist key={g.game_id} game={g} />
              ))}
        </div>
      </Section>
    </div>
  );
};

export default GameDetail;
