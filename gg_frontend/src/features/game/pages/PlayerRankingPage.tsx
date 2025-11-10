// src/pages/PlayerRankingPage.tsx (또는 해당 파일 경로)

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Game, PlayerRankingGameItem } from '@/features/game/types';
import { gameApi } from '@/features/game/api/gameApi';
// import GameCardWithWishlist from '@/features/profile/components/GameCardWithWishlist'; // 제거
// import SkeletonCard from '@/shared/components/SkeletonCard'; // 제거
import GameRankingList from '@/features/game/components/GameRankingList'; // 추가
import EmptyState from '@/shared/components/EmptyState';
import { Button } from '@/shared/components/ui/button';
import { getSafeList } from '@/shared/lib/utils';

type RankingGroup = 'top100' | 'top500' | 'top1000' | 'all';

const rankingGroups: { id: RankingGroup; label: string; limit: number }[] = [
  { id: 'top100', label: 'Top 100', limit: 100 },
  { id: 'top500', label: 'Top 500', limit: 500 },
  { id: 'top1000', label: 'Top 1000', limit: 1000 },
  { id: 'all', label: '전체', limit: 100 },
];

// PlayerRankingGameItem을 Game 타입으로 변환하는 함수 (peak_ccu에 playerCount 매핑)
const playerRankingItemToGame = (item: PlayerRankingGameItem): Game => ({
  game_id: item.gameId,
  game_name: item.gameName,
  game_initial_price: item.gameInitialPrice,
  game_discount: item.gameDiscount,
  game_final_price: item.gameFinalPrice,
  rating: item.rating,
  genres: item.genres,
  header_image: item.headerImage || '',
  release_date: '',
  game_description: '',
  positive: 0,
  negative: 0,
  is_window: false,
  is_mac: false,
  is_linux: false,
  average_playtime_2weeks: 0,
  average_playtime_forever: 0,
  peak_ccu: item.playerCount, // 중요: playerCount를 peak_ccu로 사용
  like_count: 0,
  created_at: '',
  updated_at: '',
  is_deleted: false,
});

const PlayerRankingPage = () => {
  const [selectedGroup, setSelectedGroup] = useState<RankingGroup>('top100');

  const { data, isPending, isFetching } = useQuery({
    queryKey: ['games', 'rankings', selectedGroup],
    queryFn: () => {
      const groupInfo = rankingGroups.find(g => g.id === selectedGroup);
      return gameApi.getPlayerRankings({
        group: selectedGroup,
        limit: groupInfo?.limit,
      });
    },
  });

  const games = getSafeList<PlayerRankingGameItem>(data).map(playerRankingItemToGame);
  const isInitialLoading = !data && isPending;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-2">최다 플레이 게임</h1>
          <p className="text-muted-foreground">
            현재 스팀에서 가장 많은 플레이어가 즐기고 있는 게임 순위입니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {rankingGroups.map(group => (
            <Button
              key={group.id}
              variant={selectedGroup === group.id ? 'default' : 'outline'}
              onClick={() => setSelectedGroup(group.id)}
              size="sm"
            >
              {group.label}
            </Button>
          ))}
        </div>
      </div>

      {isFetching && !isInitialLoading && (
        <div className="text-sm text-muted-foreground mb-4">
          최신 데이터를 불러오는 중입니다...
        </div>
      )}

      {games.length > 0 || isInitialLoading ? (
        // GameRankingList 컴포넌트 사용
        // offset을 계산하여 순위를 올바르게 표시 (필요하다면 GameRankingList에 startRank prop 추가 고려)
        <GameRankingList games={games} isLoading={isInitialLoading} />
      ) : (
        <div className="mt-8">
          <EmptyState message={'랭킹 정보를 불러올 수 없습니다.'} />
        </div>
      )}
    </div>
  );
};

export default PlayerRankingPage;