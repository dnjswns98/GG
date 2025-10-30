import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Game } from '@/features/game/types';
import ProfileHeader from '@/features/profile/components/ProfileHeader';
import Section from '@/shared/components/Section';
import GameCardWithWishlist, { GameCardWithWishlistProps } from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { userApi } from '@/features/profile/api/userApi';
import { wishlistItemToGame, libraryItemToGame } from '@/features/profile/lib/userGameMappers';

/**
 * 사용자 프로필 페이지 컴포넌트입니다.
 * 사용자 정보, '위시리스트'에 담은 게임 목록, 라이브러리 게임 목록을 표시합니다.
 */
const Profile = () => {
  const { username } = useParams<{ username: string }>();
  const { user: authUser } = useAuth();
  const [wishlistGames, setWishlistGames] = useState<Game[]>([]);
  const [libraryGames, setLibraryGames] = useState<Game[]>([]);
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

        const [wishlistData, libraryData] = await Promise.all([
          userApi.getWishlist(),
          fetchLibraryWithRetry(),
        ]);

        setWishlistGames(wishlistData.map(wishlistItemToGame));
        setLibraryGames(libraryData.map(libraryItemToGame));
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
   */
  const renderGameGrid = (
    games: Game[],
    emptyMessage: string,
    getWishlistProps?: (game: Game) => Partial<GameCardWithWishlistProps>,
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
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {games.map((game) => {
          const wishlistProps = getWishlistProps?.(game) ?? {};
          return (
            <GameCardWithWishlist
              key={game.game_id}
              game={game}
              initialWishlisted={wishlistProps.initialWishlisted}
              onWishlistChange={wishlistProps.onWishlistChange}
            />
          );
        })}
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
        <Section title="위시리스트" seeMoreLink={`/profile/${profileUsername}/wishlist`}>
          {renderGameGrid(
            wishlistGames,
            "아직 위시리스트에 담은 게임이 없습니다. 탐색을 시작해보세요.",
            (game) => ({
              initialWishlisted: true,
              onWishlistChange: (next) => {
                if (!next) {
                  setWishlistGames((prev) => prev.filter((g) => g.game_id !== game.game_id));
                }
              },
            }),
          )}
        </Section>
        <Section title="라이브러리" seeMoreLink={`/profile/${profileUsername}/library`}>
          {renderGameGrid(
            libraryGames,
            "라이브러리에 게임이 없습니다.",
          )}
        </Section>
      </div>
    </div>
  );
};

export default Profile;
