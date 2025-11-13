import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Game, GameListItem, PlayerRankingGameItem } from '@/features/game/types';
import { gameApi } from '@/features/game/api/gameApi';
import { getRecommendedGames } from '@/features/game/api/recommendationApi';
import Section from '@/shared/components/Section';
import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist';
import GameRankingList from '@/features/game/components/GameRankingList';
import SkeletonCard from '@/shared/components/SkeletonCard';
import { Button } from '@/shared/components/ui/button';
import { MessageSquare, Star, Sparkles } from 'lucide-react';
import Chatbot from '@/features/game/components/Chatbot';
import { getSafeList } from '@/shared/lib/utils';
import { useAuth } from '@/shared/contexts/AuthContext';
import GameCarousel from '../components/GameCarousel';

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
  const [currentSlide, setCurrentSlide] = useState(0);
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
        
        {isLoggedIn ? (
          <Section title={`${user?.user_name}님을 위한 추천 게임`} seeMoreLink={`/recommend`}>
            <GameCarousel games={recommendedGames} isLoading={loadingRecommended} />
          </Section>
        ) : (
          <Section title="">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center py-1">
              {/* 왼쪽 이미지 */}
              <div className="flex justify-center lg:justify-end">
                <img 
                  src="/login-prompt.jpeg" 
                  alt="게임 추천 시스템" 
                  className="w-[28rem] h-[28rem] object-contain"
                />
              </div>
              
              {/* 오른쪽 콘텐츠 */}
              <div className="space-y-6">
                <div>
                  <h2 className="text-4xl lg:text-5xl font-bold text-blue-600 mb-2">당신을 위한</h2>
                  <h2 className="text-4xl lg:text-5xl font-bold text-blue-600 mb-6">맞춤 게임 추천 시스템</h2>
                </div>
                
                <p className="text-lg text-muted-foreground leading-relaxed">
                  Steam 라이브러리, 위시리스트 등 당신의 취향을 바탕으로 게임을 추천해드립니다.
                </p>
                
                <Button 
                  onClick={() => window.location.href = '/login'}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-semibold text-lg"
                >
                  지금 바로 로그인하세요!
                </Button>

              </div>
            </div>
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