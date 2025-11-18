import { useState, useRef, useEffect } from 'react';
import { X, Send, StopCircle } from 'lucide-react';
import { chatApi } from '@/features/game/api/chatApi';
import { useAuth } from '@/shared/contexts/AuthContext';
import type { ChatMessage, SourceGame } from '@/features/game/types';

interface ChatbotProps {
  onClose: () => void;
}

const Chatbot = ({ onClose }: ChatbotProps) => {
  const { user } = useAuth();
  const initialAssistantMessage: ChatMessage = {
    role: 'assistant',
    content: '안녕하세요! 게임 추천 챗봇입니다. 어떤 게임을 찾고 계신가요?',
    timestamp: new Date().toISOString(),
  };
  const [messages, setMessages] = useState<ChatMessage[]>([initialAssistantMessage]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingGames, setStreamingGames] = useState<SourceGame[]>([]);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [sessionId, setSessionId] = useState<string>(() => crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingText]);

  const isReviewIntent = (text: string) => {
    const normalized = text.toLowerCase();
    const keywords = ['평가', '리뷰', '장단점', '어때', '어떤지', '분석', '후기', 'review', 'opinion', 'pros', 'cons', 'analysis'];
    return keywords.some((word) => normalized.includes(word));
  };

  const buildMessageForIntent = (text: string) => {
    if (isReviewIntent(text)) {
      return `상황: 사용자가 게임에 대한 평가/리뷰/장단점을 요청했습니다. 추천이나 구매 제안을 하지 말고, 정보 요약과 평가만 제공하세요.\n요청: ${text}`;
    }
    return text;
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || loading) return;

    const userMessage: ChatMessage = {
      role: 'user',
      content: inputMessage,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = inputMessage;
    setInputMessage('');
    setLoading(true);
    setStreamingText('');
    setStreamingGames([]);

    const controller = new AbortController();
    setAbortController(controller);

    let hasCompleted = false;

    try {
      const baseUserId = user?.user_id?.toString() || user?.steam_id?.toString() || 'guest';
      const isReview = isReviewIntent(currentInput);
      const preparedMessage = `[session:${sessionId}] ${buildMessageForIntent(currentInput)}`;
      let accumulatedText = '';
      let collectedGames: SourceGame[] = [];

      await chatApi.streamMessage(
        baseUserId,
        preparedMessage,
        (chunk) => {
          if (!isReview && chunk.type === 'games' && chunk.data.games) {
            collectedGames = chunk.data.games;
            setStreamingGames(collectedGames);
          } else if (chunk.type === 'token' && chunk.data.token) {
            accumulatedText += chunk.data.token;
            setStreamingText(accumulatedText);
          } else if (chunk.type === 'done') {
            if (hasCompleted) {
              return;
            }
            hasCompleted = true;
            const assistantMessage: ChatMessage = {
              role: 'assistant',
              content: accumulatedText || '응답을 생성하지 못했습니다.',
              timestamp: new Date().toISOString(),
              sourceGames: !isReview && collectedGames.length > 0 ? collectedGames : undefined,
            };
            setMessages((prev) => [...prev, assistantMessage]);
            setStreamingText('');
            setStreamingGames([]);
          } else if (chunk.type === 'error') {
            throw new Error(chunk.data.message || '스트리밍 중 오류 발생');
          }
        },
        (error) => {
          console.error('Streaming error:', error);
          const errorMessage: ChatMessage = {
            role: 'assistant',
            content: '죄송합니다. 메시지를 처리하는 중 오류가 발생했습니다. 다시 시도해주세요.',
            timestamp: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, errorMessage]);
          setStreamingText('');
          setStreamingGames([]);
        },
        controller.signal
      );
    } catch (error) {
      if (error instanceof Error && error.name !== 'AbortError') {
        console.error('Failed to send message:', error);
        const errorMessage: ChatMessage = {
          role: 'assistant',
          content: '죄송합니다. 메시지를 처리하는 중 오류가 발생했습니다. 다시 시도해주세요.',
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorMessage]);
        setStreamingText('');
        setStreamingGames([]);
      }
    } finally {
      setLoading(false);
      setAbortController(null);
    }
  };

  const startNewSession = () => {
    setSessionId(crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`);
    setMessages([{
      ...initialAssistantMessage,
      timestamp: new Date().toISOString(),
    }]);
    setStreamingText('');
    setStreamingGames([]);
    setInputMessage('');
  };

  const handleStopStreaming = () => {
    if (abortController) {
      abortController.abort();
      setLoading(false);
      setAbortController(null);
      
      // 부분 응답 저장
      if (streamingText) {
        const partialMessage: ChatMessage = {
          role: 'assistant',
          content: streamingText + ' (중단됨)',
          timestamp: new Date().toISOString(),
          sourceGames: streamingGames.length > 0 ? streamingGames : undefined,
        };
        setMessages((prev) => [...prev, partialMessage]);
      }
      
      setStreamingText('');
      setStreamingGames([]);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const splitIntoBlocks = (text: string) => {
    const lines = text.split('\n');
    const blocks: string[] = [];
    let current: string[] = [];

    lines.forEach((line) => {
      if (line.trim() === '') {
        if (current.length > 0) {
          blocks.push(current.join('\n').trim());
          current = [];
        }
      } else {
        current.push(line);
      }
    });

    if (current.length > 0) {
      blocks.push(current.join('\n').trim());
    }

    return blocks.filter((block) => block.length > 0);
  };

  const alignGamesWithContent = (text: string, games: SourceGame[]) => {
    const blocks = splitIntoBlocks(text);
    const usedBlockIndices = new Set<number>();

    const aligned = games.map((game) => {
      const matchIndex = blocks.findIndex(
        (block, idx) =>
          !usedBlockIndices.has(idx) &&
          block.toLowerCase().includes(game.name.toLowerCase())
      );

      if (matchIndex !== -1) {
        usedBlockIndices.add(matchIndex);
        return { game, description: blocks[matchIndex] };
      }

      return { game, description: '' };
    });

    const remaining = blocks.filter((_, idx) => !usedBlockIndices.has(idx));

    return { aligned, remaining };
  };

  const renderAssistantContent = (text: string, games: SourceGame[]) => {
    const { aligned, remaining } = alignGamesWithContent(text, games);
    return (
      <div className="space-y-3">
        {remaining.length > 0 && (
          <div className="space-y-2">
            {remaining.map((line, idx) => (
              <p
                key={`remaining-${idx}`}
                className="text-sm leading-relaxed whitespace-pre-wrap"
              >
                {line}
              </p>
            ))}
          </div>
        )}

        {aligned.map(({ game, description }, idx) => (
          <div
            key={`${game.name}-${idx}`}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 space-y-2 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-500/20 text-blue-200 text-sm font-semibold">
                {idx + 1}
              </span>
              <a
                href={game.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-base font-semibold text-blue-200 hover:text-blue-100 underline underline-offset-4"
              >
                {game.name}
              </a>
            </div>
            <p className="text-sm leading-relaxed text-white/85 whitespace-pre-wrap pl-9">
              {description && description.length > 0
                ? description
                : `${game.name} 관련 추천 내용입니다.`}
            </p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="fixed bottom-4 right-4 w-[min(960px,calc(100vw-2rem))] bg-zinc-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/10 flex flex-col h-[min(720px,calc(100vh-2rem))] z-[9999] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)]">
      {/* Header */}
      <div className="flex justify-between items-center p-6 border-b border-white/10 bg-gradient-to-r from-blue-600/20 to-purple-600/20 rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border border-white/30 bg-white/10 overflow-hidden flex items-center justify-center p-1">
            <img
              src="/chatbot.png"
              alt="게임 추천 챗봇 아이콘"
              className="w-full h-full object-contain"
              loading="lazy"
            />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">게임 추천 챗봇</h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gradient-to-b from-zinc-900/50 to-zinc-900/80 scrollbar-thin scrollbar-thumb-zinc-600 scrollbar-track-transparent hover:scrollbar-thumb-zinc-500">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`${message.role === 'user' ? 'max-w-[70%]' : 'w-full max-w-full'} rounded-2xl p-3 shadow-lg ${
                message.role === 'user'
                  ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white ml-auto'
                  : 'bg-white/10 backdrop-blur-sm text-white border border-white/20'
              }`}
            >
              {message.role === 'assistant' && message.sourceGames && message.sourceGames.length > 0 ? (
                renderAssistantContent(message.content, message.sourceGames)
              ) : (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
              )}
            </div>
          </div>
        ))}

        {/* 스트리밍 중인 메시지 표시 */}
        {loading && streamingText && (
          <div className="flex justify-start">
            <div className="w-full max-w-full rounded-2xl p-3 shadow-lg bg-white/10 backdrop-blur-sm text-white border border-white/20">
              <p className="text-sm leading-relaxed whitespace-pre-wrap">답변을 준비하고 있습니다...</p>
              
              <div className="mt-2 flex items-center gap-2">
                <div className="flex gap-1">
                  <span
                    className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                    style={{ animationDelay: '0s' }}
                  ></span>
                  <span
                    className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"
                    style={{ animationDelay: '0.15s' }}
                  ></span>
                  <span
                    className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                    style={{ animationDelay: '0.3s' }}
                  ></span>
                </div>
              </div>
            </div>
          </div>
        )}

        {loading && !streamingText && (
          <div className="flex justify-start">
            <div className="bg-white/10 backdrop-blur-sm text-white rounded-2xl p-4 border border-white/20 shadow-lg">
              <div className="flex items-center gap-3">
                <span className="text-sm text-white/80">답변을 생성하고 있습니다</span>
                <div className="flex gap-1 items-center">
                  <span
                    className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                    style={{ animationDelay: '0s' }}
                  ></span>
                  <span
                    className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"
                    style={{ animationDelay: '0.15s' }}
                  ></span>
                  <span
                    className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                    style={{ animationDelay: '0.3s' }}
                  ></span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-6 border-t border-white/10 bg-zinc-900/80 rounded-b-2xl">
        <div className="flex gap-3">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="게임 추천을 요청해보세요"
            disabled={loading}
            className="flex-1 px-4 py-3 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 transition-all"
          />
          {loading ? (
            <button
              onClick={handleStopStreaming}
              className="px-4 py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl font-semibold hover:from-red-700 hover:to-red-800 transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              <StopCircle className="w-5 h-5" />
            </button>
          ) : (
            <button
              onClick={handleSendMessage}
              disabled={!inputMessage.trim()}
              className="px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
            >
              <Send className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Chatbot;
