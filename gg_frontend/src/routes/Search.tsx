import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Game } from '@/types';
import { getGames } from '@/mocks/api';
import { useQueryParams } from '@/lib/query';
import GameCard from '@/components/GameCard';
import SkeletonCard from '@/components/SkeletonCard';
import EmptyState from '@/components/EmptyState';
import FilterBar from '@/components/FilterBar';

/**
 * 검색 결과 페이지 컴포넌트입니다.
 * 쿼리 및 필터에 따라 게임을 검색하고 결과를 표시합니다.
 */
const Search = () => {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const { filters } = useQueryParams();
  const query = filters.q || '';

  useEffect(() => {
    /**
     * 검색 파라미터가 변경될 때 검색 결과를 가져옵니다.
     */
    const fetchSearchResults = async () => {
      setLoading(true);
      const results = await getGames({ limit: 30, ...filters });
      setGames(results);
      setLoading(false);
    };
    fetchSearchResults();
  }, [searchParams]);

  return (
    <div>
      <h1 className="text-3xl font-bold mb-4">검색 결과: "{query}"</h1>
      <FilterBar />
      
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 mt-8">
          {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : games.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 mt-8">
          {games.map(game => <GameCard key={game.id} game={game} />)}
        </div>
      ) : (
        <div className="mt-8">
          <EmptyState message={`'${query}'에 대한 결과가 없습니다. 다른 키워드를 시도해 보세요.`} />
        </div>
      )}
    </div>
  );
};

export default Search;
