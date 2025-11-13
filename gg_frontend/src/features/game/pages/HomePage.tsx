import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Game, GameListItem, PlayerRankingGameItem } from '@/features/game/types';
import { gameApi } from '@/features/game/api/gameApi';
import { getRecommendedGames } from '@/features/game/api/recommendationApi';
import Section from '@/shared/components/Section';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import RecommendedGameCardWithWishlist from '@/features/game/components/RecommendedGameCardWithWishlist';
import GameRankingList from '@/features/game/components/GameRankingList';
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
  game_description: item.explanation ?? '',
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

const playerRankingItemToGame = (item: PlayerRankingGameItem): Game => ({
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
  peak_ccu: item.playerCount,
  like_count: 0,
  created_at: '',
  updated_at: '',
  is_deleted: false,
  rank: item.rank,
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

  const {
    data: popularData,
    isPending: isPopularPending,
    isFetching: isPopularFetching,
  } = useQuery({
    queryKey: ['games', 'rankings', 'home'],
    queryFn: () => gameApi.getPlayerRankings({ group: 'top100' }),
    placeholderData: keepPreviousData,
  });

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
    queryFn: () => getRecommendedGames(user!.user_id),
    queryFn: () => getRecommendedGames(user!.user_id),
    enabled: isLoggedIn && !!user?.user_id,
  });

  const popularGames = getSafeList<PlayerRankingGameItem>(popularData).map(playerRankingItemToGame);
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

  /**
   * 추천 게임 목록을 그리는 헬퍼 함수입니다.
   */
  const renderRecommendedGameGrid = (games: Game[], isLoading: boolean) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {isLoading
        ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
        : games.map(game => <RecommendedGameCardWithWishlist key={game.game_id} game={game} />)
      }
    </div>
  );

  return (
    <div className="flex-1 min-w-0">
      {/* Hero Section with Video Background */}
      <div className="relative w-screen h-screen mb-12 overflow-hidden left-[50%] ml-[-50vw]">  
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute top-0 left-0 w-full h-full object-cover"
        >
          <source src="/videos/background.mp4" type="video/mp4" />
        </video>
        
        {/* Overlay */}
        <div className="absolute top-0 left-0 w-full h-full bg-black/50" />
        
        {/* Content */}
        <div className="relative z-10 flex flex-col items-center justify-center h-full text-white px-4">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold text-center leading-tight">
            Ready to Discover
            <br />
            Your Next{' '}
            <span className="font-serif italic text-blue-600" style={{ fontFamily: 'Georgia, serif' }}>
              GG
            </span>
            ?
          </h1>
        </div>
      </div>

      {/* Game Sections */}
      <div className="px-4 md:px-6 lg:px-8">
        {isRefetching && (
          <div className="text-sm text-muted-foreground mb-2">
            캐시를 불러왔습니다. 최신 데이터를 확인 중입니다...
          </div>
        )}
        
        {isLoggedIn && (
          <Section title={`${user?.user_name}님을 위한 추천 게임`} seeMoreLink={`/recommend`}>
            {renderRecommendedGameGrid(recommendedGames, loadingRecommended)}
          </Section>
        )}
        
        <Section title="최다 플레이 게임" seeMoreLink={`/game/rankings`}>
          {/* 기존 renderGameGrid 대신 GameRankingList 사용 */}
          <GameRankingList games={popularGames} isLoading={loadingPopular} />
        </Section>

        <Section title="신규 출시" seeMoreLink={`/search?sort=releaseDate`}>
          {renderGameGrid(newGames, loadingNew)}
        </Section>
      </div>

      {/* Chatbot Button */}
      <div className="fixed bottom-6 right-6 z-[9999]">
        <Button 
          onClick={() => setIsChatbotOpen(true)}
          size="lg"
          className="rounded-full shadow-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-4 text-lg border-2 border-blue-500 hover:border-blue-400 transition-all duration-200 hover:scale-105"
        >
          <MessageSquare className="mr-2 h-6 w-6" />
          추천 챗봇
        </Button>
      </div>
      
      {isChatbotOpen && <Chatbot onClose={() => setIsChatbotOpen(false)} />}
    </div>
  );
};

export default Home;