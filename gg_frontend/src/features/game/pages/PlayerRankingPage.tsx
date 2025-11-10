// src/pages/PlayerRankingPage.tsx (또는 해당 파일 경로)

import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Game, PlayerRankingGameItem } from '@/features/game/types';
import { gameApi } from '@/features/game/api/gameApi';
import GameRankingList from '@/features/game/components/GameRankingList';
import EmptyState from '@/shared/components/EmptyState';
import { Button } from '@/shared/components/ui/button';
import { getSafeList } from '@/shared/lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type RankingGroup = 'top100' | 'top500' | 'top1000' | 'all';

const rankingGroups: { id: RankingGroup; label: string; limit?: number }[] = [
  { id: 'top100', label: 'Top 100', limit: 100 },
  { id: 'top500', label: 'Top 500', limit: 500 },
  { id: 'top1000', label: 'Top 1000', limit: 1000 },
  { id: 'all', label: '전체' },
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
  rank: item.rank,
});

const PlayerRankingPage = () => {
  const [selectedGroup, setSelectedGroup] = useState<RankingGroup>('top100');
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [selectedGroup]);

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

  const allGames = getSafeList<PlayerRankingGameItem>(data).map(playerRankingItemToGame);
  const isInitialLoading = !data && isPending;

  const pageSize = 100;
  const paginatableGroups: RankingGroup[] = ['top500', 'top1000', 'all'];
  const needsPagination = paginatableGroups.includes(selectedGroup);

  const paginatedGames = useMemo(() => {
    if (needsPagination) {
      const start = page * pageSize;
      const end = start + pageSize;
      return allGames.slice(start, end);
    }
    return allGames;
  }, [allGames, page, selectedGroup, needsPagination]);

  const totalPages = needsPagination ? Math.ceil(allGames.length / pageSize) : 1;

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

      {paginatedGames.length > 0 || isInitialLoading ? (
        <GameRankingList games={paginatedGames} isLoading={isInitialLoading} />
      ) : (
        <div className="mt-8">
          <EmptyState message={'랭킹 정보를 불러올 수 없습니다.'} />
        </div>
      )}

      {needsPagination && totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 mt-6">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPage(p => Math.max(0, p - 1))}
            disabled={page === 0}
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            이전
          </Button>
          <span className="text-sm text-muted-foreground">
            {page + 1} / {totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
          >
            다음
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      )}
    </div>
  );
};

export default PlayerRankingPage;