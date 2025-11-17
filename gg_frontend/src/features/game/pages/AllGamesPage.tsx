import { useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Game, GameListItem } from '@/features/game/types';
import { gameApi } from '@/features/game/api/gameApi';
import { useQueryParams } from '@/features/game/lib/query';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import FilterBar from '@/features/game/components/FilterBar';
import { Button } from '@/shared/components/ui/button';
import { getSafeList } from '@/shared/lib/utils';
import { buildSearchParamsKey } from '@/shared/lib/queryKey';
import { useLibrary } from '@/shared/contexts/LibraryContext';

/**
 * 백엔드 GameListItem을 프론트엔드 Game 타입으로 변환합니다.
 */
const gameListItemToGame = (item: GameListItem): Game => ({
  game_id: item.gameId,
  game_name: item.gameName,
  game_initial_price: item.gameInitialPrice,
  game_discount: item.gameDiscount,
  game_final_price: item.gameFinalPrice,
  rating: item.rating,
  genres: item.genres,
  header_image: item.headerImage || '', // 백엔드에서 제공하는 headerImage 활용
  release_date: '',
  game_description: '',
  positive: 0,
  negative: 0,
  is_window: false,
  is_mac: false,
  is_linux: false,
  average_playtime_2weeks: 0,
  average_playtime_forever: 0,
  peak_ccu: 0,
  like_count: 0,
  created_at: '',
  updated_at: '',
  is_deleted: false,
});

/**
 * 전체 게임 목록 페이지 컴포넌트입니다.
 * 필터에 따라 게임을 검색하고 결과를 표시합니다.
 */
const AllGamesPage = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { filters } = useQueryParams();
  const { isGameOwned } = useLibrary();
  const pageParam = searchParams.get('page');
  const page = pageParam ? parseInt(pageParam, 10) : 0;

  const queryKey = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return ['games', 'all', buildSearchParamsKey(params)] as const;
  }, [location.search]);

  const { data, isPending, isFetching } = useQuery({
    queryKey,
    queryFn: () => gameApi.getGames({
      size: 24,
      page,
      ...filters,
      sort: filters.sort || 'releaseDate',
      order: filters.order || 'desc',
    }),
    placeholderData: keepPreviousData,
  });

  const games = getSafeList<GameListItem>(data).map(gameListItemToGame);
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;
  const currentPage = data?.page ?? page;
  const hasNext = data?.hasNext ?? false;
  const hasPrevious = data?.hasPrevious ?? false;
  const isInitialLoading = !data && isPending;

  /**
   * 페이지를 변경합니다.
   * @param newPage - 새로운 페이지 번호 (0-based)
   */
  const handlePageChange = (newPage: number) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set('page', newPage.toString());
    setSearchParams(newParams);
  };

  return (
    <div>
      <h1 className="text-3xl font-bold mb-4">
        전체 게임
        {totalElements > 0 && (
          <span className="text-lg font-normal text-muted-foreground ml-2">
            ({totalElements.toLocaleString()}개)
          </span>
        )}
      </h1>
      <FilterBar />

      {isInitialLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6 mt-8">
          {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : games.length > 0 ? (
        <>
          {isFetching && (
            <div className="text-sm text-muted-foreground mt-4">최신 데이터를 불러오는 중입니다...</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-6 mt-8">
            {games.map(game => (
              <GameCardWithWishlist key={game.game_id} game={game} isOwned={isGameOwned(game.game_id)} />
            ))}
          </div>

          {/* 페이지네이션 */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-8">
              <Button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={!hasPrevious}
                variant="outline"
              >
                이전
              </Button>

              <span className="px-4 py-2">
                페이지 {currentPage + 1} / {totalPages}
              </span>

              <Button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={!hasNext}
                variant="outline"
              >
                다음
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="mt-8">
          <EmptyState message={'조건에 맞는 게임이 없습니다.'} />
        </div>
      )}
    </div>
  );
};

export default AllGamesPage;
