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
import type { MyReviewListItem, MyLikedReviewItem } from '@/features/profile/types';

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

        const [wishlistData, libraryData, reviewsData, likedReviewsData] = await Promise.all([
          userApi.getWishlist(),
          fetchLibraryWithRetry(),
          reviewApi.getMyReviews(0, 5),
          reviewApi.getMyHelpfulReviews(0, 5),
        ]);

        setWishlistGames(wishlistData.map(wishlistItemToGame));
        setLibraryGames(libraryData.map(libraryItemToGame));
        setMyReviews(reviewsData.content || []);
        setMyLikedReviews(likedReviewsData.content || []);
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
      />
      {isSyncingLibrary && (
        <p className="mt-4 text-sm text-muted-foreground">
          스팀 라이브러리를 최신화하는 중입니다. 잠시만 기다려주세요.
        </p>
      )}
      <div className="mt-12">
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
  );
};

export default Profile;
