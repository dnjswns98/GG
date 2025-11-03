import { chatApiClient } from '@/shared/api/client';
import type { ChatRequest, ChatResponse } from '@/features/game/types';

export const chatApi = {
  sendMessage: async (userId: string, message: string): Promise<ChatResponse> => {
    const request: ChatRequest = {
      user_id: userId,
      message,
    };

    const response = await chatApiClient.post<ChatResponse>('/api/v1/chat', request);
    return response.data;
  },
};
