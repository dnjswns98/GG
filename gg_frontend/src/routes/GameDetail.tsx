import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Game } from '@/types';
import { getGameById, getGames } from '@/mocks/api';
import Section from '@/components/Section';
import GameCard from '@/components/GameCard';
import SkeletonCard from '@/components/SkeletonCard';
import ImageWithFallback from '@/components/ImageWithFallback';
import { Star, Tag, Calendar, Gamepad, ThumbsUp, ThumbsDown, Clock, Users, Heart } from 'lucide-react';
import EmptyState from '@/components/EmptyState';
import { FaWindows, FaApple, FaLinux } from 'react-icons/fa';

/**
 * 게임 상세 정보 페이지 컴포넌트입니다.
 * 선택된 게임의 상세 정보와 유사한 게임 목록을 표시합니다.
 */
const GameDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [game, setGame] = useState<Game | null>(null);
  const [similarGames, setSimilarGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    /**
     * 컴포넌트가 마운트되거나 게임 ID가 변경될 때 게임 데이터를 가져옵니다.
     */
    const fetchGameData = async () => {
      if (!id) return;
      setLoading(true);
      const numericId = parseInt(id, 10);
      const [gameData, similarData] = await Promise.all([
        getGameById(numericId),
        getGames({ limit: 4 }) // 유사한 게임을 모의로 가져옵니다.
      ]);
      setGame(gameData || null);
      setSimilarGames(similarData);
      setLoading(false);
    };
    fetchGameData();
  }, [id]);

  if (loading) {
    return <div className="text-center py-20">게임 정보를 불러오는 중...</div>;
  }

  if (!game) {
    return <EmptyState message="게임을 찾을 수 없습니다." />;
  }

  const formatPlaytime = (minutes: number) => {
    if (minutes < 60) return `${minutes}분`;
    return `${(minutes / 60).toFixed(1)}시간`;
  }

  return (
    <div>
      {/* 게임 커버 이미지 및 제목 */}
      <div className="relative h-64 md:h-96 rounded-xl overflow-hidden mb-8">
        <ImageWithFallback src={game.header_image} alt={`${game.game_name} 커버`} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        <div className="absolute bottom-0 left-0 p-8">
           <h1 className="text-4xl md:text-5xl font-bold text-primary">{game.game_name}</h1>
        </div>
        <button 
          onClick={(e) => {
            e.preventDefault();
            console.log(`Added ${game.game_name} to wishlist`);
          }}
          className="absolute top-4 right-4 p-2 bg-background/60 text-foreground rounded-full hover:bg-accent hover:text-accent-foreground transition-colors"
          aria-label="위시리스트에 추가"
        >
          <Heart className="w-6 h-6" />
        </button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {/* 게임 개요 */}
          <Section title="게임 설명">
            <p className="text-muted leading-relaxed">{game.game_description}</p>
          </Section>
          {/* 스크린샷 */}
           <Section title="스크린샷">
            <div className="grid grid-cols-2 gap-4">
              {(game.screenshots || []).map((ss, i) => (
                <ImageWithFallback key={i} src={ss} alt={`스크린샷 ${i+1}`} className="rounded-lg shadow-soft aspect-video object-cover" />
              ))}
            </div>
          </Section>
        </div>
        <div className="lg:col-span-1">
          {/* 게임 정보 및 '위시리스트' 버튼 */}
          <div className="bg-surface p-6 rounded-lg shadow-soft sticky top-24">

            <div className="space-y-4 text-sm text-muted-foreground">
               <div className="flex items-center gap-2"><Star className="w-5 h-5 text-yellow-400"/> <span><strong>평점:</strong> {game.rating.toFixed(1)} / 10.0</span></div>
               <div className="flex items-center gap-2"><ThumbsUp className="w-5 h-5 text-green-500"/> <span><strong>긍정적:</strong> {game.positive}</span></div>
               <div className="flex items-center gap-2"><ThumbsDown className="w-5 h-5 text-red-500"/> <span><strong>부정적:</strong> {game.negative}</span></div>
               <div className="flex items-center gap-2"><Tag className="w-5 h-5 text-accent"/> 
                <span>
                  <strong className="text-foreground">가격:</strong>
                  {game.game_discount > 0 && <span className="line-through ml-2">${(game.game_initial_price / 100).toFixed(2)}</span>}
                  <span className="ml-2 font-bold text-foreground">${(game.gmae_final_price / 100).toFixed(2)}</span>
                  {game.game_discount > 0 && <span className="ml-2 text-green-500">({game.game_discount}% off)</span>}
                </span>
               </div>
               <div className="flex items-center gap-2"><Calendar className="w-5 h-5 text-accent"/> <span><strong className="text-foreground">출시일:</strong> {new Date(game.release_date).toLocaleDateString()}</span></div>
               <div className="flex items-center gap-2"><Clock className="w-5 h-5 text-accent"/> <span><strong className="text-foreground">평균 플레이 시간:</strong> {formatPlaytime(game.average_playtime_forever)}</span></div>
               <div className="flex items-center gap-2"><Users className="w-5 h-5 text-accent"/> <span><strong className="text-foreground">최고 동시 접속자:</strong> {game.peak_ccu}</span></div>
               <div className="flex items-center gap-2"><Gamepad className="w-5 h-5 text-accent"/> 
                <span className="flex items-center gap-2"><strong className="text-foreground">플랫폼:</strong> 
                  {game.is_window && <FaWindows title="Windows"/>}
                  {game.is_mac && <FaApple title="macOS"/>}
                  {game.is_linux && <FaLinux title="Linux"/>}
                </span>
               </div>
            </div>
          </div>
        </div>
      </div>

      {/* 유사한 게임 */}
      <Section title="유사한 게임">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {loading 
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : similarGames.map(g => <GameCard key={g.game_id} game={g} />)
          }
        </div>
      </Section>
    </div>
  );
};

export default GameDetail;