import axios from 'axios';
import { GameListItem } from '@/features/game/types';

const recommendationApiClient = axios.create({
  baseURL: 'https://goodgamefinder.xyz',
  timeout: 10000,
});

export const recommendationApi = {
  /**
   * @param userId - 사용자 ID
   * @returns 추천 게임 목록
   */
  getRecommendedGames: async (userId: number): Promise<GameListItem[]> => {
    const response = await recommendationApiClient.get<GameListItem[]>(`/py/recommend/${userId}`);
    return response.data;
  },

  /**
   * @returns 인기 게임 목록
   */
  getPopularGames: async (): Promise<GameListItem[]> => {
    const response = await recommendationApiClient.get<GameListItem[]>('/py/popular');
    return response.data;
  },

  /**
   * @param gameId - 게임 ID
   * @returns 유사한 게임 목록
   */
  getSimilarGames: async (gameId: number, params?: { k?: number }): Promise<GameListItem[]> => {
    const response = await recommendationApiClient.get<GameListItem[]>(`/py/similar/${gameId}`, { params });
    return response.data;
  },
};
