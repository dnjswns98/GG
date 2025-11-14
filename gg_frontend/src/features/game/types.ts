import type { PageResponse } from '@/shared/types';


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
  headerImage: string;
  screenshots: string[];
  movies: string[];
}

export interface GameMediaResponse {
  gameId: number;
  headerImage: string;
  screenshots: string[];
  movies: string[];
}

export interface Game {
  game_id: number;
  game_name: string;
  release_date: string;
  game_initial_price: number;
  game_discount: number;
  game_final_price: number;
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
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  is_deleted: boolean;
  genres?: string[];
  categories?: string[];
  tags?: string[];
  developers?: string[];
  publishers?: string[];
  supported_languages?: string[];
  screenshots?: string[];
  movies?: string[];
  rank?: number;
}

export interface GameFilters {
  q?: string;
  sort?: 'rating' | 'price' | 'releaseDate' | 'discount' | 'like' | 'averagePlaytime2weeks' | 'averagePlaytimeForever';
  order?: 'asc' | 'desc';
  genres?: number[];
  categories?: number[];
  tags?: number[];
  platforms?: ('windows' | 'mac' | 'linux')[];
  languages?: ('ko' | 'en' | 'ja' | 'zh-cn' | 'zh-tw')[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  discountFrom?: number;
  releasedFrom?: string;
  releasedTo?: string;
  onSale?: boolean; // UI 헬퍼용 (실제 API 요청엔 포함되지 않고 handleFilterChange에서 변환됨)
}

export interface GetGamesParams extends GameFilters {
  page?: number;
  size?: number;
}

export interface GameListItem {
  gameId: number;
  gameName: string;
  gameInitialPrice: number;
  gameDiscount: number;
  gameFinalPrice: number;
  rating: number;
  genres: string[];
  headerImage?: string;
  explanation?: string;
}

export type GameListResponse = PageResponse<GameListItem>;

export interface PaginatedGames {
  title: string;
  page: number;
  size: number;
  total: number;
  items: GameListItem[];
}

// Chatbot types
export interface SourceGame {
  name: string;
  url: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
  sourceGames?: SourceGame[];
}

export interface ChatRequest {
  user_id: string;
  message: string;
}

export interface ChatResponse {
  user_id: string;
  answer: string;
  source_games?: SourceGame[];
}

// Akinator types
export interface AkinatorQuestion {
  id: number;
  content: string;
}

export interface AkinatorAnswer {
  id: number;
  content: string;
}

export interface AkinatorResult {
  gameId?: number;
  gameName: string;
  headerImage?: string;
  gamePrice?: number;
}

export interface AkinatorQuestionResponse {
  isLastStep: boolean;
  questions: AkinatorQuestion | null;
  answer: AkinatorAnswer[] | null;
  result: AkinatorResult | null;
}


// GetPopularGamesParams 타입 정의
export interface GetPopularGamesParams {
  page?: number;
  size?: number;
  gamma?: number;
  delta?: number;
  beta?: number;
}

// PopularGameItem 타입 정의 (API 응답의 'items' 배열 안의 객체)
export interface PopularGameItem {
  gameId: number;
  gameName: string;
  gameInitialPrice: number;
  gameDiscount: number;
  gameFinalPrice: number;
  rating: number | null; // API 명세에 따르면 0으로 되어 있으나, null이 올 수도 있으므로
  headerImage: string;
  genres: string[]; // genres는 배열로 되어 있습니다.
}

// PopularApiResponse 타입 정의 (GET /py/popular 전체 응답)
export interface PopularApiResponse {
  title: string;
  page: number;
  size: number;
  total: number;
  items: PopularGameItem[]; // 'popular_items' 대신 'items' 필드를 사용합니다.
}

export interface Attribute {
  attributeId: number;
  attributeName: string;
}

// Similar API 응답 아이템 타입
export interface SimilarGameItem {
  gameId: number;
  gameName: string;
  gameInitialPrice: number;
  gameDiscount: number;
  gameFinalPrice: number;
  rating: number;
  headerImage: string;
  genres: string[];
  explanation: string;
}

// Similar API 응답 전체 타입
export interface SimilarApiResponse {
  title: string;
  page: number;
  size: number;
  total: number;
  items: SimilarGameItem[];
}

export interface PlayerRankingGameItem {
  gameId: number;
  playerCount: number;
  rank: number;
  gameName: string;
  gameInitialPrice: number;
  gameDiscount: number;
  gameFinalPrice: number;
  rating: number;
  headerImage: string;
  genres: string[];
}

export type PlayerRankingApiResponse = PageResponse<PlayerRankingGameItem>;

export interface GetPlayerRankingsParams {
  group?: 'top100' | 'top500' | 'top1000' | 'all';
  page?: number;
  size?: number;
}

export interface StreamChunk {
  type: 'games' | 'token' | 'done' | 'error';
  data: {
    games?: SourceGame[];
    token?: string;
    message?: string;
  };
}