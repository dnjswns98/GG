import { useState } from 'react';
import { Game } from '@/features/game/types';
import { getUserWishlist } from '@/shared/mocks/api';
import GameCard from '@/shared/components/GameCard';
import { X } from 'lucide-react';

interface ChatbotProps {
  onClose: () => void;
}

const Chatbot = ({ onClose }: ChatbotProps) => {
  const [recommendations, setRecommendations] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);

  const handleGetRecommendations = async () => {
    setLoading(true);
    const recs = await getUserWishlist('mockUser', { limit: 5 });
    setRecommendations(recs);
    setLoading(false);
  };

  return (
    <div className="fixed bottom-4 right-4 w-96 bg-surface rounded-lg shadow-lg p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold">게임 추천 챗봇</h3>
        <button onClick={onClose} className="text-muted-foreground hover:text-primary">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="h-64 overflow-y-auto">
        <div className="mb-4">
          <p className="text-sm">안녕하세요! 어떤 게임을 추천해드릴까요?</p>
        </div>
        {loading && <p>추천 게임을 찾고 있습니다...</p>}
        {recommendations.length > 0 && (
          <div>
            <h4 className="font-bold mb-2">추천 게임:</h4>
            <div className="space-y-2">
              {recommendations.map(game => (
                <GameCard key={game.game_id} game={game} />
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="mt-4">
        <button 
          onClick={handleGetRecommendations}
          className="w-full px-4 py-2 bg-accent text-primary rounded-md font-semibold hover:bg-accent-hover transition-colors"
        >
          추천 받기
        </button>
      </div>
    </div>
  );
};

export default Chatbot;
