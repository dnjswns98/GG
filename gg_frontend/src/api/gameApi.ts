import { api } from './client'
import { GameDetailResponse } from '../types'

export const gameApi = {
  /**
   * Get game detail by game ID
   * @param gameId - The ID of the game
   * @returns Promise with game detail data
   */
  getGameDetail: async (gameId: number): Promise<GameDetailResponse> => {
    const response = await api.get<GameDetailResponse>(`/api/games/${gameId}`)
    return response.data
  },
}
