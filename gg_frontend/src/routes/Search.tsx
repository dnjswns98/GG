import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Game, GameListItem } from '@/types';
import { gameApi } from '@/api/gameApi';
import { useQueryParams } from '@/lib/query';
import GameCard from '@/components/GameCard';
import SkeletonCard from '@/components/SkeletonCard';
import EmptyState from '@/components/EmptyState';
import FilterBar from '@/components/FilterBar';
import { Button } from '@/components/ui/button';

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
 * 검색 결과 페이지 컴포넌트입니다.
 * 쿼리 및 필터에 따라 게임을 검색하고 결과를 표시합니다.
 */
const Search = () => {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const { filters } = useQueryParams();
  const query = filters.q || '';

  /**
   * sort 파라미터에 따라 적절한 페이지 제목을 반환합니다.
   */
  const getPageTitle = () => {
    if (query) return `검색 결과: "${query}"`;

    const sort = filters.sort;
    if (sort === 'averagePlaytime2weeks') return '인기 게임';
    if (sort === 'releaseDate') return '신규 출시';
    if (sort === 'rating') return '평점순 게임';
    if (sort === 'price') return '가격순 게임';
    if (sort === 'discount') return '할인 게임';

    return '게임 목록';
  };

  useEffect(() => {
    /**
     * 검색 파라미터가 변경될 때 검색 결과를 가져옵니다.
     */
    const fetchSearchResults = async () => {
      setLoading(true);

      // URL에서 페이지 파라미터 가져오기 (0-based)
      const pageParam = searchParams.get('page');
      const page = pageParam ? parseInt(pageParam, 10) : 0;

      // Step 1: 게임 목록만 먼저 가져오기
      const response = await gameApi.getGames({
        size: 30,
        page,
        ...filters
      });

      // Step 2: 즉시 게임 정보 표시 (이미지 없이, 빠른 초기 렌더링)
      const gamesInitial = response.content.map(gameListItemToGame);
      setGames(gamesInitial);
      setTotalPages(response.totalPages);
      setCurrentPage(response.page);
      setHasNext(response.hasNext);
      setHasPrevious(response.hasPrevious);
      setLoading(false); // 여기서 로딩 종료 - 사용자가 즉시 컨텐츠 확인 가능!

      // Step 3: 백그라운드에서 이미지 로드 (점진적 개선, 각각 독립적으로 실행)
      response.content.forEach(async (item, index) => {
        try {
          const media = await gameApi.getGameMedia(item.gameId);
          if (media?.headerImage) {
            setGames(prev => {
              const updated = [...prev];
              updated[index] = { ...updated[index], header_image: media.headerImage };
              return updated;
            });
          }
        } catch (error) {
          console.error(`Failed to load media for game ${item.gameId}`, error);
        }
      });
    };
    fetchSearchResults();
  }, [searchParams]);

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
      <h1 className="text-3xl font-bold mb-4">{getPageTitle()}</h1>
      <FilterBar />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 mt-8">
          {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : games.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 mt-8">
            {games.map(game => <GameCard key={game.game_id} game={game} />)}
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
          <EmptyState message={
            query
              ? `'${query}'에 대한 결과가 없습니다. 다른 키워드를 시도해 보세요.`
              : '조건에 맞는 게임이 없습니다.'
          } />
        </div>
      )}
    </div>
  );
};

export default Search;
