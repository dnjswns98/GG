import { api } from '@/shared/api/client';
import type { WishlistGameItem, LibraryGameItem, UserSummary, TagResponse } from '@/features/profile/types';

export interface UserAvatarResponse {
  avatarUrl: string;
}

export const userApi = {
  getWishlist: async (): Promise<WishlistGameItem[]> => {
    const response = await api.get<WishlistGameItem[]>('/api/wishlist/me');
    return response.data;
  },
  getLibrary: async (): Promise<LibraryGameItem[]> => {
    const response = await api.get<LibraryGameItem[]>('/api/library/me');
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
};
