import axios from "axios";
import {
  PaginatedGames,
  PopularApiResponse,
  GetPopularGamesParams,
  SimilarApiResponse,
} from "@/features/game/types";

const RECOMMEND_API_URL = import.meta.env.VITE_RECOMMEND_API_BASE_URL;

const recommendationApiClient = axios.create({
  baseURL: RECOMMEND_API_URL,
  timeout: 10000,
});

/**
 * 사용자 맞춤 추천 게임 목록 조회
 * @param userId - 사용자 ID
 * @param params - 페이징 및 시드 파라미터 (page, size, seed)
 */
export const getRecommendedGames = async (
  userId: number,
  params?: { page?: number; size?: number; seed?: number }
): Promise<PaginatedGames> => {
  const response = await recommendationApiClient.get<PaginatedGames>(
    `/recommend/${userId}`,
    { params }
  );
  return response.data;
};

/**
 * 인기 게임 목록 조회
 * @param params - 인기 추천 파라미터 (page, size, gamma, delta, beta)
 */
export const getPopularGames = async (
  params?: GetPopularGamesParams
): Promise<PopularApiResponse> => {
  const { data } = await recommendationApiClient.get<PopularApiResponse>(
    "/popular",
    { params }
  );
  return data;
};

/**
 * 유사 게임 목록 조회
 * @param gameId - 게임 ID
 * @param params - 페이징 파라미터 (page, size)
 */
export const getSimilarGames = async (
  gameId: number,
  params?: { page?: number; size?: number }
): Promise<SimilarApiResponse> => {
  const response = await recommendationApiClient.get<SimilarApiResponse>(
    `/similar/${gameId}`,
    { 
      params: {
        page: 1,    // 기본값
        size: 10,   // 기본값
        ...params,  // 전달된 파라미터가 있으면 덮어쓰기
      } 
    }
  );
  return response.data;
};