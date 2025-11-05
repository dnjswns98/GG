import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Game } from '@/features/game/types';
import ProfileHeader from '@/features/profile/components/ProfileHeader';
import Section from '@/shared/components/Section';
import GameCardWithWishlist, { GameCardWithWishlistProps } from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useLibrary } from '@/shared/contexts/LibraryContext';
import { userApi } from '@/features/profile/api/userApi';
import { reviewApi } from '@/features/profile/api/reviewApi';
import { wishlistItemToGame, libraryItemToGame } from '@/features/profile/lib/userGameMappers';
import MyReviewCard from '@/features/profile/components/MyReviewCard';
import MyLikedReviewCard from '@/features/profile/components/MyLikedReviewCard';
import type { MyReviewListItem, MyLikedReviewItem, UserSummary } from '@/features/profile/types';

/**
 * 사용자 프로필 페이지 컴포넌트입니다.
 * 사용자 정보, '위시리스트'에 담은 게임 목록, 라이브러리 게임 목록을 표시합니다.
 */
const Profile = () => {
  const { username } = useParams<{ username: string }>();
  const { user: authUser } = useAuth();
  const { isGameOwned } = useLibrary();
  const [wishlistGames, setWishlistGames] = useState<Game[]>([]);
  const [libraryGames, setLibraryGames] = useState<Game[]>([]);
  const [myReviews, setMyReviews] = useState<MyReviewListItem[]>([]);
  const [myLikedReviews, setMyLikedReviews] = useState<MyLikedReviewItem[]>([]);
  const [userSummary, setUserSummary] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSyncingLibrary, setIsSyncingLibrary] = useState(false);
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    const fetchProfileData = async () => {
      if (!authUser) {
        setIsAuthChecked(true);
        setLoading(false);
        return;
      }

      setIsAuthChecked(true);

      if (username && username !== authUser.user_name) {
        setError('본인 계정만 조회할 수 있습니다.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        setIsSyncingLibrary(true);
        await userApi.syncLibrary().catch(() => undefined);
        setIsSyncingLibrary(false);

        const fetchLibraryWithRetry = async (retries = 3, delayMs = 700) => {
          for (let attempt = 0; attempt < retries; attempt += 1) {
            const libraryData = await userApi.getLibrary();
            if (libraryData.length > 0 || attempt === retries - 1) {
              return libraryData;
            }
            await new Promise((resolve) => setTimeout(resolve, delayMs));
          }
          return [];
        };

        const [wishlistData, libraryData, reviewsData, likedReviewsData, summaryData] = await Promise.all([
          userApi.getWishlist(),
          fetchLibraryWithRetry(),
          reviewApi.getMyReviews(0, 5),
          reviewApi.getMyHelpfulReviews(0, 5),
          userApi.getUserSummary(),
        ]);

        setWishlistGames(wishlistData.map(wishlistItemToGame));
        setLibraryGames(libraryData.map(libraryItemToGame));
        setMyReviews(reviewsData.content || []);
        setMyLikedReviews(likedReviewsData.content || []);
        setUserSummary(summaryData);
      } catch (err) {
        console.error(err);
        setError('프로필 데이터를 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
      } finally {
        setLoading(false);
        setIsSyncingLibrary(false);
      }
    };
    fetchProfileData();
  }, [authUser, username]);

  /**
   * 게임 그리드를 렌더링하는 헬퍼 함수입니다.
   * @param games - 표시할 게임 배열
   * @param emptyMessage - 게임이 없을 때 표시할 메시지
   * @param seeMoreLink - 더보기 링크 (10개 초과 시 사용)
   * @param getWishlistProps - 위시리스트 props 생성 함수
   * @param showOwnedInsteadOfPrice - 가격 대신 "보유 중" 표시 여부
   */
  const renderGameGrid = (
    games: Game[],
    emptyMessage: string,
    seeMoreLink: string,
    getWishlistProps?: (game: Game) => Partial<GameCardWithWishlistProps>,
    showOwnedInsteadOfPrice: boolean = false,
  ) => {
    if (loading) {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          {Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)}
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
              isOwned={showOwnedInsteadOfPrice || isGameOwned(game.game_id)}
              showOwnedInsteadOfPrice={showOwnedInsteadOfPrice}
              openInModal={true}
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
              <p className="text-2xl font-bold text-accent">+{remainingCount}</p>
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

  if (loading) {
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
      {isSyncingLibrary && (
        <p className="mt-4 text-sm text-muted-foreground">
          스팀 라이브러리를 최신화하는 중입니다. 잠시만 기다려주세요.
        </p>
      )}
      <div className="mt-12">
        {userSummary && (
          <Section title="활동 통계">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-surface p-6 rounded-lg border border-lines">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-accent/10">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-muted-foreground">작성한 리뷰</h3>
                </div>
                <p className="text-3xl font-bold text-primary">{userSummary.reviewCount}</p>
              </div>
              <div className="bg-surface p-6 rounded-lg border border-lines">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-accent/10">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-muted-foreground">받은 도움돼요</h3>
                </div>
                <p className="text-3xl font-bold text-primary">{userSummary.totalHelpfulCount}</p>
              </div>
              <div className="bg-surface p-6 rounded-lg border border-lines">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-accent/10">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-muted-foreground">선호 장르</h3>
                </div>
                {userSummary.ownedGenreRatio.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {userSummary.ownedGenreRatio.slice(0, 5).map((genreRatio) => (
                      <div key={genreRatio.genre} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">{genreRatio.genre}</span>
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-2 bg-background rounded-full overflow-hidden">
                            <div
                              className="h-full bg-accent"
                              style={{ width: `${genreRatio.ratio}%` }}
                            />
                          </div>
                          <span className="text-primary font-medium w-12 text-right">{genreRatio.ratio}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm mt-2">장르 정보가 없습니다</p>
                )}
              </div>
            </div>
          </Section>
        )}
      <div className="mt-8">
        <Section title="위시리스트" seeMoreLink={wishlistGames.length > 10 ? undefined : `/profile/${profileUsername}/wishlist`}>
          {renderGameGrid(
            wishlistGames,
            "아직 위시리스트에 담은 게임이 없습니다. 탐색을 시작해보세요.",
            `/profile/${profileUsername}/wishlist`,
            (game) => ({
              initialWishlisted: true,
              onWishlistChange: (next) => {
                if (!next) {
                  setWishlistGames((prev) => prev.filter((g) => g.game_id !== game.game_id));
                }
              },
            }),
            false,
          )}
        </Section>
        <Section title="라이브러리" seeMoreLink={libraryGames.length > 10 ? undefined : `/profile/${profileUsername}/library`}>
          {renderGameGrid(
            libraryGames,
            "라이브러리에 게임이 없습니다.",
            `/profile/${profileUsername}/library`,
            undefined,
            true,
          )}
        </Section>
        <Section title="내가 쓴 리뷰">
          {loading ? (
            <div className="text-muted-foreground">리뷰를 불러오는 중...</div>
          ) : myReviews.length === 0 ? (
            <EmptyState message="아직 작성한 리뷰가 없습니다." />
          ) : (
            <div className="space-y-3">
              {myReviews.map((review) => (
                <MyReviewCard key={review.reviewId} review={review} />
              ))}
            </div>
          )}
        </Section>
        <Section title="도움돼요 누른 리뷰">
          {loading ? (
            <div className="text-muted-foreground">리뷰를 불러오는 중...</div>
          ) : myLikedReviews.length === 0 ? (
            <EmptyState message="아직 도움돼요를 누른 리뷰가 없습니다." />
          ) : (
            <div className="space-y-3">
              {myLikedReviews.map((review) => (
                <MyLikedReviewCard key={review.reviewId} review={review} />
              ))}
            </div>
          )}
        </Section>
      </div>
      </div>
    </div>
  );
};

export default Profile;
