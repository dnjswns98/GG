import { Link } from 'react-router-dom';
import { Star, Heart } from 'lucide-react';
import { Game } from '@/types';
import ImageWithFallback from './ImageWithFallback';

interface GameCardProps {
  /** 표시할 게임 정보 */
  game: Game;
}

/**
 * 개별 게임 정보를 표시하는 카드 컴포넌트입니다.
 * 클릭하면 해당 게임의 상세 페이지로 이동합니다.
 */
const GameCard = ({ game }: GameCardProps) => {
  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log(`Added ${game.title} to wishlist`);
  };

  return (
    <Link to={`/game/${game.id}`} className="bg-card rounded-lg overflow-hidden shadow-soft hover:shadow-strong transition-all duration-300 block group focus-ring relative">
      <div className="aspect-[16/9] overflow-hidden">
        <ImageWithFallback
          src={game.coverUrl}
          alt={game.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-lg truncate text-primary">{game.title}</h3>
        <p className="text-sm text-muted truncate">{game.genres.join(', ')}</p>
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
            {game.price === null ? '무료' : `$${game.price?.toFixed(2)}`}
          </span>
        </div>
      </div>
      <button 
        onClick={handleWishlistClick} 
        className="absolute top-2 right-2 p-1.5 bg-black/50 rounded-full text-white hover:bg-accent hover:text-white transition-colors"
        aria-label="위시리스트에 추가"
      >
        <Heart className="w-5 h-5" />
      </button>
    </Link>
  );
};

export default GameCard;
