import { api } from '@/shared/api/client';
import type { ReviewListItem, ReviewRequest, MyReviewResponse, MyReviewListItem, MyLikedReviewItem } from '@/features/profile/types';
import type { PageResponse } from '@/shared/types';

export interface GetReviewsParams {
  page?: number;
  size?: number;
  sort?: 'helpful' | 'rating' | 'playtime' | 'createdAt';
  order?: 'asc' | 'desc';
  minRating?: number;
  minPlaytime?: number;
  start?: string;
  end?: string;
}

export interface ReviewsResponse {
  content: ReviewListItem[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export const reviewApi = {
  getGameReviews: async (gameId: number, params?: GetReviewsParams): Promise<ReviewsResponse> => {
    const response = await api.get<ReviewsResponse>(`/api/review/${gameId}/list`, { params });
    return response.data;
  },

  getMyReview: async (gameId: number): Promise<MyReviewResponse> => {
    const response = await api.get<MyReviewResponse>(`/api/review/${gameId}/me`);
    return response.data;
  },

  createReview: async (gameId: number, data: ReviewRequest): Promise<void> => {
    await api.post(`/api/review/${gameId}`, data);
  },

  updateReview: async (gameId: number, reviewId: number, data: ReviewRequest): Promise<void> => {
    await api.patch(`/api/review/${gameId}/${reviewId}`, data);
  },

  deleteReview: async (reviewId: number): Promise<void> => {
    await api.delete(`/api/review/${reviewId}`);
  },

  addHelpful: async (reviewId: number): Promise<void> => {
    await api.post(`/api/review/help/${reviewId}`);
  },

  removeHelpful: async (reviewId: number): Promise<void> => {
    await api.delete(`/api/review/help/${reviewId}`);
  },

  getMyReviews: async (page: number = 0, size: number = 20): Promise<PageResponse<MyReviewListItem>> => {
    const response = await api.get<PageResponse<MyReviewListItem>>('/api/review/me', {
      params: { page, size }
    });
    return response.data;
  },

  getMyHelpfulReviews: async (page: number = 0, size: number = 20): Promise<PageResponse<MyLikedReviewItem>> => {
    const response = await api.get<PageResponse<MyLikedReviewItem>>('/api/review/help/me', {
      params: { page, size }
    });
    return response.data;
  },
};
