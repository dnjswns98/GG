import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Star, Heart } from 'lucide-react';
import { Game } from '@/features/game/types';
import ImageWithFallback from './ImageWithFallback';
import { formatKRW } from '@/shared/lib/utils';
import { gameApi } from '@/features/game/api/gameApi';

interface WishlistConfig {
  isWishlisted?: boolean;
  onToggle?: (next: boolean) => Promise<boolean | void> | boolean | void;
  loading?: boolean;
}

interface GameCardProps {
  /** 표시할 게임 정보 */
  game: Game;
  wishlist?: WishlistConfig;
}

/**
 * 개별 게임 정보를 표시하는 카드 컴포넌트입니다.
 * 클릭하면 해당 게임의 상세 페이지로 이동합니다.
 */
const GameCard = ({ game, wishlist }: GameCardProps) => {
  const { data: media } = useQuery({
    queryKey: ['gameMedia', game.game_id],
    queryFn: () => gameApi.getGameMedia(game.game_id),
    enabled: !game.header_image,
    staleTime: 1000 * 60 * 60 * 12, // 12 hours
    gcTime: 1000 * 60 * 60 * 24 * 3, // 3 days
  });

  const headerImage = media?.headerImage || game.header_image;
  const wishlisted = wishlist?.isWishlisted ?? false;

  const handleWishlistClick = async (e: React.MouseEvent) => {
    if (!wishlist || wishlist.loading) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const next = !wishlisted;
    try {
      const result = await wishlist.onToggle?.(next);
      if (result !== false) {
        // rely on parent state via props
      }
    } catch (error) {
      console.error('Wishlist toggle failed', error);
    }
  };

  return (
    <Link to={`/game/${game.game_id}`} className="bg-card rounded-lg overflow-hidden shadow-soft hover:shadow-strong transition-all duration-300 block group focus-ring relative">
      <div className="aspect-[16/9] overflow-hidden">
        <ImageWithFallback
          src={headerImage}
          alt={game.game_name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-lg truncate text-primary">{game.game_name}</h3>
        <p className="text-sm text-muted truncate">
          {game.genres?.join(', ')}
        </p>
        <div className="flex justify-between items-center mt-2">
          <div className="flex items-center gap-1 text-primary">
            {game.rating && (
              <>
                <Star className="w-4 h-4 text-yellow-400" fill="currentColor" />
                <span>{game.rating}</span>
              </>
            )}
          </div>
          <span className="font-semibold text-primary">
            {formatKRW(game.game_final_price)}
          </span>
        </div>
      </div>
      {wishlist && (
        <button
          onClick={handleWishlistClick}
          disabled={wishlist.loading}
          className="absolute top-2 right-2 p-1.5 bg-background/60 text-foreground rounded-full hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-60"
          aria-label={wishlisted ? '위시리스트에서 제거' : '위시리스트에 추가'}
        >
          <Heart className="w-5 h-5" fill={wishlisted ? 'currentColor' : 'none'} />
        </button>
      )}
    </Link>
  );
};

export default GameCard;
