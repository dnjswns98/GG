import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userApi } from '@/features/profile/api/userApi';
import type { WishlistGameItem } from '@/features/profile/types';
import { useAuth } from '@/shared/contexts/AuthContext';

export const WISHLIST_QUERY_KEY = ['wishlist', 'me'] as const;

interface WishlistMutationPayload {
  gameId: number;
  gameName?: string;
  headerImage?: string;
}

const EMPTY_WISHLIST: WishlistGameItem[] = [];

export const useWishlist = () => {
  const queryClient = useQueryClient();
  const { isLoggedIn } = useAuth();

  const wishlistQuery = useQuery({
    queryKey: WISHLIST_QUERY_KEY,
    queryFn: () => userApi.getWishlist(),
    staleTime: 300000,
    enabled: isLoggedIn,
  });

  const setWishlist = useCallback(
    (updater: (prev: WishlistGameItem[]) => WishlistGameItem[]) => {
      queryClient.setQueryData<WishlistGameItem[]>(WISHLIST_QUERY_KEY, (old) => {
        const safeOld = Array.isArray(old) ? old : [];
        return updater(safeOld);
      });
    },
    [queryClient],
  );

  const addMutation = useMutation({
    mutationFn: ({ gameId }: WishlistMutationPayload) => userApi.addToWishlist(gameId),
    onMutate: async (payload: WishlistMutationPayload) => {
      await queryClient.cancelQueries({ queryKey: WISHLIST_QUERY_KEY });
      const previous = queryClient.getQueryData<WishlistGameItem[]>(WISHLIST_QUERY_KEY);
      setWishlist((old) => {
        const safeOld = Array.isArray(old) ? old : [];
        return safeOld.some((item) => item.gameId === payload.gameId)
          ? safeOld
          : [
              ...safeOld,
              {
                gameId: payload.gameId,
                gameName: payload.gameName ?? '',
                headerImage: payload.headerImage ?? '',
              },
            ];
      });
      return { previous };
    },
    onError: (_err, _payload, context) => {
      if (context?.previous) {
        queryClient.setQueryData(WISHLIST_QUERY_KEY, context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY });
    },
  });

  const removeMutation = useMutation({
    mutationFn: ({ gameId }: WishlistMutationPayload) => userApi.removeFromWishlist(gameId),
    onMutate: async (payload: WishlistMutationPayload) => {
      await queryClient.cancelQueries({ queryKey: WISHLIST_QUERY_KEY });
      const previous = queryClient.getQueryData<WishlistGameItem[]>(WISHLIST_QUERY_KEY);
      setWishlist((old) => {
        const safeOld = Array.isArray(old) ? old : [];
        return safeOld.filter((item) => item.gameId !== payload.gameId);
      });
      return { previous };
    },
    onError: (_err, _payload, context) => {
      if (context?.previous) {
        queryClient.setQueryData(WISHLIST_QUERY_KEY, context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY });
    },
  });

  const toggle = useCallback(
    async (payload: WishlistMutationPayload, next: boolean) => {
      if (next) {
        await addMutation.mutateAsync(payload);
      } else {
        await removeMutation.mutateAsync(payload);
      }
    },
    [addMutation, removeMutation],
  );

  const isWishlisted = useCallback(
    (gameId: number) => {
      const data = queryClient.getQueryData<WishlistGameItem[]>(WISHLIST_QUERY_KEY);
      return Array.isArray(data) ? Boolean(data.some((item) => item.gameId === gameId)) : false;
    },
    [queryClient],
  );

  const isPending = addMutation.isPending || removeMutation.isPending;

  return {
    wishlist: wishlistQuery.data ?? EMPTY_WISHLIST,
    isLoading: wishlistQuery.isLoading,
    isFetching: wishlistQuery.isFetching,
    error: wishlistQuery.error,
    toggle,
    isWishlisted,
    isPending,
  };
};
