import { api } from "@/shared/api/client";
import {
  GameDetailResponse,
  GetGamesParams,
  GameListResponse,
  GameMediaResponse,
  GetPlayerRankingsParams,
  PlayerRankingApiResponse,
} from "@/features/game/types";

export const gameApi = {
  /*
   * @param gameId - 게임 ID
   * @returns - 게임 상세 정보
   */
  getGameDetail: async (gameId: number): Promise<GameDetailResponse> => {
    const response = await api.get<GameDetailResponse>(`/api/games/${gameId}`);
    return response.data;
  },

  /**
   * @param params - 필터, 정렬, 페이징 처리
   * @returns 페이징 처리된 게임 목록
   */
  getGames: async (params?: GetGamesParams): Promise<GameListResponse> => {
    const response = await api.get<GameListResponse>("/api/games", { params });
    return response.data;
  },

  /**
   * @param params - 랭킹 그룹, 조회할 개수
   * @returns 플레이어 수 랭킹
   */
  getPlayerRankings: async (
    params?: GetPlayerRankingsParams
  ): Promise<PlayerRankingApiResponse> => {
    const response = await api.get<PlayerRankingApiResponse>(
      "/api/games/players/rankings",
      { params }
    );
    return response.data;
  },

  /**
   * @param gameId - 게임 ID
   * @returns 게임의 이미지 및 영상 정보 (headerImage, screenshots, movies), 에러 발생 시 null
   */
  getGameMedia: async (gameId: number): Promise<GameMediaResponse | null> => {
    try {
      const response = await api.get<GameMediaResponse>(
        `/api/games/${gameId}/medias`
      );
      return response.data;
    } catch (error) {
      // 401 에러 등 발생 시 null 반환하여 앱이 중단되지 않도록 함
      console.warn(`Failed to fetch media for game ${gameId}`, error);
      return null;
    }
  },

  getGenres: async (): Promise<GenreAttribute[]> => {
    const response = await api.get<GenreAttribute[]>("/api/attribute/genre");
    return response.data;
  },
};

export interface GenreAttribute {
  attributeId: number;
  attributeName: string;
}
