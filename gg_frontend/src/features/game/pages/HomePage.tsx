import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Game, GameListItem, PopularGameItem } from '@/features/game/types';
import { gameApi } from '@/features/game/api/gameApi';
import { recommendationApi } from '@/features/game/api/recommendationApi';
import Section from '@/shared/components/Section';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import SkeletonCard from '@/shared/components/SkeletonCard';
import { Button } from '@/shared/components/ui/button';
import { MessageSquare } from 'lucide-react';
import Chatbot from '@/features/game/components/Chatbot';
import { getSafeList } from '@/shared/lib/utils';
import { useAuth } from '@/shared/contexts/AuthContext';

/**
 * 백엔드 GameListItem을 프론트엔드 Game 타입으로 변환합니다.
 */
const gameListItemToGame = (item: GameListItem): Game => ({
  game_id: item.gameId,
  game_name: item.gameName,
  header_image: item.headerImage ?? '',
  game_initial_price: item.gameInitialPrice,
  game_discount: item.gameDiscount,
  game_final_price: item.gameFinalPrice,
  rating: item.rating,
  genres: item.genres,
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
 * 홈페이지 컴포넌트입니다.
 */
const Home = () => {
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const { user, isLoggedIn } = useAuth();
  
  const [searchParams] = useSearchParams();
  const filters = useMemo(
    () => Object.fromEntries(searchParams.entries()),
    [searchParams],
  );

// ▼▼▼ 1. '인기 게임' useQuery 수정 ▼▼▼
  const popularQueryParams = {
    page: 1,
    size: 8,
    ...filters,
  };

  const {
    data: popularData,
    isPending: isPopularPending,
    isFetching: isPopularFetching,
  } = useQuery({
    // queryKey 변경 (고유하게)
    queryKey: ['games', 'home', 'py-popular', searchParams.toString()],

    // queryFn 변경 (새로 만든 함수 사용)
    queryFn: () => gameApi.getPopularGames(popularQueryParams),

    placeholderData: keepPreviousData,
  });
  // ▲▲▲ '인기 게임' 수정 완료 ▲▲▲

  const {
    data: newReleasesData,
    isPending: isNewPending,
    isFetching: isNewFetching,
  } = useQuery({
    queryKey: ['games', 'home', 'new', searchParams.toString()],
    queryFn: () => gameApi.getGames({ size: 8, sort: 'releaseDate', order: 'desc', ...filters }),
    placeholderData: keepPreviousData,
  });

  const {
    data: recommendedData,
    isPending: isRecommendedPending,
  } = useQuery({
    queryKey: ['games', 'home', 'recommended', user?.user_id],
    queryFn: () => recommendationApi.getRecommendedGames(user!.user_id),
    enabled: isLoggedIn && !!user?.user_id,
  });


  const popularGames = getSafeList<GameListItem>(popularData).map(gameListItemToGame);
  const newGames = getSafeList<GameListItem>(newReleasesData).map(gameListItemToGame);
  const recommendedGames = getSafeList<GameListItem>(recommendedData).map(gameListItemToGame);

  const loadingPopular = !popularData && isPopularPending;
  const loadingNew = !newReleasesData && isNewPending;
  const loadingRecommended = !recommendedData && isRecommendedPending;

  const isRefetching = (isPopularFetching && !!popularData) || (isNewFetching && !!newReleasesData);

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
        : games.map(game => <GameCardWithWishlist key={game.game_id} game={game} />)
      }
    </div>
  );

  return (
    <div className="flex-1 min-w-0">
      {isRefetching && (
        <div className="text-sm text-muted-foreground mb-2">캐시를 불러왔습니다. 최신 데이터를 확인 중입니다...</div>
      )}
      {isLoggedIn && (
        <Section title="추천 게임" seeMoreLink={`/recommend`}>
          {renderGameGrid(recommendedGames, loadingRecommended)}
        </Section>
      )}
      <Section title="인기 게임" seeMoreLink={`/search?sort=averagePlaytime2weeks`}>
        {renderGameGrid(popularGames, loadingPopular)}
      </Section>
      <Section title="신규 출시" seeMoreLink={`/search?sort=releaseDate`}>
        {renderGameGrid(newGames, loadingNew)}
      </Section>
      <div className="fixed bottom-4 right-4">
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
