import type { Game } from '@/features/game/types';
import type { WishlistGameItem, LibraryGameItem } from '@/features/profile/types';
import { createBaseGame } from '@/features/game/lib/utils';

export const wishlistItemToGame = (item: WishlistGameItem): Game =>
  createBaseGame(item.gameId, item.gameName, {
    header_image: item.headerImage ?? '',
    game_initial_price: item.gameInitialPrice ?? 0,
    game_final_price: item.gameFinalPrice ?? 0, // gameInitialPrice 오타도 함께 수정했습니다.
    game_discount: item.gameDiscount ?? 0, // 할인율도 API에 있어서 추가했습니다.
    rating: item.rating, // rating 추가!
    genres: item.genres ?? [], // 장르도 API에 있어서 추가했습니다.
  });

export const libraryItemToGame = (item: LibraryGameItem): Game =>
  createBaseGame(item.gameId, item.gameName, {
    header_image: item.headerImage ?? '',
    rating: item.rating ?? 0,
    like_count: item.likeCount ?? 0,
    average_playtime_2weeks: item.playtime2weeks ?? 0,
    average_playtime_forever: item.playtimeForever ?? 0,
    genres: item.genres ?? [],
  });

export const dedupeGamesById = (list: Game[]): Game[] => {
  const seen = new Set<number>();
  return list.filter((game) => {
    if (seen.has(game.game_id)) {
      return false;
    }
    seen.add(game.game_id);
    return true;
  });
};
