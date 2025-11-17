import { useCallback, useMemo } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, InfiniteData } from '@tanstack/react-query';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { dedupeGamesById, libraryItemToGame } from '@/features/profile/lib/userGameMappers';
import { userApi } from '@/features/profile/api/userApi';
import { Button } from '@/shared/components/ui/button';
import { ArrowDownWideNarrow, ArrowUpWideNarrow } from 'lucide-react';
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
  const validSortOptions = [
    'ownedPlaytimeForever',
    'averagePlaytimeForever',
    'rating',
    'price',
    'releaseDate',
    'like',
  ] as const;
  type SortOption = (typeof validSortOptions)[number];

  const currentSortParam = searchParams.get('sort');
  const sortOption: SortOption = validSortOptions.includes(
    currentSortParam as SortOption,
  )
    ? (currentSortParam as SortOption)
    : 'ownedPlaytimeForever';
  const order = (searchParams.get('order') as 'asc' | 'desc') || 'desc';

  const queryKey = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return ['library', buildSearchParamsKey(params)] as const;
  }, [location.search]);

  type PageData = {
    games: ReturnType<typeof libraryItemToGame>[];
    hasNext: boolean;
    page: number;
    totalElements: number;
  };

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    error,
  } = useInfiniteQuery<PageData, Error, InfiniteData<PageData>, typeof queryKey, number>({
    queryKey,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const response = await userApi.getLibrary({
        page: pageParam,
        size: 20,
        sort: sortOption,
        order,
      });
      const totalElements =
        typeof response.totalElements === 'number'
          ? response.totalElements
          : response.content.length ?? 0;

      return {
        games: dedupeGamesById(response.content.map(libraryItemToGame)),
        hasNext: response.hasNext,
        page: pageParam,
        totalElements,
      };
    },
    getNextPageParam: (lastPage) => {
      return lastPage.hasNext ? lastPage.page + 1 : undefined;
    },
    enabled: !!user && (!username || username === user.user_name),
    staleTime: 1000 * 60 * 5, // 5분간 캐시 유지
    gcTime: 1000 * 60 * 10, // 10분간 메모리 유지
  });

  const games = useMemo(() => {
    if (!data) return [];
    return data.pages.flatMap((page) => page.games);
  }, [data]);

  const totalGamesCount = data?.pages?.[0]?.totalElements ?? games.length ?? 0;

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleSortChange = useCallback((newSort: SortOption) => {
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

  if (!user) {
    return <EmptyState message="라이브러리를 확인하려면 로그인해주세요." />;
  }

  if (username && username !== user.user_name) {
    return <EmptyState message="다른 사용자의 라이브러리는 조회할 수 없습니다." />;
  }

  if (error) {
    return <EmptyState message="라이브러리를 불러오는데 실패했습니다." />;
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6">
        {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }
  
  const displayName = user?.user_name ?? username ?? '사용자';

  return (
    <div>
      <h1 className="text-3xl font-bold mb-4">
        {displayName}님의 라이브러리
        {totalGamesCount > 0 && (
          <span className="text-lg font-normal text-muted-foreground ml-2">
            ({totalGamesCount.toLocaleString()}개)
          </span>
        )}
      </h1>
      
      <div className="bg-surface p-4 rounded-lg mb-8 flex flex-col sm:flex-row sm:items-center gap-4 shadow-soft">
        <div className="flex items-center gap-2">
          <span className="text-muted text-sm shrink-0">정렬 기준</span>
          <select
            value={sortOption}
            onChange={(e) => handleSortChange(e.target.value as SortOption)}
            className="p-2 bg-background border border-lines rounded-md text-text-primary focus:outline-none focus:border-accent hover:border-accent transition-colors w-full sm:w-auto"
          >
            <option value="ownedPlaytimeForever" className="bg-surface text-text-primary">내 플레이타임순</option>
            <option value="averagePlaytimeForever" className="bg-surface text-text-primary">평균 플레이타임순</option>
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

          {hasNextPage && (
            <div className="flex justify-center mt-8">
              <Button
                onClick={loadMore}
                disabled={isFetchingNextPage}
                variant="outline"
                size="lg"
              >
                {isFetchingNextPage ? '로딩 중...' : '더 보기'}
              </Button>
            </div>
          )}

          {isFetchingNextPage && (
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
