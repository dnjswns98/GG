import { useMemo } from 'react';
import { useInfiniteQuery, InfiniteData } from '@tanstack/react-query'; // InfiniteData 타입 임포트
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
  } = useInfiniteQuery<
    PaginatedGames, // TQueryFnData: 쿼리 함수가 반환하는 데이터의 타입 (단일 페이지 데이터)
    Error,          // TError: 쿼리 함수에서 발생할 수 있는 에러의 타입
    InfiniteData<PaginatedGames>, // TData: useInfiniteQuery 훅이 최종적으로 반환하는 데이터의 타입 (페이지네이션된 데이터 구조)
    (string | number | undefined)[], // TQueryKey: 쿼리 키의 타입
    number          // TPageParam: 페이지 파라미터의 타입
  >({
    queryKey: ['recommendations', user?.user_id],
    queryFn: async ({ pageParam = 1 }) => {
      // user가 null이거나 user_id가 없을 경우를 대비하여 방어 코드 추가
      if (!user?.user_id) {
        // `enabled`가 false이면 이 코드가 실행되지 않겠지만,
        // 만약의 경우를 위해 런타임 오류 방지 및 타입 안정성을 높입니다.
        throw new Error("User ID is not available for recommendations.");
      }
      return recommendationApi.getRecommendedGames(user.user_id, { page: pageParam, size: 12 });
    },
    getNextPageParam: (lastPage) => {
      const nextPage = lastPage.page + 1;
      // 전체 페이지 수를 정확히 계산하여 다음 페이지 유무를 결정
      const totalPages = Math.ceil(lastPage.total / lastPage.size);
      return nextPage <= totalPages ? nextPage : undefined;
    },
    enabled: isLoggedIn && !!user?.user_id, // 사용자 로그인 및 user_id 존재 시에만 쿼리 실행
    staleTime: 1000 * 60 * 5, // 5 minutes (5분)
    initialPageParam: 1, // 첫 페이지 파라미터
  });

  const games = useMemo(() => 
    data?.pages.flatMap(page => page.items.map(gameListItemToGame)) ?? [], 
    [data]
  );

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  // 에러 발생 또는 게임 데이터가 없을 경우 EmptyState 표시
  if (isError) {
    return <EmptyState message="추천 게임을 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요." />;
  }

  if (games.length === 0) {
    return <EmptyState message="아직 추천할 게임이 없습니다." />;
  }

  return (
    <div className="flex-1 min-w-0">
      <h1 className="text-3xl font-bold mb-6">추천 게임</h1>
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