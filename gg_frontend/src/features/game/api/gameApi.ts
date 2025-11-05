import { api, subApiClient } from '@/shared/api/client'
import { GameDetailResponse, GameListParams, GameListResponse, GameMediaResponse, GetPopularGamesParams, PopularApiResponse } from '@/features/game/types'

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

  // ✅ 별도 서버 호출: 환경변수 + subApiClient 사용
  getPopularGames: async (params?: GetPopularGamesParams): Promise<PopularApiResponse> => {
    const { data } = await subApiClient.get<PopularApiResponse>('/popular', { params })
    return data
  },


  /**
   * @param gameId - 게임 ID
   * @returns 게임의 이미지 및 영상 정보 (headerImage, screenshots, movies), 에러 발생 시 null
   */
  getGameMedia: async (gameId: number): Promise<GameMediaResponse | null> => {
    try {
      const response = await api.get<GameMediaResponse>(`/api/games/${gameId}/medias`)
      return response.data
    } catch (error) {
      // 401 에러 등 발생 시 null 반환하여 앱이 중단되지 않도록 함
      console.warn(`Failed to fetch media for game ${gameId}`, error)
      return null
    }
  },
}
