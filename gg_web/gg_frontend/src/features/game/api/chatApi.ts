import type { ChatRequest, StreamChunk } from '@/features/game/types';

export const chatApi = {

  streamMessage: async (
    userId: string,
    message: string,
    onChunk: (chunk: StreamChunk) => void,
    onError?: (error: Error) => void,
    signal?: AbortSignal
  ): Promise<void> => {
    const request: ChatRequest = {
      user_id: userId,
      message,
    };

    try {
      const response = await fetch('/api/v1/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify(request),
        signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('ReadableStream not supported');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            
            if (data === '[DONE]') {
              onChunk({ type: 'done', data: {} });
              return;
            }

            try {
              const chunk = JSON.parse(data);
              onChunk(chunk);
            } catch (e) {
              console.error('Failed to parse SSE data:', data, e);
            }
          }
        }
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.log('Stream aborted by user');
        return;
      }
      console.error('Streaming error:', error);
      onError?.(error as Error);
      throw error;
    }
  },
};