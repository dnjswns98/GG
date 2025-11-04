import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Game } from '@/features/game/types'; // Game 인터페이스 임포트
import { gameApi } from '@/features/game/api/gameApi';
import { recommendationApi } from '@/features/game/api/recommendationApi';
import Section from '@/shared/components/Section';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import { Button } from '@/shared/components/ui/button';
import { MessageSquare } from 'lucide-react';
import Chatbot from '@/features/game/components/Chatbot';
import { useAuth } from '@/shared/contexts/AuthContext';
import { gameListItemToGame } from '@/features/game/lib/utils';
// types.ts에서 정의된 PaginatedGames와 GameListResponse를 정확히 임포트합니다.
import { PaginatedGames, GameListItem, GameListResponse } from '@/features/game/types';

/**
 * 안전하게 리스트를 가져오는 헬퍼 함수
 * API 응답이 undefined 또는 null일 경우 빈 배열을 반환합니다.
 * @param data - PaginatedGames 또는 undefined
 */
const getSafeList = (data: PaginatedGames | undefined): GameListItem[] => {
  if (!data) {
    return [];
  }
  return data.items || [];
};

// `recommendationApi.getPopularGames()`가 GameListItem[]를 반환한다고 가정하고,
// 이를 PaginatedGames로 변환하는 헬퍼 함수
const convertGameListItemArrayToPaginatedGames = (
  items: GameListItem[], 
  page: number = 1, 
  size: number = 8, 
  title: string = "인기 게임"
): PaginatedGames => {
  return {
    title: title,
    page: page,
    size: size,
    total: items.length, // 현재는 배열의 길이를 총 개수로 간주
    items: items,
  };
};

/**
 * HomePage 컴포넌트입니다.
 */
const Home = () => {
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const { user, isLoggedIn } = useAuth();
  
  const [searchParams] = useSearchParams();
  const filters = useMemo(
    () => Object.fromEntries(searchParams.entries()),
    [searchParams],
  );

  // 인기 게임 쿼리: `recommendationApi.getPopularGames()`가 GameListItem[]를 반환한다고 가정하고 변환
  const {
    data: popularData,
    isPending: isPopularPending,
    isFetching: isPopularFetching,
  } = useQuery<PaginatedGames>({
    queryKey: ['games', 'home', 'popular'],
    queryFn: async () => {
      // recommendationApi.getPopularGames()가 GameListItem[]를 반환한다고 가정
      const popularGamesList: GameListItem[] = await recommendationApi.getPopularGames();
      // 이를 PaginatedGames 타입으로 변환하여 반환
      return convertGameListItemArrayToPaginatedGames(popularGamesList, 1, 8, "인기 게임");
    },
    staleTime: 1000 * 60 * 5, // 5분
  });

  // 신규 출시 게임 쿼리: GameListResponse를 PaginatedGames로 변환합니다.
  // GameListResponse에 pageable 속성이 없다고 가정하고 수정
  const {
    data: newReleasesData,
    isPending: isNewPending,
    isFetching: isNewFetching,
  } = useQuery<PaginatedGames>({ // 최종적으로 PaginatedGames 타입을 반환
    queryKey: ['games', 'home', 'new', searchParams.toString()],
    queryFn: async () => {
      // gameApi.getGames는 types.ts의 GameListResponse (즉 PageResponse<GameListItem>)를 반환합니다.
      // types.ts의 PageResponse 정의에서 pageable이 없다고 가정합니다.
      const response: GameListResponse = await gameApi.getGames({ size: 8, sort: 'releaseDate', order: 'desc', ...filters });
      
      // PageResponse<GameListItem>를 PaginatedGames 타입으로 변환
      // pageable 속성이 없으므로 page와 size는 임의의 값(필터에서 넘겨준 값)을 사용
      return {
        items: response.content,
        total: response.totalElements,
        page: filters.page ? parseInt(filters.page) : 1, // 필터에 page가 있다면 사용, 아니면 1
        size: filters.size ? parseInt(filters.size) : 8, // 필터에 size가 있다면 사용, 아니면 8
        title: "신규 출시 게임", // PaginatedGames에 title이 필수
      } as PaginatedGames;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5, // 5분
  });

  // 추천 게임 쿼리 (로그인 상태에 따라 달라짐)
  // `recommendationApi.getRecommendedGames()`는 PaginatedGames를 반환,
  // `recommendationApi.getPopularGames()`는 위에서 GameListItem[]를 반환한다고 가정했으므로 변환 필요.
  const {
    data: recommendedData,
    isPending: isRecommendedPending,
  } = useQuery<PaginatedGames>({ // 최종적으로 PaginatedGames 타입을 반환
    queryKey: ['games', 'home', 'recommended', user?.user_id],
    queryFn: async () => {
      if (isLoggedIn && user?.user_id) {
        // /py/recommend/{user_id} API는 PaginatedGames를 반환한다고 가정
        return recommendationApi.getRecommendedGames(user.user_id, { size: 8 });
      }
      // 로그인 상태가 아니면 인기 게임 목록 가져옴 (폴백)
      // `recommendationApi.getPopularGames()`는 GameListItem[]를 반환한다고 가정하고 변환
      const popularGamesList: GameListItem[] = await recommendationApi.getPopularGames();
      return convertGameListItemArrayToPaginatedGames(popularGamesList, 1, 8, "인기 게임");
    },
    staleTime: 1000 * 60 * 5, // 5분
  });

  // 데이터 가공
  const popularGames = getSafeList(popularData).map(gameListItemToGame);
  const newGames = getSafeList(newReleasesData).map(gameListItemToGame);
  const recommendedGames = getSafeList(recommendedData).map(gameListItemToGame).slice(0, 8);

  // 로딩 상태 변수
  const loadingPopular = isPopularPending;
  const loadingNew = isNewPending;
  const loadingRecommended = isRecommendedPending;

  // 데이터 refetching 중인지 확인 (데이터는 이미 있고, 새 데이터를 가져오는 중)
  const isRefetching = isPopularFetching || isNewFetching;

  /**
   * 게임 목록을 그리는 헬퍼 함수입니다.
   * 로딩 중일 때는 스켈레톤 카드를, 데이터가 있으면 게임 카드를 렌더링합니다.
   * @param games - 표시할 게임 배열
   * @param isLoading - 로딩 상태
   */
  const renderGameGrid = (games: Game[], isLoading: boolean) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {isLoading
        ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
        : games.map(game => <GameCardWithWishlist key={game.game_id} game={game} />) // Game 인터페이스에 game_id가 있으므로 이를 사용
      }
    </div>
  );

  return (
    <div className="flex-1 min-w-0">
      {isRefetching && (
        <div className="text-sm text-muted-foreground mb-2">새로운 데이터를 확인 중입니다...</div>
      )}
      <Section title="추천 게임" seeMoreLink={`/recommend`}>
        {renderGameGrid(recommendedGames, loadingRecommended)}
      </Section>
      <Section title="인기 게임" seeMoreLink={`/search?sort=averagePlaytime2weeks`}>
        {renderGameGrid(popularGames, loadingPopular)}
      </Section>
      <Section title="신규 출시" seeMoreLink={`/search?sort=releaseDate`}>
        {renderGameGrid(newGames, loadingNew)}
      </Section>
      <div className="fixed bottom-4 right-4 z-50">
        <Button 
          onClick={() => setIsChatbotOpen(true)}
          size="lg"
          className="rounded-full shadow-lg"
        >
          <MessageSquare className="mr-2 h-5 w-5" />
          추천 챗봇
        </Button>
      </div>
      {isChatbotOpen && <Chatbot onClose={() => setIsChatbotOpen(false)} />}
    </div>
  );
};

export default Home;