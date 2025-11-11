import { useState, useRef, useEffect } from 'react';
import { X, Send } from 'lucide-react';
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
    <div className="fixed bottom-4 right-4 w-96 bg-surface rounded-lg shadow-lg flex flex-col h-[600px] z-[9999]">
      {/* Header */}
      <div className="flex justify-between items-center p-4 border-b border-border">
        <h3 className="text-lg font-bold">게임 추천 챗봇</h3>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-primary transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-lg p-3 ${message.role === 'user'
                  ? 'bg-accent text-primary'
                  : 'bg-muted text-foreground'
                }`}
            >
              <p className="text-sm whitespace-pre-wrap">{message.content}</p>

              {/* Display game recommendations if available */}
              {message.sourceGames && message.sourceGames.length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs font-semibold mb-2">추천 게임 목록:</p>
                  {message.sourceGames.map((game, idx) => (
                    <a
                      key={idx}
                      href={game.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block bg-surface rounded p-2 text-xs hover:bg-muted transition-colors"
                    >
                      <p className="font-semibold text-accent hover:underline">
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
         <div className="bg-muted text-foreground rounded-lg p-3">
           <div className="flex items-center gap-2">
             <span className="text-sm">답변을 생성하고 있습니다</span>
             <div className="flex gap-1 items-center">
               <span
                 className="w-2 h-2 bg-violet-400 rounded-full animate-bounce"
                 style={{ animationDelay: '0s' }}
               ></span>
               <span
                 className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                 style={{ animationDelay: '0.15s' }}
               ></span>
               <span
                 className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"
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
      <div className="p-4 border-t border-border">
        <div className="flex gap-2">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="메시지를 입력하세요..."
            disabled={loading}
            className="flex-1 px-3 py-2 bg-muted rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
          />
          <button
            onClick={handleSendMessage}
            disabled={loading || !inputMessage.trim()}
            className="px-4 py-2 bg-accent text-primary rounded-md font-semibold hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Chatbot;
