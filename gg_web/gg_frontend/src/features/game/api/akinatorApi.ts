import { api } from '@/shared/api/client';
import type { AkinatorQuestion, AkinatorResult, AkinatorUserAnswer } from '@/features/game/types';

export const akinatorApi = {
  getQuestions: async (): Promise<AkinatorQuestion[]> => {
    const response = await api.post<AkinatorQuestion[]>('/api/akinator/question', {}, {
      timeout: 30000,
    });
    return response.data;
  },

  submitAnswers: async (answers: AkinatorUserAnswer[]): Promise<AkinatorResult> => {
    const response = await api.post<AkinatorResult>('/api/akinator/answers', answers, {
      timeout: 30000,
    });
    return response.data;
  },
};
