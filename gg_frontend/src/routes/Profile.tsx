import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Game, User } from '@/types';
import { getUser, getUserWishlist, getUserOwnedGames } from '@/mocks/api';
import ProfileHeader from '@/components/ProfileHeader';
import Section from '@/components/Section';
import GameCard from '@/components/GameCard';
import SkeletonCard from '@/components/SkeletonCard';
import EmptyState from '@/components/EmptyState';

/**
 * 사용자 프로필 페이지 컴포넌트입니다.
 * 사용자 정보, '위시리스트'에 담은 게임 목록, 라이브러리 게임 목록을 표시합니다.
 */
const Profile = () => {
  const { username } = useParams<{ username: string }>();
  const [user, setUser] = useState<User | null>(null);
  const [wishlistGames, setWishlistGames] = useState<Game[]>([]);
  const [libraryGames, setLibraryGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    /**
     * 컴포넌트가 마운트되거나 사용자 이름이 변경될 때 프로필 데이터를 가져옵니다.
     */
    const fetchProfileData = async () => {
      if (!username) return;
      setLoading(true);
      const [userData, wishlistData, libraryData] = await Promise.all([
        getUser(username),
        getUserWishlist(username, { limit: 10 }),
        getUserOwnedGames(username, { limit: 10 }) // Use getUserOwnedGames for library
      ]);
      setUser(userData || null);
      setWishlistGames(wishlistData);
      setLibraryGames(libraryData);
      setLoading(false);
    };
    fetchProfileData();
  }, [username]);

  /**
   * 게임 그리드를 렌더링하는 헬퍼 함수입니다.
   * @param games - 표시할 게임 배열
   * @param emptyMessage - 게임이 없을 때 표시할 메시지
   */
  const renderGameGrid = (games: Game[], emptyMessage: string) => {
    if (loading) {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          {Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      );
    }
    if (games.length === 0) {
      return <EmptyState message={emptyMessage} />;
    }
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {games.map(game => <GameCard key={game.game_id} game={game} />)}
      </div>
    );
  };

  if (loading) {
    // 전체 프로필 페이지에 대한 간단한 로더
    return <div className="text-muted-foreground">프로필 로딩 중...</div>;
  }

  if (!user) {
    return <EmptyState message={`사용자 @${username}을(를) 찾을 수 없습니다.`} />;
  }

  return (
    <div>
      <ProfileHeader user={user} />
      <div className="mt-12">
        <Section title="위시리스트 (상위 10개)" seeMoreLink={`/profile/${username}/wishlist`}>
          {renderGameGrid(wishlistGames, "아직 위시리스트에 담은 게임이 없습니다. 탐색을 시작해보세요.")}
        </Section>
        <Section title="라이브러리 (상위 10개)" seeMoreLink={`/profile/${username}/library`}>
           {renderGameGrid(libraryGames, "라이브러리에 게임이 없습니다.")}
        </Section>
      </div>
    </div>
  );
};

export default Profile;
