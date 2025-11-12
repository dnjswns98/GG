// src/features/game/components/GameRankingList.tsx

import { Game } from '@/features/game/types';
// import { Skeleton } from '@/shared/components/ui/skeleton'; // 이 줄 제거
import { useNavigate } from 'react-router-dom';

interface GameRankingListProps {
  games: Game[];
  isLoading: boolean;
}

const GameRankingList = ({ games, isLoading }: GameRankingListProps) => {
  const navigate = useNavigate();

  const formatNumber = (num: number) => new Intl.NumberFormat('ko-KR').format(num);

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
          // Skeleton 컴포넌트 대신 Tailwind의 animate-pulse 사용
          <div key={i} className="flex items-center gap-4 p-2 h-[64px] bg-muted/30 rounded-lg animate-pulse">
            <div className="w-8 h-8 bg-muted rounded-md" /> {/* 순위 스켈레톤 */}
            <div className="w-[120px] h-[45px] bg-muted rounded-md hidden sm:block" /> {/* 이미지 스켈레톤 */}
            <div className="flex-1 h-6 bg-muted rounded-md" /> {/* 게임명 스켈레톤 */}
            <div className="w-20 h-6 bg-muted rounded-md" /> {/* 가격/인원 스켈레톤 */}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full text-sm">
      <div className="grid grid-cols-[auto_1fr_auto_auto] gap-x-2 sm:gap-x-4 px-2 sm:px-4 py-2 text-muted-foreground text-xs border-b border-border/50 mb-2">
        <div className="w-8 text-center">#</div>
        <div>게임</div>
        <div className="w-[80px] sm:w-[100px] md:w-[150px] text-right">가격</div>
        <div className="w-[80px] sm:w-[100px] md:w-[150px] text-right">
          <span className="hidden sm:inline">현재 </span>플레이어
        </div>
      </div>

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
          
          return (
            <div
              key={game.game_id}
              onClick={() => navigate(`/game/${game.game_id}`)}
              className={`grid grid-cols-[auto_1fr_auto_auto] gap-x-2 sm:gap-x-4 items-center px-2 sm:px-4 py-2 hover:bg-accent/50 rounded-lg cursor-pointer transition-colors group ${
                isTopThree ? "bg-accent/20" : ""
              }`}
            >
              <div className={`w-8 text-center font-bold text-lg ${getRankColor()}`}>
                {rank}
              </div>

              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={game.header_image}
                  alt={game.game_name}
                  className="w-[120px] h-[45px] object-cover rounded hidden sm:block"
                />
                <span className={`font-medium truncate text-xs sm:text-sm ${
                  isTopThree ? "font-bold" : ""
                }`}>{game.game_name}</span>
              </div>

              <div className="w-[80px] sm:w-[100px] md:w-[150px] text-right flex justify-end items-center text-xs sm:text-sm">
                {renderPrice(game)}
              </div>

              <div className="w-[80px] sm:w-[100px] md:w-[150px] text-right text-xs sm:text-sm">
                <span className="font-bold text-blue-600">{formatNumber(game.peak_ccu)}</span>
                <span className="hidden sm:inline font-bold text-blue-600"> 명</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default GameRankingList;