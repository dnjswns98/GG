import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Game, PlayerRankingGameItem } from "@/features/game/types";
import { gameApi } from "@/features/game/api/gameApi";
import GameRankingList from "@/features/game/components/GameRankingList";
import EmptyState from "@/shared/components/EmptyState";
import { Button } from "@/shared/components/ui/button";
import { getSafeList } from "@/shared/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

type RankingGroup = "top100" | "top500" | "top1000" | "all";

const rankingGroups: { id: RankingGroup; label: string }[] = [
  { id: "top100", label: "Top 100" },
  { id: "top500", label: "Top 500" },
  { id: "top1000", label: "Top 1000" },
  { id: "all", label: "전체" },
];

const playerRankingItemToGame = (item: PlayerRankingGameItem): Game => ({
  game_id: item.gameId,
  game_name: item.gameName,
  game_initial_price: item.gameInitialPrice,
  game_discount: item.gameDiscount,
  game_final_price: item.gameFinalPrice,
  rating: item.rating,
  genres: item.genres,
  header_image: item.headerImage || "",
  release_date: "",
  game_description: "",
  positive: 0,
  negative: 0,
  is_window: false,
  is_mac: false,
  is_linux: false,
  average_playtime_2weeks: 0,
  average_playtime_forever: 0,
  peak_ccu: item.playerCount,
  like_count: 0,
  created_at: "",
  updated_at: "",
  is_deleted: false,
  rank: item.rank,
});

const PlayerRankingPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialGroup = (searchParams.get("group") as RankingGroup) ?? "top100";
  const initialPage = Number(searchParams.get("page") ?? "0");

  const [selectedGroup, setSelectedGroup] =
    useState<RankingGroup>(initialGroup);
  const [page, setPage] = useState(initialPage);

  const pageSize = 100;

  const { data, isPending, isFetching } = useQuery({
    queryKey: ["games", "rankings", selectedGroup, page],
    queryFn: () => {
      return gameApi.getPlayerRankings({
        group: selectedGroup,
        page: page,
        size: pageSize,
      });
    },
  });

  const games = getSafeList<PlayerRankingGameItem>(data?.content).map(
    playerRankingItemToGame
  );
  const isInitialLoading = !data && isPending;

  const totalPages = data?.totalPages ?? 0;
  const hasNext = data?.hasNext ?? false;
  const hasPrevious = data?.hasPrevious ?? false;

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
          {rankingGroups.map((group) => (
            <Button
              key={group.id}
              variant={selectedGroup === group.id ? "default" : "outline"}
              onClick={() => {
                const nextGroup = group.id;
                setSelectedGroup(nextGroup);
                setPage(0);
                setSearchParams({ group: nextGroup, page: "0" });
              }}
              size="sm"
              className={
                selectedGroup === group.id
                  ? "bg-blue-600 hover:bg-blue-700 text-white font-bold"
                  : ""
              }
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
        <GameRankingList
          games={games}
          isLoading={isInitialLoading}
          selectedGroup={selectedGroup}
          page={page}
        />
      ) : (
        <div className="mt-8">
          <EmptyState message={"랭킹 정보를 불러올 수 없습니다."} />
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 mt-6">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const nextPage = page - 1;
              setPage(nextPage);
              setSearchParams({
                group: selectedGroup,
                page: String(nextPage),
              });
            }}
            disabled={!hasPrevious}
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
            onClick={() => {
              const nextPage = page + 1;
              setPage(nextPage);
              setSearchParams({
                group: selectedGroup,
                page: String(nextPage),
              });
            }}
            disabled={!hasNext}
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
