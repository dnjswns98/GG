import type { Game } from '@/features/game/types';

export interface User {
  user_id: number;
  steam_id: number;
  user_name: string;
  created_at: string;
  updated_at: string;
  avatarUrl?: string;
}

export interface OwnedGame {
  owned_game_id: number;
  user_id: number;
  game_id: number;
  playtime_2weeks: number;
  playtime_forever: number;
  game?: Game;
}

export interface LikeGame {
  like_game_id: number;
  user_id: number;
  game_id: number;
  game?: Game;
}

export interface WishlistGameItem {
  gameId: number;
  gameName: string;
  headerImage?: string;
  gameInitialPrice?: number;
}

export interface LibraryGameItem {
  gameId: number;
  gameName: string;
  rating?: number;
  likeCount?: number;
  playtime2weeks?: number;
  playtimeForever?: number;
  genres?: string[];
}

export interface Review {
  review_id: number;
  user_id: number;
  game_id: number;
  review: string;
  rating: number;
  is_helpful: number;
  user?: User;
}
