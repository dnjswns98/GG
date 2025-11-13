import { api } from '@/shared/api/client';
import type { WishlistGameItem, LibraryGameItem, LibraryApiParams, UserSummary, TagResponse } from '@/features/profile/types';
import type { PageResponse } from '@/shared/types';
import type { GameFilters } from '@/features/game/types';

export interface UserAvatarResponse {
  avatarUrl: string;
}

export interface AdultContentFilterResponse {
  enabled: boolean;
}

export interface AdultContentFilterRequest {
  enabled: boolean;
}

export const userApi = {
  getWishlist: async (params?: GameFilters): Promise<WishlistGameItem[]> => {
    const response = await api.get<WishlistGameItem[]>('/api/wishlist/me', { params });
    return response.data;
  },
  getLibrary: async (params?: LibraryApiParams): Promise<PageResponse<LibraryGameItem>> => {
    const response = await api.get<PageResponse<LibraryGameItem>>('/api/library/me', { params });
    return response.data;
  },
  syncLibrary: async (): Promise<void> => {
    await api.post('/api/library/me');
  },
  addToWishlist: async (gameId: number): Promise<void> => {
    await api.post('/api/wishlist/me', null, { params: { gameId } });
  },
  removeFromWishlist: async (gameId: number): Promise<void> => {
    await api.delete(`/api/wishlist/me/${gameId}`);
  },
  deleteAccount: async (): Promise<void> => {
    await api.delete('/api/user/');
  },
  getUserSummary: async (): Promise<UserSummary> => {
    const response = await api.get<UserSummary>('/api/user/summary');
    return response.data;
  },
  getUserTags: async (): Promise<TagResponse> => {
    const response = await api.get<TagResponse>('/api/user/tag');
    return response.data;
  },
  getAvatar: async (): Promise<UserAvatarResponse> => {
    const response = await api.get<UserAvatarResponse>('/api/user/avatar');
    return response.data;
  },
  getAdultContentFilter: async (): Promise<AdultContentFilterResponse> => {
    const response = await api.get<AdultContentFilterResponse>('/api/user/tag');
    return response.data;
  },
  updateAdultContentFilter: async (data: AdultContentFilterRequest): Promise<void> => {
    await api.patch('/api/user/tag', data);
  },
};
