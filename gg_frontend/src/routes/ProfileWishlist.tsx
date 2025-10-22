import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Game } from '@/types';
import { getUserWishlist } from '@/mocks/api';
import GameCard from '@/components/GameCard';
import SkeletonCard from '@/components/SkeletonCard';
import EmptyState from '@/components/EmptyState';

/**
 * 사용자가 '위시리스트'에 담은 모든 게임을 표시하는 페이지 컴포넌트입니다.
 * 무한 스크롤을 사용하여 게임을 추가로 로드합니다.
 */
const ProfileWishlist = () => {
  const { username } = useParams<{ username: string }>();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    fetchWishlist(1, true);
  }, [username]);

  /**
   * '위시리스트'에 담은 게임 목록을 가져옵니다.
   * @param pageNum - 가져올 페이지 번호
   * @param initialLoad - 초기 로드 여부
   */
  const fetchWishlist = async (pageNum: number, initialLoad = false) => {
    if (!username) return;
    setLoading(true);
    const newGames = await getUserWishlist(username, { page: pageNum, limit: 20 });
    setGames(prev => initialLoad ? newGames : [...prev, ...newGames]);
    setHasMore(newGames.length > 0);
    setLoading(false);
  };

  /**
   * 더 많은 게임을 로드하기 위해 다음 페이지를 가져옵니다.
   */
  const loadMore = () => {
    const newPage = page + 1;
    setPage(newPage);
    fetchWishlist(newPage);
  }

  if (loading && games.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">{username}님의 위시리스트</h1>
      {games.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {games.map(game => <GameCard key={game.game_id} game={game} />)}
          </div>
          {hasMore && (
            <div className="text-center mt-8">
              <button onClick={loadMore} disabled={loading} className="px-6 py-3 bg-accent text-white rounded-md font-semibold hover:bg-accent-hover transition-colors disabled:bg-gray-500">
                {loading ? '로딩 중...' : '더 보기'}
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState message="이 사용자는 아직 위시리스트에 담은 게임이 없습니다." />
      )}
    </div>
  );
};

export default ProfileWishlist;
