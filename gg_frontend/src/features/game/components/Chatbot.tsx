import { useState, useRef, useEffect } from 'react';
import { X, Send, MessageSquare } from 'lucide-react';
import { chatApi } from '@/features/game/api/chatApi';
import { useAuth } from '@/shared/contexts/AuthContext';
import type { ChatMessage } from '@/features/game/types';

interface ChatbotProps {
  onClose: () => void;
}

const Chatbot = ({ onClose }: ChatbotProps) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: '안녕하세요! 게임 추천 챗봇입니다. 어떤 게임을 찾고 계신가요?',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || loading) return;

    const userMessage: ChatMessage = {
      role: 'user',
      content: inputMessage,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputMessage('');
    setLoading(true);

    try {
      // Get user ID (use steam_id if available, otherwise user_id, or 'guest')
      const userId = user?.user_id?.toString() || user?.steam_id?.toString() || 'guest';

      const response = await chatApi.sendMessage(userId, inputMessage);

      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response.answer,
        timestamp: new Date().toISOString(),
        sourceGames: response.source_games,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Failed to send message:', error);

      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: '죄송합니다. 메시지를 처리하는 중 오류가 발생했습니다. 다시 시도해주세요.',
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="fixed bottom-4 right-4 w-[min(420px,calc(100vw-2rem))] bg-zinc-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/10 flex flex-col h-[min(650px,calc(100vh-2rem))] z-[9999] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)]">
      {/* Header */}
      <div className="flex justify-between items-center p-6 border-b border-white/10 bg-gradient-to-r from-blue-600/20 to-purple-600/20 rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
            <MessageSquare className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">게임 추천 챗봇</h3>

          </div>
        </div>
        <button
          onClick={onClose}
          className="text-white/70 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gradient-to-b from-zinc-900/50 to-zinc-900/80 scrollbar-thin scrollbar-thumb-zinc-600 scrollbar-track-transparent hover:scrollbar-thumb-zinc-500">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl p-3 shadow-lg ${message.role === 'user'
                  ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white ml-auto'
                  : 'bg-white/10 backdrop-blur-sm text-white border border-white/20'
                }`}
            >
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>

              {/* Display game recommendations if available */}
              {message.sourceGames && message.sourceGames.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold mb-3 text-blue-300">🎮 추천 게임 목록:</p>
                  {message.sourceGames.map((game, idx) => (
                    <a
                      key={idx}
                      href={game.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block bg-white/5 hover:bg-white/10 rounded-xl p-3 text-xs transition-all duration-200 border border-white/10 hover:border-blue-400/50 group"
                    >
                      <p className="font-semibold text-white group-hover:text-blue-300 transition-colors">
                        {game.name}
                      </p>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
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
            placeholder="게임 추천을 요청해보세요..."
            disabled={loading}
            className="flex-1 px-4 py-3 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 transition-all"
          />
          <button
            onClick={handleSendMessage}
            disabled={loading || !inputMessage.trim()}
            className="px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Chatbot;
