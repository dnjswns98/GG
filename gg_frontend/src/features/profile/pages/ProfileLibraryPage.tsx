import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Game } from '@/features/game/types';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { dedupeGamesById, libraryItemToGame } from '@/features/profile/lib/userGameMappers';
import { userApi } from '@/features/profile/api/userApi';
import { Button } from '@/shared/components/ui/button';
import { ArrowDownWideNarrow, ArrowUpWideNarrow } from 'lucide-react';
import { useQueryParams } from '@/features/game/lib/query';
import { buildSearchParamsKey } from '@/shared/lib/queryKey';

/**
 * 사용자의 라이브러리에 있는 모든 게임을 표시하는 페이지 컴포넌트입니다.
 * 무한 스크롤을 사용하여 게임을 추가로 로드합니다.
 */
const ProfileLibrary = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { filters } = useQueryParams();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const isFetchingRef = useRef(false);

  const sortOption = (filters.sort as any) || 'ownedPlaytimeForever';
  const order = filters.order || 'desc';

  const stableParamsKey = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return buildSearchParamsKey(params);
  }, [location.search]);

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
          order,
          ...filters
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
  }, [user, username, stableParamsKey]);

  // 추가 페이지 로드 함수
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);
    try {
      const response = await userApi.getLibrary({
        page,
        size: 20,
        sort: sortOption,
        order,
        ...filters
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
  }, [page, hasMore, loadingMore, sortOption, order, filters]);

  const handleSortChange = useCallback((newSort: string) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set('sort', newSort);
    newParams.delete('page');
    setSearchParams(newParams);
  }, [searchParams, setSearchParams]);

  const toggleOrder = useCallback(() => {
    const newOrder = order === 'asc' ? 'desc' : 'asc';
    const newParams = new URLSearchParams(searchParams);
    newParams.set('order', newOrder);
    newParams.delete('page');
    setSearchParams(newParams);
  }, [order, searchParams, setSearchParams]);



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
      <h1 className="text-3xl font-bold mb-4">{displayName}님의 라이브러리</h1>
      
      <div className="bg-surface p-4 rounded-lg mb-8 flex flex-col sm:flex-row sm:items-center gap-4 shadow-soft">
        <div className="flex items-center gap-2">
          <span className="text-muted text-sm shrink-0">정렬 기준</span>
          <select
            value={sortOption}
            onChange={(e) => handleSortChange(e.target.value)}
            className="p-2 bg-background border border-lines rounded-md text-text-primary focus:outline-none focus:border-accent hover:border-accent transition-colors w-full sm:w-auto"
          >
            <option value="ownedPlaytimeForever" className="bg-surface text-text-primary">내 플레이타임순</option>
            <option value="rating" className="bg-surface text-text-primary">평점순</option>
            <option value="price" className="bg-surface text-text-primary">가격순</option>
            <option value="releaseDate" className="bg-surface text-text-primary">출시일순</option>
            <option value="like" className="bg-surface text-text-primary">좋아요순</option>
          </select>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={toggleOrder}
          className="flex items-center gap-2 shrink-0"
        >
          {order === 'asc' ? (
            <>
              <ArrowUpWideNarrow className="w-4 h-4" />
              오름차순
            </>
          ) : (
            <>
              <ArrowDownWideNarrow className="w-4 h-4" />
              내림차순
            </>
          )}
        </Button>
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
