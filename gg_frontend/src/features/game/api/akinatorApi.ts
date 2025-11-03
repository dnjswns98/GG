import { api } from '@/shared/api/client';
import type { AkinatorQuestionResponse } from '@/features/game/types';

export const akinatorApi = {
  getQuestion: async (): Promise<AkinatorQuestionResponse> => {
    const response = await api.post<AkinatorQuestionResponse>('/api/akinator/question');
    return response.data;
  },

  submitAnswer: async (answerId: number): Promise<void> => {
    await api.get('/api/akinator/answer', {
      params: { answerId },
    });
  },
};
