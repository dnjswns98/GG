import { useState, useEffect, useMemo } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useLibrary } from '@/shared/contexts/LibraryContext';
import { wishlistItemToGame } from '@/features/profile/lib/userGameMappers';
import { userApi } from '@/features/profile/api/userApi';
import { useQuery } from '@tanstack/react-query';
import { useQueryParams } from '@/features/game/lib/query';
import { buildSearchParamsKey } from '@/shared/lib/queryKey';

/**
 * 사용자가 '위시리스트'에 담은 모든 게임을 표시하는 페이지 컴포넌트입니다.
 * 무한 스크롤을 사용하여 게임을 추가로 로드합니다.
 */
const ProfileWishlist = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const location = useLocation();
  const { isGameOwned } = useLibrary();
  const { filters } = useQueryParams();
  const [error, setError] = useState<string | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);


  const stableParamsKey = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return buildSearchParamsKey(params);
  }, [location.search]);

  const { data: wishlistData, isLoading: wishlistLoading } = useQuery({
    queryKey: ['wishlist', 'me', stableParamsKey],
    queryFn: () => userApi.getWishlist(filters),
    enabled: isAuthChecked && !!user && (!username || username === user.user_name),
    staleTime: 300000,
  });

  const games = wishlistData ? wishlistData.map(wishlistItemToGame) : [];

  useEffect(() => {
    if (!user) {
      setIsAuthChecked(true);
      return;
    }

    setIsAuthChecked(true);

    if (username && username !== user.user_name) {
      setError('다른 사용자의 위시리스트는 조회할 수 없습니다.');
      return;
    }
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

  if (wishlistLoading && games.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6">
        {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  const displayName = user?.user_name ?? username ?? '사용자';

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">
        {displayName}님의 위시리스트
        {games.length > 0 && (
          <span className="text-lg font-normal text-muted-foreground ml-2">
            ({games.length.toLocaleString()}개)
          </span>
        )}
      </h1>
      {games.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6">
            {games.map(game => (
              <GameCardWithWishlist
                key={game.game_id}
                game={game}
                initialWishlisted
                isOwned={isGameOwned(game.game_id)}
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
