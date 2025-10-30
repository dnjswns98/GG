import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Game } from '@/features/game/types';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useLibrary } from '@/shared/contexts/LibraryContext';
import { userApi } from '@/features/profile/api/userApi';
import { wishlistItemToGame } from '@/features/profile/lib/userGameMappers';

/**
 * 사용자가 '위시리스트'에 담은 모든 게임을 표시하는 페이지 컴포넌트입니다.
 * 무한 스크롤을 사용하여 게임을 추가로 로드합니다.
 */
const ProfileWishlist = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const { isGameOwned } = useLibrary();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    const fetchWishlist = async () => {
      if (!user) {
        setIsAuthChecked(true);
        setLoading(false);
        return;
      }

      setIsAuthChecked(true);

      if (username && username !== user.user_name) {
        setError('다른 사용자의 위시리스트는 조회할 수 없습니다.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const wishlist = await userApi.getWishlist();
        setGames(wishlist.map(wishlistItemToGame));
      } catch (err) {
        console.error(err);
        setError('위시리스트를 불러오는 중 문제가 발생했습니다.');
      } finally {
        setLoading(false);
      }
    };

    fetchWishlist();
  }, [user, username]);

  if (!isAuthChecked) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  if (!user) {
    return <EmptyState message="위시리스트를 확인하려면 로그인해주세요." />;
  }

  if (error) {
    return <EmptyState message={error} />;
  }

  if (loading && games.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  const displayName = user?.user_name ?? username ?? '사용자';

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">{displayName}님의 위시리스트</h1>
      {games.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {games.map(game => (
              <GameCardWithWishlist
                key={game.game_id}
                game={game}
                initialWishlisted
                onWishlistChange={(next) => {
                  if (!next) {
                    setGames(prev => prev.filter(g => g.game_id !== game.game_id));
                  }
                }}
                isOwned={isGameOwned(game.game_id)}
                openInModal={true}
              />
            ))}
          </div>
        </>
      ) : (
        <EmptyState message="이 사용자는 아직 위시리스트에 담은 게임이 없습니다." />
      )}
    </div>
  );
};

export default ProfileWishlist;
