import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Game } from '@/features/game/types';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { libraryItemToGame } from '@/features/profile/lib/userGameMappers';
import { useLibrary } from '@/shared/contexts/LibraryContext';

/**
 * 사용자의 라이브러리에 있는 모든 게임을 표시하는 페이지 컴포넌트입니다.
 * 무한 스크롤을 사용하여 게임을 추가로 로드합니다.
 */
const ProfileLibrary = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const { libraryGames, isLoading: libraryLoading } = useLibrary();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    const init = async () => {
      if (!user) {
        setIsAuthChecked(true);
        setLoading(false);
        return;
      }

      setIsAuthChecked(true);

      if (username && username !== user.user_name) {
        setError('다른 사용자의 라이브러리는 조회할 수 없습니다.');
        setLoading(false);
        return;
      }

      // 컨텍스트의 React Query가 자동으로 가져오므로 여기서는 추가 호출을 하지 않습니다.
      setLoading(false);
    };

    init();
  }, [user, username]);

  // 컨텍스트 데이터가 갱신되면 화면 상태 반영
  useEffect(() => {
    setGames(libraryGames.map(libraryItemToGame));
  }, [libraryGames]);

  if (!isAuthChecked) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6">
        {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  if (!user) {
    return <EmptyState message="라이브러리를 확인하려면 로그인해주세요." />;
  }

  if (error) {
    return <EmptyState message={error} />;
  }

  if ((loading || libraryLoading) && games.length === 0) {
    return (
       <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6">
        {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }
  
  const displayName = user?.user_name ?? username ?? '사용자';

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">{displayName}님의 라이브러리</h1>
      {games.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6">
            {games.map(game => (
              <GameCardWithWishlist
                key={game.game_id}
                game={game}
                isOwned={true}
                showOwnedInsteadOfPrice={true}
              />
            ))}
          </div>
        </>
      ) : (
        <EmptyState message="이 사용자의 라이브러리에 게임이 없습니다." />
      )}
    </div>
  );
};

export default ProfileLibrary;
