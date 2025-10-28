export interface Genre {
  genre_id: number;
  genre_name: string;
}

export interface Category {
  category_id: number;
  category_name: string;
}

export interface Tag {
  tag_id: number;
  tag_name: string;
}

export interface Developer {
  developer_id: number;
  developer_name: string;
}

export interface Publisher {
  publisher_id: number;
  publisher_name: string;
}

export interface SupportedLanguage {
  supported_language_id: number;
  language: string;
}

// Backend API response type for game detail
export interface GameDetailResponse {
  gameId: number;
  gameName: string;
  releaseDate: string;
  gameInitialPrice: number;
  gameDiscount: number;
  gameFinalPrice: number;
  gameDescription: string;
  positive: number;
  negative: number;
  isWindow: boolean;
  isMac: boolean;
  isLinux: boolean;
  averagePlaytime2weeks: number;
  averagePlaytimeForever: number;
  peakCcu: number;
  rating: number;
  likeCount: number;
  developers: string[];
  publishers: string[];
  genres: string[];
  tags: string[];
  categories: string[];
  languages: string[];
}

export interface Game {
  game_id: number;
  game_name: string;
  release_date: string;
  game_initial_price: number;
  game_discount: number;
  game_final_price: number; // Fixed typo: gmae -> game
  game_description: string;
  positive: number;
  negative: number;
  is_window: boolean;
  is_mac: boolean;
  is_linux: boolean;
  average_playtime_2weeks: number;
  average_playtime_forever: number;
  peak_ccu: number;
  rating: number;
  like_count: number;
  header_image: string;
  created_at: string; // Or Date
  updated_at: string; // Or Date
  deleted_at?: string | null; // Or Date
  is_deleted: boolean;
  // Assuming the API will return these as nested objects
  genres?: Genre[];
  categories?: Category[];
  tags?: Tag[];
  developers?: Developer[];
  publishers?: Publisher[];
  supported_languages?: SupportedLanguage[];
  screenshots?: string[]; // This was in the original type, but not in the SQL schema. Keeping it for now.
}

export interface User {
  user_id: number;
  steam_id: number;
  user_name: string;
  created_at: string; // Or Date
  updated_at: string; // Or Date
  avatarUrl?: string; // This was in the original type, not in SQL. Might be derived from steam_id.
}

export interface OwnedGame {
  owned_game_id: number;
  user_id: number;
  game_id: number;
  playtime_2weeks: number;
  playtime_forever: number;
  game?: Game; // Optional: to include game details
}

export interface LikeGame {
  like_game_id: number;
  user_id: number;
  game_id: number;
  game?: Game; // Optional: to include game details
}

export interface Review {
  review_id: number;
  user_id: number;
  game_id: number;
  review: string;
  rating: number;
  is_helpful: number;
  user?: User; // Optional: to include user details
}

export interface GameFilters {
  q?: string;
  sort?: 'popularity' | 'price' | 'rating' | 'releaseDate';
  order?: 'asc' | 'desc';
  category?: string[];
  priceMin?: number;
  priceMax?: number;
  ratingMin?: number;
  releaseFrom?: string;
  releaseTo?: string;
}

export interface GetGamesParams extends GameFilters {
  page?: number;
  limit?: number;
}