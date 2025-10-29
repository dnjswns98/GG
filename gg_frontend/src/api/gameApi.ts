import { api } from './client'
import { GameDetailResponse, GameListParams, GameListResponse } from '../types'

export const gameApi = {
  /**
   * @param gameId - 게임 ID
   * @returns - 게임 상세 정보 
   */
  getGameDetail: async (gameId: number): Promise<GameDetailResponse> => {
    const response = await api.get<GameDetailResponse>(`/api/games/${gameId}`)
    return response.data
  },

  /**
   * @param params - 필터, 정렬, 페이징 처리 
   * @returns 페이징 처리된 게임 목록
   */
  getGames: async (params?: GameListParams): Promise<GameListResponse> => {
    const response = await api.get<GameListResponse>('/api/games', { params })
    return response.data
  },
}
