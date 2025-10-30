import { api } from '@/shared/api/client';
import type { WishlistGameItem, LibraryGameItem } from '@/features/profile/types';

export const userApi = {
  getWishlist: async (): Promise<WishlistGameItem[]> => {
    const response = await api.get<WishlistGameItem[]>('/wishlist/me');
    return response.data;
  },
  getLibrary: async (): Promise<LibraryGameItem[]> => {
    const response = await api.get<LibraryGameItem[]>('/api/library/');
    return response.data;
  },
  syncLibrary: async (): Promise<void> => {
    await api.post('/api/library/me');
  },
};
