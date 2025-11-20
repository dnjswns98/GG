import { Link } from "react-router-dom";
import { Star, Heart, Info } from "lucide-react";
import { Game } from "@/features/game/types";
import ImageWithFallback from "@/shared/components/ImageWithFallback";
import { formatKRW } from "@/shared/lib/utils";
import { useState, useRef } from "react";
import { createPortal } from "react-dom";

interface WishlistConfig {
  isWishlisted?: boolean;
  onToggle?: (next: boolean) => Promise<boolean | void> | boolean | void;
  loading?: boolean;
}

interface RecommendedGameCardProps {
  game: Game;
  wishlist?: WishlistConfig;
  isOwned?: boolean;
}

const RecommendedGameCard = ({ game, wishlist, isOwned = false }: RecommendedGameCardProps) => {
  const headerImage = game.header_image;
  const wishlisted = wishlist?.isWishlisted ?? false;
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const tooltipTriggerRef = useRef<HTMLDivElement>(null);

  const handleWishlistClick = async (e: React.MouseEvent) => {
    if (!wishlist || wishlist.loading) return;
    e.preventDefault();
    e.stopPropagation();
    
    const next = !wishlisted;
    try {
      await wishlist.onToggle?.(next);
    } catch (error) {
      console.error("Wishlist toggle failed", error);
    }
  };

  const updateTooltipPosition = () => {
    if (tooltipTriggerRef.current) {
      const rect = tooltipTriggerRef.current.getBoundingClientRect();
      setTooltipPosition({
        top: rect.bottom + 4,
        left: rect.left,
      });
    }
  };

  const handleTooltipMouseEnter = () => {
    updateTooltipPosition();
    setShowTooltip(true);
  };

  const handleTooltipMouseLeave = () => {
    setShowTooltip(false);
  };

  return (
    <Link
      to={`/game/${game.game_id}`}
      className="bg-card rounded-lg overflow-visible shadow-soft hover:shadow-strong transition-all duration-300 block group focus-ring relative"
    >
      {/* 게임 썸네일 이미지 영역 */}
      <div className="aspect-[16/9] overflow-hidden rounded-t-lg">
        <ImageWithFallback
          src={headerImage}
          alt={game.game_name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      </div>

      {/* 게임 텍스트 정보 영역 */}
      <div className="p-4">
        <h3 className="font-semibold text-lg truncate text-primary">
          {game.game_name}
        </h3>
        <p className="text-sm text-muted truncate">{game.genres?.join(", ")}</p>
        

        
        <div className="flex justify-between items-center mt-2">
          {/* 평점 정보 */}
          <div className="flex items-center gap-1 text-primary">
            {game.rating != null && (
              <>
                <Star className="w-4 h-4 text-yellow-400" fill="currentColor" />
                <span>{Number(game.rating).toFixed(1)}</span>
              </>
            )}
          </div>
          {/* 가격 표시 */}
          <div className="flex items-center gap-2">
            <span className="font-semibold text-primary">
              {formatKRW(game.game_final_price)}
            </span>
            {isOwned && (
              <span className="text-xs bg-green-500/20 text-green-500 px-2 py-0.5 rounded">
                보유
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 추천 이유 버튼 (왼쪽 상단) */}
      {game.game_description && (
        <>
          <div 
            ref={tooltipTriggerRef}
            className="absolute top-2 left-2 z-[9999]"
            onMouseEnter={handleTooltipMouseEnter}
            onMouseLeave={handleTooltipMouseLeave}
          >
            <div className="p-1.5 bg-blue-500 text-white rounded-full cursor-pointer">
              <Info className="w-4 h-4" />
            </div>
          </div>
          {showTooltip && typeof document !== 'undefined' && createPortal(
            <div
              className="fixed w-64 p-2 bg-orange-500/95 text-white text-xs rounded shadow-xl z-[99999] pointer-events-none transition-opacity duration-200"
              style={{
                top: `${tooltipPosition.top}px`,
                left: `${tooltipPosition.left}px`,
              }}
            >
              {game.game_description}
            </div>,
            document.body
          )}
        </>
      )}

      {/* 위시리스트 버튼 (우측 상단) */}
      {wishlist && (
        <button
          onClick={handleWishlistClick}
          disabled={wishlist.loading}
          className="absolute top-2 right-2 p-1.5 bg-background/60 text-foreground rounded-full hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-60"
          aria-label={wishlisted ? "위시리스트에서 제거" : "위시리스트에 추가"}
        >
          <Heart
            className="w-5 h-5"
            fill={wishlisted ? "currentColor" : "none"}
          />
        </button>
      )}
    </Link>
  );
};

export default RecommendedGameCard;