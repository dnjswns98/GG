import axios from 'axios';
import {
  GameListItem,
  PaginatedGames,
  PopularApiResponse,
  GetPopularGamesParams,
} from '@/features/game/types';

const RECOMMEND_API_URL = import.meta.env.VITE_RECOMMEND_API_BASE_URL;

const recommendationApiClient = axios.create({
  baseURL: RECOMMEND_API_URL,
  timeout: 10000,
});

export const recommendationApi = {
  /**
   * @param userId - 사용자 ID
   * @returns 추천 게임 목록 (페이지네이션)
   */
  getRecommendedGames: async (userId: number, params?: { page?: number, size?: number, seed?: number }): Promise<PaginatedGames> => {
    const response = await recommendationApiClient.get<PaginatedGames>(`/recommend/${userId}`, { params });
    return response.data;
  },

  /**
   * @returns 인기 게임 목록
   * ✅ (params?: GetPopularGamesParams) 파라미터를 받도록 수정
   */
  getPopularGames: async (params?: GetPopularGamesParams): Promise<PopularApiResponse> => {
    const { data } = await recommendationApiClient.get<PopularApiResponse>('/popular', { params });
    return data;
  },

  /**
   * @param gameId - 게임 ID
   * @returns 유사한 게임 목록
   */
  getSimilarGames: async (gameId: number, params?: { k?: number }): Promise<GameListItem[]> => {
    const response = await recommendationApiClient.get<GameListItem[]>(`/similar/${gameId}`, { params });
    return response.data;
  },
};