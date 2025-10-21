import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Game } from '@/types';
import { getGames } from '@/mocks/api';
import Section from '@/components/Section';
import GameCard from '@/components/GameCard';
import SkeletonCard from '@/components/SkeletonCard';
import { Button } from '@/components/ui/button';
import { MessageSquare } from 'lucide-react';
import Chatbot from '@/components/Chatbot';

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
      const [popular, newReleases] = await Promise.all([
        getGames({ limit: 8, sort: 'popularity', ...filters }),
        getGames({ limit: 8, sort: 'releaseDate', ...filters }),
      ]);
      setPopularGames(popular);
      setNewGames(newReleases);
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
        : games.map(game => <GameCard key={game.id} game={game} />)
      }
    </div>
  );

  return (
    <div className="flex-1 min-w-0">
      <Section title="인기 게임" seeMoreLink={`/search?sort=popularity`}>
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
