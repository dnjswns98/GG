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
  gameInitialPrice?: number;
  gameDiscount?: number; 
  gameFinalPrice?: number; 
  rating?: number; 
  headerImage?: string;
  genres?: string[]; 
}

export interface LibraryGameItem {
  gameId: number;
  gameName: string;
  headerImage?: string;
  rating?: number;
  likeCount?: number;
  playtime2weeks?: number;
  playtimeForever?: number;
  genres?: string[];
}

export interface LibraryApiParams {
  page?: number;
  size?: number;
  sort?: 'ownedPlaytimeForever' | 'rating' | 'price' | 'releaseDate' | 'like' | 'averagePlaytimeForever';
  order?: 'asc' | 'desc';
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  genres?: number[];
  tags?: number[];
  categories?: number[];
  platforms?: string[];
  languages?: string[];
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

// Review API types
export interface ReviewListItem {
  reviewId: number;
  authorId: number;
  authorName: string;
  gameId: number;
  content: string;
  rating: number | null;
  playtime: number | null;
  helpfulCount: number;
  myHelpful: boolean;
  createdAt: string;
}

export interface ReviewRequest {
  content: string;
  rating?: number;
}

export interface MyReviewResponse {
  reviewId: number;
  authorName: string;
  rating: number | null;
  playtime: number | null;
  content: string;
  helpfulCount: number;
  myHelpful: boolean;
  createdAt: string;
}

export interface MyReviewListItem {
  reviewId: number;
  gameId: number;
  gameName: string;
  rating: number | null;
  playtime: number | null;
  content: string;
  helpfulCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MyLikedReviewItem {
  reviewId: number;
  gameId: number;
  gameName: string;
  authorName: string;
  rating: number | null;
  playtime: number | null;
  content: string;
  createdAt: string;
}

export interface GenreRatio {
  genre: string;
  ratio: number;
  totalPlaytime: number;
  recentPlaytime: number;
}

export interface UserSummary {
  reviewCount: number;
  totalHelpfulCount: number;
  ownedGenreRatio: GenreRatio[];
}

export interface TagResponse {
  enabled: boolean;
}
