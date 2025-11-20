// src/features/game/components/GameRankingList.tsx

import { useState, useEffect } from "react";
import { Game } from "@/features/game/types";
import { useNavigate } from "react-router-dom";
import { gameApi } from "@/features/game/api/gameApi";

interface GameRankingListProps {
  games: Game[];
  isLoading: boolean;
  selectedGroup: string; // 현재 선택된 그룹 (top100, top500 등)
  page: number; // 현재 페이지 번호
}

const GameRankingList = ({
  games,
  isLoading,
  selectedGroup = "top100",
  page = 1,
}: GameRankingListProps) => {
  const navigate = useNavigate();
  // 마우스 올린 게임
  const [hoveredGame, setHoveredGame] = useState<Game | null>(null);
  const [hoveredScreenshots, setHoveredScreenshots] = useState<string[]>([]);

  useEffect(() => {
    if (games.length === 0) return;

    const first = games[0];
    setHoveredGame(first);

    (async () => {
      try {
        const media = await gameApi.getGameMedia(first.game_id);
        if (media?.screenshots?.length) {
          setHoveredScreenshots(media.screenshots.slice(0, 4));
        } else {
          setHoveredScreenshots([first.header_image]);
        }
      } catch (err) {
        console.error(err);
        setHoveredScreenshots([first.header_image]);
      }
    })();
  }, [games]);

  const formatNumber = (num: number) =>
    new Intl.NumberFormat("ko-KR").format(num);

  const renderPrice = (game: Game) => {
    if (game.game_initial_price === 0 || game.game_initial_price === null) {
      return <span className="font-medium">무료 플레이</span>;
    }
    return <span>₩ {formatNumber(game.game_initial_price)}</span>;
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center p-2 h-[64px] bg-muted/30 animate-pulse"
          >
            <div className="w-8 h-8 bg-muted rounded-md" />{" "}
            {/* 순위 스켈레톤 */}
            <div className="w-[120px] h-[45px] bg-muted rounded-md hidden sm:block" />{" "}
            {/* 이미지 스켈레톤 */}
            <div className="flex-1 h-6 bg-muted rounded-md" />{" "}
            {/* 게임명 스켈레톤 */}
            <div className="w-20 h-6 bg-muted rounded-md" />{" "}
            {/* 가격/인원 스켈레톤 */}
          </div>
        ))}
      </div>
    );
  }

  return (
    // 게임 순위 리스트
    <div className="flex w-full gap-2 items-start">
      {/* 왼쪽 전체 */}
      <div className="flex flex-col flex-1">
        {/* 헤더 */}
        <div className="grid grid-cols-[auto_1fr_auto] gap-x-2 sm:gap-x-4 px-2 sm:px-4 py-2 text-muted-foreground text-base border-b border-border/50 mb-2">
          <div className="w-8 text-center">#</div>
          <div>게임 / 가격</div>
          <div className="w-[80px] sm:w-[100px] md:w-[150px] text-right">
            <span className="hidden sm:inline">현재 </span>플레이어
          </div>
        </div>

        {/* 게임 리스트 */}
        <div className="flex flex-col gap-1">
          {games.map((game, index) => {
            const rank = game.rank ?? index + 1;
            const isTopThree = rank <= 3;
            const getRankColor = () => {
              if (rank === 1) return "text-yellow-500";
              if (rank === 2) return "text-gray-400";
              if (rank === 3) return "text-amber-600";
              return "text-muted-foreground group-hover:text-foreground";
            };

            const isActive = hoveredGame?.game_id === game.game_id;

            return (
              <div
                key={game.game_id}
                onClick={() =>
                  navigate(`/game/${game.game_id}`, {
                    state: {
                      selectedGroup,
                      page,
                    },
                  })
                }
                onMouseEnter={async () => {
                  setHoveredGame(game);

                  try {
                    const media = await gameApi.getGameMedia(game.game_id);
                    if (media?.screenshots?.length) {
                      setHoveredScreenshots(media.screenshots.slice(0, 4));
                    } else {
                      // 스크린샷이 없을 때는 헤더 이미지라도 추가
                      setHoveredScreenshots([game.header_image]);
                    }
                  } catch (err) {
                    console.error(err);
                    setHoveredScreenshots([game.header_image]);
                  }
                }}
                className={`
                  grid grid-cols-[auto_1fr_auto]
                  gap-x-2 sm:gap-x-4 items-center
                  px-2 sm:px-4 py-2
                  cursor-pointer group
                  transition-colors
                  ${isActive ? "glass-card" : ""}
                `}
              >
                {/* 순위 */}
                <div
                  className={`w-8 text-center font-bold text-lg ${getRankColor()}`}
                >
                  {rank}
                </div>

                {/* 게임 정보 */}
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={game.header_image}
                    alt={game.game_name}
                    className="w-[120px] h-[45px] object-cover hidden sm:block"
                  />

                  {/* 타이틀 + 가격 한 박스 */}
                  <div className="flex-1 min-w-0">
                    {/* 양끝 정렬 */}
                    <div className="flex items-baseline justify-between gap-2">
                      {/* 게임 타이틀 */}
                      <span
                        className={`font-medium truncate text-base sm:text-sm ${
                          isTopThree ? "font-bold" : ""
                        }`}
                      >
                        {game.game_name}
                      </span>
                      {/* 가격 */}
                      <span className="shrink-0 text-base sm:text-sm">
                        {renderPrice(game)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 현재 플레이어 수 */}
                <div className="w-[80px] sm:w-[100px] md:w-[150px] text-right text-base sm:text-sm">
                  <span className="font-bold text-blue-600">
                    {formatNumber(game.peak_ccu)}
                  </span>
                  <span className="hidden sm:inline font-bold text-blue-600">
                    {" "}
                    명
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* 오른쪽 : 호버한 게임 간단 정보 */}
      <div
        className={`
          hidden md:block
          w-[400px]
          rounded-md
          p-4
          transition-colors duration-200
          ${hoveredGame ? "glass-card" : ""}
          overflow-y-auto
          sticky top-4
          self-start
        `}
      >
        {hoveredGame ? (
          <div className="flex flex-col gap-3 h-full">
            <h3 className="font-semibold text-sm md:text-base">
              {hoveredGame.game_name}
            </h3>

            {/* 종렬 스크린샷 리스트 */}
            <div className="flex flex-col gap-3 max-h-[700px] overflow-y-auto">
              {hoveredScreenshots.slice(0, 5).map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt={`screenshot-${i}`}
                  className="w-full h-[160px] object-cover rounded-md"
                />
              ))}
            </div>

            {hoveredGame?.genres && hoveredGame.genres.length > 0 && (
              <div className="text-[16px] text-muted-foreground">
                {hoveredGame.genres.slice(0, 4).join(" • ")}
              </div>
            )}

            <div className="flex justify-between items-center text-base border-t border-border/40 pt-2 mt-auto">
              <div>가격: {renderPrice(hoveredGame)}</div>
              <div>동시 접속: {formatNumber(hoveredGame.peak_ccu)}명</div>
            </div>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground leading-relaxed">
            왼쪽에서 게임에 마우스를 올리면
            <br />
            여기에서 간단한 정보를 보여줄게요.
          </div>
        )}
      </div>
    </div>
  );
};

export default GameRankingList;
