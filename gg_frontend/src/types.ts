export interface Game {
  id: string;
  title: string;
  coverUrl: string;
  genres: string[];
  rating?: number;
  price?: number | null;
  releaseDate?: string;
  description?: string;
  screenshots?: string[];
}

export interface User {
  username: string;
  avatarUrl?: string;
  wishlistCount?: number;
  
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
