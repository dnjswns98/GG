import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Game, GameListItem } from '@/types';
import { gameApi } from '@/api/gameApi';
import Section from '@/components/Section';
import GameCard from '@/components/GameCard';
import SkeletonCard from '@/components/SkeletonCard';
import { Button } from '@/components/ui/button';
import { MessageSquare } from 'lucide-react';
import Chatbot from '@/components/Chatbot';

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
  header_image: '', // GameListItem에는 없으므로 빈 문자열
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
  const [popularGames, setPopularGames] = useState<Game[]>([]);
  const [newGames, setNewGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  
  const [searchParams] = useSearchParams();

  useEffect(() => {
    /**
     * 컴포넌트가 마운트되거나 검색 파라미터가 변경될 때 게임 데이터를 가져옵니다.
     */
    const fetchGames = async () => {
      setLoading(true);
      const filters = Object.fromEntries(searchParams.entries());
      const [popularRes, newReleasesRes] = await Promise.all([
        gameApi.getGames({ size: 8, sort: 'averagePlaytime2weeks', order: 'desc', ...filters }),
        gameApi.getGames({ size: 8, sort: 'releaseDate', order: 'desc', ...filters }),
      ]);

      // 게임 목록 변환 후 각 게임의 미디어 정보를 병렬로 로드
      const [popularWithMedia, newWithMedia] = await Promise.all([
        Promise.all(
          popularRes.content.map(async (item) => {
            const game = gameListItemToGame(item);
            const media = await gameApi.getGameMedia(game.game_id);
            return { ...game, header_image: media?.headerImage || '' };
          })
        ),
        Promise.all(
          newReleasesRes.content.map(async (item) => {
            const game = gameListItemToGame(item);
            const media = await gameApi.getGameMedia(game.game_id);
            return { ...game, header_image: media?.headerImage || '' };
          })
        ),
      ]);

      setPopularGames(popularWithMedia);
      setNewGames(newWithMedia);
      setLoading(false);
    };
    fetchGames();
  }, [searchParams]);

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
        : games.map(game => <GameCard key={game.game_id} game={game} />)
      }
    </div>
  );

  return (
    <div className="flex-1 min-w-0">
      <Section title="인기 게임" seeMoreLink={`/search?sort=averagePlaytime2weeks`}>
        {renderGameGrid(popularGames, loading)}
      </Section>
      <Section title="신규 출시" seeMoreLink={`/search?sort=releaseDate`}>
        {renderGameGrid(newGames, loading)}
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
