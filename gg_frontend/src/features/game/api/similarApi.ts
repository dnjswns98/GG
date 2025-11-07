// // src/features/game/api/similarApi.ts

// import axios from 'axios';

// // 1. 요청에 사용할 axios 인스턴스 생성 (제공해주신 baseURL 사용)
// const apiClient = axios.create({
//   baseURL: 'https://goodgamefinder.xyz',
// });

// /**
//  * 백엔드 /py/similar/{game_id} API의 응답 타입
//  */
// interface SimilarApiResponse {
//   game_id: number;
//   items: number[]; // 유사한 게임 ID 목록
// }

// export const similarApi = {
//   /**
//    * 특정 게임과 유사한 게임 ID 목록을 가져옵니다.
//    * @param game_id - 기준이 되는 게임의 ID
//    * @param k - 가져올 유사한 게임의 수 (기본값 4)
//    * @returns {Promise<SimilarApiResponse>} - game_id와 items (ID 배열)를 포함하는 객체
//    */
//   getSimilarGameIds: async (
//     game_id: number,
//     k: number = 4,
//   ): Promise<SimilarApiResponse> => {
//     try {
//       const response = await apiClient.get<SimilarApiResponse>(
//         `/py/similar/${game_id}`,
//         {
//           params: { k }, // 쿼리 파라미터로 k=4 전달
//         },
//       );
//       return response.data;
//     } catch (error) {
//       console.error('Failed to fetch similar game IDs:', error);
//       // 에러 발생 시 빈 배열을 반환하도록 처리
//       return { game_id: game_id, items: [] };
//     }
//   },
// };