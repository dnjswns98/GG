import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "react-router-dom";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from "recharts";
import { Game } from "@/features/game/types";
import ProfileHeader from "@/features/profile/components/ProfileHeader";
import Section from "@/shared/components/Section";
import GameCardWithWishlist, {
  GameCardWithWishlistProps,
} from "@/features/profile/components/GameCardWithWishlist";
import SkeletonCard from "@/shared/components/SkeletonCard";
import EmptyState from "@/shared/components/EmptyState";
import { useAuth } from "@/shared/contexts/AuthContext";
import { useLibrary } from "@/shared/contexts/LibraryContext";
import {
  wishlistItemToGame,
  libraryItemToGame,
  dedupeGamesById,
} from "@/features/profile/lib/userGameMappers";
import MyReviewCard from "@/features/profile/components/MyReviewCard";
import MyLikedReviewCard from "@/features/profile/components/MyLikedReviewCard";
import type {
  MyReviewListItem,
  MyLikedReviewItem,
  UserSummary,
} from "@/features/profile/types";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/shared/components/ui/pagination";
import { useWishlist } from "@/features/profile/hooks/useWishlist";
import { useMyReviews } from "@/features/profile/hooks/useMyReviews";
import { useMyLikedReviews } from "@/features/profile/hooks/useMyLikedReviews";
import { useUserSummary } from "@/features/profile/hooks/useUserSummary";
import { userApi } from "@/features/profile/api/userApi";

// 파이 차트 색상 배열
const CHART_COLORS = [
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#6366f1",
  "#14b8a6",
  "#f97316",
];

// 각도 계산용 상수
const RADIAN = Math.PI / 180;

// 라벨 y좌표 캐시
const labelYPositionsCache = new Map<string, Map<string, number>>();

// 타입 보강(필요 필드만)
type LabelDatum = { name: string; value: number };
type PieLabelProps = {
  cx: number;
  cy: number;
  midAngle: number;
  outerRadius: number;
  name: string;
  value: number;
  index?: number;
  fill?: string;
  percent?: number; // 0~1
  payload?: any;
  hours?: number; // 시간 데이터
};

// 공통 캐시 키
const cacheKey = (chartKey: string, len: number) => `${chartKey}:${len}`;

/**
 * 레이블 y좌표만 조정하여 충돌을 방지합니다(합계 기반 각도).
 */
const calculateAdjustedYPositions = (
  data: LabelDatum[],
  cx: number,
  cy: number,
  outerRadius: number,
  chartKey: string
) => {
  const LABEL_HEIGHT = 22;
  const MIN_GAP = 4;

  // 필터링 이후 남은 값 합계 기준
  const sum =
    data.reduce((s, d) => s + (Number.isFinite(d.value) ? d.value : 0), 0) || 1;

  let accDeg = 0;
  const positions = data.map((item) => {
    const angleDeg = (item.value / sum) * 360;
    const midAngleDeg = accDeg + angleDeg / 2;
    accDeg += angleDeg;

    // 5% 미만을 소조각으로 간주
    const isSmall = item.value / sum < 0.05;
    const labelRadius = isSmall ? outerRadius + 50 : outerRadius + 35;

    const x = cx + labelRadius * Math.cos(-midAngleDeg * RADIAN);
    const y = cy + labelRadius * Math.sin(-midAngleDeg * RADIAN);

    return { name: item.name, x, y };
  });

  // 좌/우 분리 후 y 충돌 보정
  const left = positions.filter((p) => p.x < cx).sort((a, b) => a.y - b.y);
  const right = positions.filter((p) => p.x >= cx).sort((a, b) => a.y - b.y);

  const adjustY = (labels: typeof positions) => {
    for (let i = 1; i < labels.length; i++) {
      const prev = labels[i - 1];
      const curr = labels[i];
      const gap = curr.y - prev.y;
      if (gap < LABEL_HEIGHT + MIN_GAP) {
        curr.y = prev.y + LABEL_HEIGHT + MIN_GAP;
      }
    }
  };

  adjustY(left);
  adjustY(right);

  const adjustedYMap = new Map<string, number>();
  [...left, ...right].forEach((item) => adjustedYMap.set(item.name, item.y));

  labelYPositionsCache.set(chartKey, adjustedYMap);
  return adjustedYMap;
};

const renderOuterLabel = (props: PieLabelProps, chartKey: string) => {
  const {
    cx,
    cy,
    midAngle,
    outerRadius,
    name,
    value,
    index,
    fill,
    percent,
    hours,
  } = props;

  const isSmall = typeof percent === "number" ? percent < 0.05 : value < 5;
  const labelRadius = isSmall ? outerRadius + 50 : outerRadius + 35;

  const x = cx + labelRadius * Math.cos(-midAngle * RADIAN);
  let y = cy + labelRadius * Math.sin(-midAngle * RADIAN);

  const adjustedYMap = labelYPositionsCache.get(chartKey);
  if (adjustedYMap?.has(name)) {
    y = adjustedYMap.get(name)!;
  }

  const lineStartX = cx + outerRadius * Math.cos(-midAngle * RADIAN);
  const lineStartY = cy + outerRadius * Math.sin(-midAngle * RADIAN);

  const isLeft = x < cx;
  const color =
    fill ??
    (typeof index === "number"
      ? CHART_COLORS[index % CHART_COLORS.length]
      : "#94a3b8");

  const fontSize = isSmall ? 14 : 16;
  const fontWeight: "normal" | "bold" = isSmall ? "normal" : "bold";

  // hours가 있으면 시간으로, 없으면 % 로 표시
  const labelText =
    typeof hours === "number"
      ? `${hours}시간`
      : typeof percent === "number"
      ? `${(percent * 100).toFixed(1).replace(/\.0$/, "")}%`
      : `${value}%`;

  return (
    <g>
      <line
        x1={lineStartX}
        y1={lineStartY}
        x2={x}
        y2={y}
        stroke="#64748b"
        strokeWidth={1}
      />
      <text
        x={x}
        y={y}
        fill={color}
        textAnchor={isLeft ? "end" : "start"}
        dominantBaseline="central"
        fontSize={fontSize}
        fontWeight={fontWeight}
      >
        {`${name} ${labelText}`}
      </text>
    </g>
  );
};

/**
 * 사용자 프로필 페이지 컴포넌트입니다.
 * 사용자 정보, '위시리스트'에 담은 게임 목록, 라이브러리 게임 목록을 표시합니다.
 */
const Profile = () => {
  const { username } = useParams<{ username: string }>();
  const { user: authUser } = useAuth();
  const { isGameOwned } = useLibrary();
  const [wishlistGames, setWishlistGames] = useState<Game[]>([]);
  const [myReviews, setMyReviews] = useState<MyReviewListItem[]>([]);
  const [myLikedReviews, setMyLikedReviews] = useState<MyLikedReviewItem[]>([]);
  const [userSummary, setUserSummary] = useState<UserSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [activeChartTab, setActiveChartTab] = useState<
    "owned" | "total" | "recent"
  >("owned");
  const [myReviewsPage, setMyReviewsPage] = useState(0);
  const [myReviewsTotalPages, setMyReviewsTotalPages] = useState(0);
  const [likedReviewsPage, setLikedReviewsPage] = useState(0);
  const [likedReviewsTotalPages, setLikedReviewsTotalPages] = useState(0);
  const myReviewsRef = useRef<HTMLDivElement>(null);
  const likedReviewsRef = useRef<HTMLDivElement>(null);

  const shouldFetchLibrary =
    Boolean(authUser) && (!username || username === authUser?.user_name);
  const {
    data: fetchedLibraryGames = [],
    isLoading: libraryLoading,
    error: libraryFetchError,
  } = useQuery<Game[]>({
    queryKey: ["profileLibrary", authUser?.user_name],
    queryFn: async () => {
      const response = await userApi.getLibrary({
        page: 0,
        size: 50,
        sort: "ownedPlaytimeForever",
        order: "desc",
      });
      return dedupeGamesById(response.content.map(libraryItemToGame));
    },
    enabled: shouldFetchLibrary,
    staleTime: 1000 * 60 * 5,
  });
  const libraryGames = fetchedLibraryGames;

  useEffect(() => {
    if (!authUser) {
      setIsAuthChecked(true);
      setError(null);
      return;
    }

    setIsAuthChecked(true);

    if (username && username !== authUser.user_name) {
      setError("본인 계정만 조회할 수 있습니다.");
    } else {
      setError(null);
    }
  }, [authUser, username]);

  useEffect(() => {
    if (libraryFetchError) {
      console.error("Failed to load profile library:", libraryFetchError);
      setError(
        "프로필 데이터를 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요."
      );
    }
  }, [libraryFetchError]);

  const isProfileLoading =
    !isAuthChecked || (shouldFetchLibrary && libraryLoading);

  // React Query 훅을 사용해 데이터 구독 (중복 호출 방지 + staleTime 적용)
  const { wishlist } = useWishlist();
  const { data: myReviewsPageData } = useMyReviews(myReviewsPage, 5);
  const { data: likedReviewsPageData } = useMyLikedReviews(likedReviewsPage, 5);
  const { data: userSummaryData } = useUserSummary();

  // 훅 데이터가 갱신되면 화면 상태 반영
  useEffect(() => {
    setWishlistGames((prev) => {
      const safeWishlist = Array.isArray(wishlist) ? wishlist : [];
      const mapped = dedupeGamesById(safeWishlist.map(wishlistItemToGame));
      if (
        prev.length === mapped.length &&
        prev.every((game, idx) => game.game_id === mapped[idx].game_id)
      ) {
        return prev;
      }
      return mapped;
    });
  }, [wishlist]);

  useEffect(() => {
    if (myReviewsPageData) {
      setMyReviews(myReviewsPageData.content || []);
      setMyReviewsTotalPages(myReviewsPageData.totalPages || 0);
    }
  }, [myReviewsPageData]);

  useEffect(() => {
    if (likedReviewsPageData) {
      setMyLikedReviews(likedReviewsPageData.content || []);
      setLikedReviewsTotalPages(likedReviewsPageData.totalPages || 0);
    }
  }, [likedReviewsPageData]);

  useEffect(() => {
    if (userSummaryData) {
      setUserSummary(userSummaryData);
    }
  }, [userSummaryData]);

  /**
   * 리뷰 페이지 변경 핸들러
   */
  const handleMyReviewsPageChange = (newPage: number) => {
    setMyReviewsPage(newPage);
    setTimeout(() => {
      myReviewsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  };

  const handleLikedReviewsPageChange = (newPage: number) => {
    setLikedReviewsPage(newPage);
    setTimeout(() => {
      likedReviewsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  };

  /**
   * 게임 그리드를 렌더링하는 헬퍼 함수입니다.
   * @param games - 표시할 게임 배열
   * @param emptyMessage - 게임이 없을 때 표시할 메시지
   * @param seeMoreLink - 더보기 링크 (10개 초과 시 사용)
   * @param getWishlistProps - 위시리스트 props 생성 함수
   * @param showPlaytime - 가격 대신 플레이타임 표시 여부
   */
  const renderGameGrid = (
    games: Game[],
    emptyMessage: string,
    seeMoreLink: string,
    getWishlistProps?: (game: Game) => Partial<GameCardWithWishlistProps>,
    showPlaytime: boolean = false
  ) => {
    if (isProfileLoading) {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      );
    }
    if (games.length === 0) {
      return <EmptyState message={emptyMessage} />;
    }

    const hasMore = games.length > 10;
    const displayGames = hasMore ? games.slice(0, 9) : games.slice(0, 10);
    const remainingCount = games.length - 9;

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {displayGames.map((game) => {
          const wishlistProps = getWishlistProps?.(game) ?? {};
          return (
            <GameCardWithWishlist
              key={game.game_id}
              game={game}
              initialWishlisted={wishlistProps.initialWishlisted}
              onWishlistChange={wishlistProps.onWishlistChange}
              isOwned={showPlaytime || isGameOwned(game.game_id)}
              showPlaytime={showPlaytime}
            />
          );
        })}
        {hasMore && (
          <Link
            to={seeMoreLink}
            className="bg-card rounded-lg overflow-hidden shadow-soft hover:shadow-strong transition-all duration-300 flex items-center justify-center relative group cursor-pointer focus-ring"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-accent/20 to-accent/5" />
            <div className="relative z-10 text-center p-6">
              <p className="text-2xl font-bold text-accent">
                +{remainingCount}
              </p>
              <p className="text-sm text-muted-foreground mt-1">더보기</p>
            </div>
          </Link>
        )}
      </div>
    );
  };

  if (!isAuthChecked) {
    return <div className="text-muted-foreground">프로필 로딩 중...</div>;
  }

  if (!authUser) {
    return <EmptyState message="프로필을 확인하려면 먼저 로그인해주세요." />;
  }

  if (isProfileLoading) {
    return <div className="text-muted-foreground">프로필 로딩 중...</div>;
  }

  if (error) {
    return <EmptyState message={error} />;
  }

  const profileUsername = authUser.user_name;

  return (
    <div>
      <ProfileHeader
        user={authUser}
        wishlistCount={wishlistGames.length}
        libraryCount={libraryGames.length}
        userSummary={userSummary || undefined}
      />
      <div className="mt-12">
        {userSummary && userSummary.ownedGenreRatio.length > 0 && (
          <Section title="활동 통계">
            <div className="bg-surface p-6 rounded-lg border border-lines">
              {/* 탭 버튼 */}
              <div className="flex flex-wrap gap-3 mb-6">
                <button
                  onClick={() => setActiveChartTab("owned")}
                  className={`px-5 py-3 rounded-lg text-sm transition-all duration-200 ${
                    activeChartTab === "owned"
                      ? "bg-accent text-white font-bold border-2 border-accent shadow-md scale-105"
                      : "bg-muted/50 text-muted-foreground/70 font-semibold hover:bg-muted hover:text-muted-foreground border-2 border-transparent"
                  }`}
                >
                  보유 게임 비율
                </button>
                <button
                  onClick={() => setActiveChartTab("total")}
                  className={`px-5 py-3 rounded-lg text-sm transition-all duration-200 ${
                    activeChartTab === "total"
                      ? "bg-accent text-white font-bold border-2 border-accent shadow-md scale-105"
                      : "bg-muted/50 text-muted-foreground/70 font-semibold hover:bg-muted hover:text-muted-foreground border-2 border-transparent"
                  }`}
                >
                  총 플레이타임 비율
                </button>
                <button
                  onClick={() => setActiveChartTab("recent")}
                  className={`px-5 py-3 rounded-lg text-sm transition-all duration-200 ${
                    activeChartTab === "recent"
                      ? "bg-accent text-white font-bold border-2 border-accent shadow-md scale-105"
                      : "bg-muted/50 text-muted-foreground/70 font-semibold hover:bg-muted hover:text-muted-foreground border-2 border-transparent"
                  }`}
                >
                  최근 2주 플레이타임 비율
                </button>
              </div>

              {/* 차트 영역 */}
              <div className="mt-4">
                {activeChartTab === "owned" &&
                  (() => {
                    const ownedData: LabelDatum[] = userSummary.ownedGenreRatio
                      // .slice(0, 6)
                      .map((item) => ({ name: item.genre, value: item.ratio })) // ratio가 %단위라고 가정
                      .filter((item) => item.value >= 1);

                    const key = cacheKey("owned", ownedData.length);
                    // ResponsiveContainer 높이 600 → cx, cy = 300 / outerRadius = 150
                    calculateAdjustedYPositions(ownedData, 300, 300, 150, key);

                    return (
                      <ResponsiveContainer width="100%" height={600}>
                        <PieChart>
                          <Pie
                            data={ownedData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={150}
                            label={(p) =>
                              renderOuterLabel(p as PieLabelProps, key)
                            }
                            labelLine={false}
                          >
                            {ownedData.map((_, index) => (
                              <Cell
                                key={`cell-owned-${index}`}
                                fill={CHART_COLORS[index % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(v: number, n: string) => [`${v}%`, n]}
                          />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    );
                  })()}

                {activeChartTab === "total" &&
                  (() => {
                    // const top6 = userSummary.ownedGenreRatio.slice(0, 6);
                    // const totalPlaytimeSum = top6.reduce(
                    //   (sum, item) => sum + item.totalPlaytime,
                    //   0
                    // );

                    const totalPlaytimeSum = userSummary.ownedGenreRatio.reduce(
                      (sum, item) => sum + item.totalPlaytime,
                      0
                    );

                    // const totalData = top6
                    //   .map((item) => ({
                    //     name: item.genre,
                    //     value:
                    //       totalPlaytimeSum > 0
                    //         ? Math.round(
                    //             (item.totalPlaytime / totalPlaytimeSum) * 1000
                    //           ) / 10
                    //         : 0,
                    //     hours: item.totalPlaytime,
                    //   }))
                    //   .filter((item) => item.value >= 1);

                    const totalData = userSummary.ownedGenreRatio
                      .map((item) => ({
                        name: item.genre,
                        value:
                          totalPlaytimeSum > 0
                            ? Math.round(
                              (item.totalPlaytime / totalPlaytimeSum) * 1000
                            ) / 10
                          : 0,
                        hours: item.totalPlaytime,
                      }))
                    .filter((item) => item.value >= 1);

                    const labelData: LabelDatum[] = totalData.map(
                      ({ name, value }) => ({ name, value })
                    );

                    const key = cacheKey("total", labelData.length);
                    calculateAdjustedYPositions(labelData, 300, 300, 150, key);

                    return (
                      <ResponsiveContainer width="100%" height={600}>
                        <PieChart>
                          <Pie
                            data={totalData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={150}
                            label={(p) =>
                              renderOuterLabel(
                                {
                                  ...(p as PieLabelProps),
                                  hours: (p as any).hours,
                                },
                                key
                              )
                            }
                            labelLine={false}
                          >
                            {totalData.map((_, index) => (
                              <Cell
                                key={`cell-total-${index}`}
                                fill={CHART_COLORS[index % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(v: number, n: string) => [`${v}%`, n]}
                          />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    );
                  })()}

                {activeChartTab === "recent" &&
                  (() => {
                    // const top6 = userSummary.ownedGenreRatio.slice(0, 6);
                    // const recentPlaytimeSum = top6.reduce(
                    //   (sum, item) => sum + item.recentPlaytime,
                    //   0
                    // );

                    const recentPlaytimeSum = userSummary.ownedGenreRatio.reduce(
                      (sum, item) => sum + item.recentPlaytime,
                      0
                    );

                    if (recentPlaytimeSum === 0) {
                      return (
                        // 높이를 600px로 잡아주어 차트 영역만큼 공간을 차지하게 하고,
                        // flex를 사용해 정중앙에 글씨가 오도록 했습니다.
                        <div className="h-[600px] flex flex-col items-center justify-center text-muted-foreground">
                          <p className="text-lg font-medium">
                            최근 2주간 플레이 한 게임이 없습니다.
                          </p>
                          <p className="text-sm mt-2">
                            게임을 즐기고 프로필을 채워보세요!
                          </p>
                        </div>
                      );
                    }

                    const recentData = userSummary.ownedGenreRatio
                      .map((item) => ({
                        name: item.genre,
                        value:
                          recentPlaytimeSum > 0
                            ? Math.round(
                                (item.recentPlaytime / recentPlaytimeSum) * 1000
                              ) / 10
                            : 0,
                        hours: item.recentPlaytime,
                      }))
                      .filter((item) => item.value >= 1);

                    const labelData: LabelDatum[] = recentData.map(
                      ({ name, value }) => ({ name, value })
                    );

                    const key = cacheKey("recent", labelData.length);
                    calculateAdjustedYPositions(labelData, 300, 300, 150, key);

                    return (
                      <ResponsiveContainer width="100%" height={600}>
                        <PieChart>
                          <Pie
                            data={recentData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={150}
                            label={(p) =>
                              renderOuterLabel(
                                {
                                  ...(p as PieLabelProps),
                                  hours: (p as any).hours,
                                },
                                key
                              )
                            }
                            labelLine={false}
                          >
                            {recentData.map((_, index) => (
                              <Cell
                                key={`cell-recent-${index}`}
                                fill={CHART_COLORS[index % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(v: number, n: string) => [`${v}%`, n]}
                          />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    );
                  })()}
              </div>
            </div>
          </Section>
        )}
        <div className="mt-8">
          <Section
            title="위시리스트"
            seeMoreLink={
              wishlistGames.length > 10
                ? undefined
                : `/profile/${profileUsername}/wishlist`
            }
          >
            {renderGameGrid(
              wishlistGames,
              "아직 위시리스트에 담은 게임이 없습니다. 탐색을 시작해보세요.",
              `/profile/${profileUsername}/wishlist`,
              (game) => ({
                initialWishlisted: true,
                onWishlistChange: (next) => {
                  if (!next) {
                    setWishlistGames((prev) =>
                      prev.filter((g) => g.game_id !== game.game_id)
                    );
                  }
                },
              }),
              false
            )}
          </Section>
          <Section
            title="라이브러리"
            seeMoreLink={
              libraryGames.length > 10
                ? undefined
                : `/profile/${profileUsername}/library`
            }
          >
            {renderGameGrid(
              libraryGames,
              "라이브러리에 게임이 없습니다.",
              `/profile/${profileUsername}/library`,
              undefined,
              true
            )}
          </Section>
          <div ref={myReviewsRef}>
            <Section title="내가 쓴 리뷰">
              {isProfileLoading ? (
                <div className="text-muted-foreground">
                  리뷰를 불러오는 중...
                </div>
              ) : myReviews.length === 0 ? (
                <EmptyState message="아직 작성한 리뷰가 없습니다." />
              ) : (
                <>
                  <div className="space-y-3">
                    {myReviews.map((review) => (
                      <MyReviewCard key={review.reviewId} review={review} />
                    ))}
                  </div>
                  {myReviewsTotalPages > 1 && (
                    <Pagination className="mt-6">
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            onClick={() =>
                              handleMyReviewsPageChange(
                                Math.max(0, myReviewsPage - 1)
                              )
                            }
                            className={
                              myReviewsPage === 0
                                ? "pointer-events-none opacity-50"
                                : "cursor-pointer"
                            }
                          />
                        </PaginationItem>
                        {Array.from({ length: myReviewsTotalPages }, (_, i) => (
                          <PaginationItem key={i}>
                            <PaginationLink
                              onClick={() => handleMyReviewsPageChange(i)}
                              isActive={myReviewsPage === i}
                              className="cursor-pointer"
                            >
                              {i + 1}
                            </PaginationLink>
                          </PaginationItem>
                        ))}
                        <PaginationItem>
                          <PaginationNext
                            onClick={() =>
                              handleMyReviewsPageChange(
                                Math.min(
                                  myReviewsTotalPages - 1,
                                  myReviewsPage + 1
                                )
                              )
                            }
                            className={
                              myReviewsPage >= myReviewsTotalPages - 1
                                ? "pointer-events-none opacity-50"
                                : "cursor-pointer"
                            }
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  )}
                </>
              )}
            </Section>
          </div>
          <div ref={likedReviewsRef}>
            <Section title="도움돼요 누른 리뷰">
              {isProfileLoading ? (
                <div className="text-muted-foreground">
                  리뷰를 불러오는 중...
                </div>
              ) : myLikedReviews.length === 0 ? (
                <EmptyState message="아직 도움돼요를 누른 리뷰가 없습니다." />
              ) : (
                <>
                  <div className="space-y-3">
                    {myLikedReviews.map((review) => (
                      <MyLikedReviewCard
                        key={review.reviewId}
                        review={review}
                      />
                    ))}
                  </div>
                  {likedReviewsTotalPages > 1 && (
                    <Pagination className="mt-6">
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            onClick={() =>
                              handleLikedReviewsPageChange(
                                Math.max(0, likedReviewsPage - 1)
                              )
                            }
                            className={
                              likedReviewsPage === 0
                                ? "pointer-events-none opacity-50"
                                : "cursor-pointer"
                            }
                          />
                        </PaginationItem>
                        {Array.from(
                          { length: likedReviewsTotalPages },
                          (_, i) => (
                            <PaginationItem key={i}>
                              <PaginationLink
                                onClick={() => handleLikedReviewsPageChange(i)}
                                isActive={likedReviewsPage === i}
                                className="cursor-pointer"
                              >
                                {i + 1}
                              </PaginationLink>
                            </PaginationItem>
                          )
                        )}
                        <PaginationItem>
                          <PaginationNext
                            onClick={() =>
                              handleLikedReviewsPageChange(
                                Math.min(
                                  likedReviewsTotalPages - 1,
                                  likedReviewsPage + 1
                                )
                              )
                            }
                            className={
                              likedReviewsPage >= likedReviewsTotalPages - 1
                                ? "pointer-events-none opacity-50"
                                : "cursor-pointer"
                            }
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  )}
                </>
              )}
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
