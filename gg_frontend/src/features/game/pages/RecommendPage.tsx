import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/shared/contexts/AuthContext';
import { recommendationApi } from '@/features/game/api/recommendationApi';
import { gameListItemToGame } from '@/features/game/lib/utils';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import { Button } from '@/shared/components/ui/button';
import SkeletonCard from '@/shared/components/SkeletonCard';
import EmptyState from '@/shared/components/EmptyState';
import { PaginatedGames } from '@/features/game/types';

const RecommendPage = () => {
  const { user, isLoggedIn } = useAuth();

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
  } = useInfiniteQuery<PaginatedGames, Error>({
    queryKey: ['recommendations', user?.user_id],
    queryFn: ({ pageParam = 1 }) =>
      recommendationApi.getRecommendedGames(user!.user_id, { page: pageParam, size: 12 }),
    getNextPageParam: (lastPage) => {
      const nextPage = lastPage.page + 1;
      return nextPage * lastPage.size <= lastPage.total ? nextPage : undefined;
    },
    enabled: isLoggedIn && !!user?.user_id,
    staleTime: 1000 * 60 * 5, // 5 minutes
    initialPageParam: 1,
  });

  const games = useMemo(() => data?.pages.flatMap(page => page.items.map(gameListItemToGame)) ?? [], [data]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  if (isError || !games.length) {
    return <EmptyState message="추천 게임을 불러오지 못했습니다. 잠시 후 다시 시도해주세요." />;
  }

  return (
    <div className="flex-1 min-w-0">
      <h1 className="text-3xl font-bold mb-6">AI 추천 게임</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {games.map(game => (
          <GameCardWithWishlist key={game.game_id} game={game} />
        ))}
      </div>
      {hasNextPage && (
        <div className="flex justify-center mt-8">
          <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? '불러오는 중...' : '더 보기'}
          </Button>
        </div>
      )}
    </div>
  );
};

export default RecommendPage;
