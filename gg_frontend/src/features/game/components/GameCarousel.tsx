import React from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { Game } from '@/features/game/types';
import RecommendedGameCardWithWishlist from './RecommendedGameCardWithWishlist';
import { Button } from '@/shared/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import '@/style/GameCarousel.css';

interface GameCarouselProps {
  games: Game[];
  isLoading: boolean;
}

const GameCarousel: React.FC<GameCarouselProps> = ({ games, isLoading }) => {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: 'start' });

  const scrollPrev = React.useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = React.useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  return (
    <div className="embla">
      <div className="embla__viewport" ref={emblaRef}>
        <div className="embla__container">
          {isLoading
            ? Array.from({ length: 5 }).map((_, index) => (
                <div className="embla__slide" key={index}>
                  <div className="h-full w-full bg-gray-200 animate-pulse rounded-lg" />
                </div>
              ))
            : games.map(game => (
                <div className="embla__slide" key={game.game_id}>
                  <RecommendedGameCardWithWishlist game={game} />
                </div>
              ))}
        </div>
      </div>
      <Button onClick={scrollPrev} className="embla__prev">
        <ChevronLeft />
      </Button>
      <Button onClick={scrollNext} className="embla__next">
        <ChevronRight />
      </Button>
    </div>
  );
};

export default GameCarousel;
