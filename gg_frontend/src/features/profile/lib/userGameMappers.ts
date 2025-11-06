import type { Game } from '@/features/game/types';
import type { WishlistGameItem, LibraryGameItem } from '@/features/profile/types';
import { createBaseGame } from '@/features/game/lib/utils';

export const wishlistItemToGame = (item: WishlistGameItem): Game =>
  createBaseGame(item.gameId, item.gameName, {
    header_image: item.headerImage ?? '',
    game_initial_price: item.gameInitialPrice ?? 0,
    game_final_price: item.gameInitialPrice ?? 0,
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