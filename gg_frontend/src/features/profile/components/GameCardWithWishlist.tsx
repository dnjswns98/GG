import { useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import GameCard from "@/shared/components/GameCard";
import { Game } from "@/features/game/types";
import { useAuth } from "@/shared/contexts/AuthContext";
import { useWishlist } from "@/features/profile/hooks/useWishlist";

export interface GameCardWithWishlistProps {
  game: Game;
  initialWishlisted?: boolean;
  onWishlistChange?: (next: boolean) => void;
  isOwned?: boolean;
  showOwnedInsteadOfPrice?: boolean;
<<<<<<< Updated upstream
  showPlaytime?: boolean;
  openInModal?: boolean;
}

const GameCardWithWishlist = ({ game, initialWishlisted, onWishlistChange, isOwned, showOwnedInsteadOfPrice, showPlaytime, openInModal }: GameCardWithWishlistProps) => {
=======
}

const GameCardWithWishlist = ({
  game,
  initialWishlisted,
  onWishlistChange,
  isOwned,
  showOwnedInsteadOfPrice,
}: GameCardWithWishlistProps) => {
>>>>>>> Stashed changes
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const {
    isWishlisted: checkWishlisted,
    toggle,
    isLoading: wishlistLoading,
    isPending,
  } = useWishlist();

  const wishlistedFromCache = checkWishlisted(game.game_id);
  const wishlisted =
    wishlistLoading && initialWishlisted !== undefined
      ? initialWishlisted
      : wishlistedFromCache;
  const loading = wishlistLoading || isPending;

  const handleToggle = useCallback(
    async (next: boolean) => {
      if (!isLoggedIn) {
        navigate("/login");
        return false;
      }

      try {
        await toggle(
          {
            gameId: game.game_id,
            gameName: game.game_name,
            headerImage: game.header_image,
          },
          next
        );
        onWishlistChange?.(next);
        return true;
      } catch (error) {
        console.error("위시리스트 업데이트에 실패했습니다.", error);
        return false;
      }
    },
    [
      isLoggedIn,
      navigate,
      toggle,
      game.game_id,
      game.game_name,
      game.header_image,
      onWishlistChange,
    ]
  );

  const wishlistConfig = useMemo(
    () =>
      isLoggedIn
        ? {
            isWishlisted: wishlisted,
            onToggle: handleToggle,
            loading,
          }
        : undefined,
    [isLoggedIn, wishlisted, handleToggle, loading]
  );

<<<<<<< Updated upstream
  return <GameCard game={game} wishlist={wishlistConfig} isOwned={isOwned} showOwnedInsteadOfPrice={showOwnedInsteadOfPrice} showPlaytime={showPlaytime} openInModal={openInModal} />;
=======
  return (
    <GameCard
      game={game}
      wishlist={wishlistConfig}
      isOwned={isOwned}
      showOwnedInsteadOfPrice={showOwnedInsteadOfPrice}
    />
  );
>>>>>>> Stashed changes
};

export default GameCardWithWishlist;
