import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Game } from '@/features/game/types';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { libraryItemToGame } from '@/features/profile/lib/userGameMappers';
import { userApi } from '@/features/profile/api/userApi';
import { Button } from '@/shared/components/ui/button';

const dedupeGamesById = (list: Game[]): Game[] => {
  const seen = new Set<number>();
  return list.filter((game) => {
    if (seen.has(game.game_id)) {
      return false;
    }
    seen.add(game.game_id);
    return true;
  });
};

/**
 * 사용자의 라이브러리에 있는 모든 게임을 표시하는 페이지 컴포넌트입니다.
 * 무한 스크롤을 사용하여 게임을 추가로 로드합니다.
 */
const ProfileLibrary = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sortOption, setSortOption] = useState<'ownedPlaytimeForever' | 'rating' | 'like'>('ownedPlaytimeForever');
  const isFetchingRef = useRef(false);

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

      // 중복 호출 방지
      if (isFetchingRef.current) {
        return;
      }

      // 초기 데이터 로드
      isFetchingRef.current = true;
      setLoading(true);
      try {
        const response = await userApi.getLibrary({
          page: 0,
          size: 20,
          sort: sortOption,
          order: 'desc'
        });

        const loadedGames = dedupeGamesById(response.content.map(libraryItemToGame));
        setGames(loadedGames);
        setPage(1);
        setHasMore(response.hasNext);
      } catch (err) {
        console.error('Failed to load library:', err);
        setError('라이브러리를 불러오는데 실패했습니다.');
      } finally {
        setLoading(false);
        isFetchingRef.current = false;
      }
    };

    init();
  }, [user, username]);

  // 추가 페이지 로드 함수
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);
    try {
      const response = await userApi.getLibrary({
        page,
        size: 20,
        sort: sortOption,
        order: 'desc'
      });

      const newGames = dedupeGamesById(response.content.map(libraryItemToGame));

      // 중복 제거: 이미 있는 게임 ID 필터링
      setGames(prev => {
        const existingIds = new Set(prev.map(g => g.game_id));
        const uniqueNewGames = newGames.filter(g => !existingIds.has(g.game_id));
        return [...prev, ...uniqueNewGames];
      });

      setPage(prev => prev + 1);
      setHasMore(response.hasNext);
    } catch (err) {
      console.error('Failed to load more games:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [page, hasMore, loadingMore, sortOption]);

  // 정렬 옵션 변경 시 초기화
  const handleSortChange = useCallback(async (newSort: typeof sortOption) => {
    if (newSort === sortOption) return;

    setLoading(true);
    try {
      const response = await userApi.getLibrary({
        page: 0,
        size: 20,
        sort: newSort,
        order: 'desc'
      });

      const newGames = dedupeGamesById(response.content.map(libraryItemToGame));
      setGames(newGames);
      setPage(1);
      setHasMore(response.hasNext);
      setSortOption(newSort); // 데이터 로드 후 sortOption 업데이트
    } catch (err) {
      console.error('Failed to sort games:', err);
    } finally {
      setLoading(false);
    }
  }, [sortOption]);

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

  if (loading && games.length === 0) {
    return (
       <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6">
        {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }
  
  const displayName = user?.user_name ?? username ?? '사용자';

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">{displayName}님의 라이브러리</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">정렬:</span>
          <select
            value={sortOption}
            onChange={(e) => handleSortChange(e.target.value as typeof sortOption)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-gray-800 text-sm"
          >
            <option value="ownedPlaytimeForever">플레이타임</option>
            <option value="rating">평점</option>
            <option value="like">좋아요</option>
          </select>
        </div>
      </div>

      {games.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6">
            {games.map(game => (
              <GameCardWithWishlist
                key={game.game_id}
                game={game}
                isOwned={true}
                showPlaytime
              />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center mt-8">
              <Button
                onClick={loadMore}
                disabled={loadingMore}
                variant="outline"
                size="lg"
              >
                {loadingMore ? '로딩 중...' : '더 보기'}
              </Button>
            </div>
          )}

          {loadingMore && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6 mt-6">
              {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          )}
        </>
      ) : (
        <EmptyState message="이 사용자의 라이브러리에 게임이 없습니다." />
      )}
    </div>
  );
};

export default ProfileLibrary;
