import type { Game } from '@/features/game/types';
import type { WishlistGameItem, LibraryGameItem } from '@/features/profile/types';

const createBaseGame = (
  gameId: number,
  gameName: string,
  overrides: Partial<Game> = {},
): Game => ({
  game_id: gameId,
  game_name: gameName,
  release_date: '',
  game_initial_price: 0,
  game_discount: 0,
  game_final_price: 0,
  game_description: '',
  positive: 0,
  negative: 0,
  is_window: false,
  is_mac: false,
  is_linux: false,
  average_playtime_2weeks: 0,
  average_playtime_forever: 0,
  peak_ccu: 0,
  rating: 0,
  like_count: 0,
  header_image: '',
  created_at: '',
  updated_at: '',
  deleted_at: null,
  is_deleted: false,
  genres: [],
  categories: [],
  tags: [],
  developers: [],
  publishers: [],
  supported_languages: [],
  screenshots: [],
  ...overrides,
});

export const wishlistItemToGame = (item: WishlistGameItem): Game =>
  createBaseGame(item.gameId, item.gameName, {
    header_image: item.headerImage ?? '',
    game_initial_price: item.gameInitialPrice ?? 0,
    game_final_price: item.gameInitialPrice ?? 0,
  });

export const libraryItemToGame = (item: LibraryGameItem): Game =>
  createBaseGame(item.gameId, item.gameName, {
    rating: item.rating ?? 0,
    like_count: item.likeCount ?? 0,
    average_playtime_2weeks: item.playtime2weeks ?? 0,
    average_playtime_forever: item.playtimeForever ?? 0,
    genres: item.genres ?? [],
  });
