import { useState } from 'react';
import { mockGames } from '@/shared/mocks/data';
import { Game } from '@/features/game/types';
import GameCard from '@/shared/components/GameCard';
import { Button } from '@/shared/components/ui/button';

interface Question {
  id: number;
  text: string;
  options: { label: string; filter: (game: Game) => boolean }[];
}

const isMultiplayerGame = (game: Game) =>
  Boolean(game.categories?.some((category) => /멀티|multiplayer/i.test(category)));

const questions: Question[] = [
  {
    id: 1,
    text: '어떤 장르의 게임을 선호하시나요?',
    options: [
      { label: '액션', filter: (game) => game.genres?.some((g) => g === '액션') ?? false },
      { label: 'RPG', filter: (game) => game.genres?.some((g) => g === 'RPG') ?? false },
      { label: '어드벤처', filter: (game) => game.genres?.some((g) => g === '어드벤처') ?? false },
      { label: '전략', filter: (game) => game.genres?.some((g) => g === '전략') ?? false },
      { label: '상관 없음', filter: () => true },
    ],
  },
  {
    id: 2,
    text: '싱글 플레이를 선호하시나요, 멀티 플레이를 선호하시나요?',
    options: [
      { label: '싱글 플레이', filter: (game) => !isMultiplayerGame(game) },
      { label: '멀티 플레이', filter: (game) => isMultiplayerGame(game) },
      { label: '상관 없음', filter: () => true },
    ],
  },
  {
    id: 3,
    text: '가격대에 민감하신가요?',
    options: [
      { label: '네, 저렴한 게임이 좋아요', filter: (game) => game.game_final_price < 20000 },
      { label: '아니요, 가격은 중요하지 않아요', filter: () => true },
    ],
  },
  {
    id: 4,
    text: '평점이 높은 게임을 원하시나요?',
    options: [
      { label: '네, 평점 높은 게임이 좋아요', filter: (game) => game.rating >= 4.0 },
      { label: '아니요, 평점은 중요하지 않아요', filter: () => true },
    ],
  },
];

const Akinator = () => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [filteredGames, setFilteredGames] = useState<Game[]>(mockGames);
  const [recommendation, setRecommendation] = useState<Game | null>(null);
  const [quizCompleted, setQuizCompleted] = useState(false);

  const handleAnswer = (filter: (game: Game) => boolean) => {
    const newFilteredGames = filteredGames.filter(filter);
    setFilteredGames(newFilteredGames);

    if (newFilteredGames.length === 1) {
      setRecommendation(newFilteredGames[0]);
      setQuizCompleted(true);
    } else if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prevIndex => prevIndex + 1);
    } else {
      // No unique recommendation, pick one or indicate no match
      setRecommendation(newFilteredGames.length > 0 ? newFilteredGames[0] : null);
      setQuizCompleted(true);
    }
  };

  const handleReset = () => {
    setCurrentQuestionIndex(0);
    setFilteredGames(mockGames);
    setRecommendation(null);
    setQuizCompleted(false);
  };

  const currentQuestion = questions[currentQuestionIndex];

  return (
    <div className="container mx-auto p-4 min-h-screen flex flex-col items-center justify-center">
      <h1 className="text-4xl font-bold mb-8 text-primary">게임 아키네이터</h1>

      {!quizCompleted ? (
        <div className="bg-surface p-8 rounded-xl shadow-strong w-full max-w-lg text-center">
          <h2 className="text-2xl font-semibold mb-6 text-primary">{currentQuestion.text}</h2>
          <div className="space-y-4">
            {currentQuestion.options.map((option, index) => (
              <Button
                key={index}
                onClick={() => handleAnswer(option.filter)}
                className="w-full py-3 text-lg"
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-surface p-8 rounded-xl shadow-strong w-full max-w-lg text-center">
          <h2 className="text-2xl font-semibold mb-6 text-primary">추천 결과</h2>
          {recommendation ? (
            <div>
              <p className="text-lg mb-4">당신에게 이 게임을 추천합니다!</p>
              <GameCard game={recommendation} />
            </div>
          ) : (
            <p className="text-lg mb-4">죄송합니다. 조건에 맞는 게임을 찾지 못했습니다.</p>
          )}
          <Button onClick={handleReset} className="mt-6 w-full py-3 text-lg">
            다시 시작하기
          </Button>
        </div>
      )}
    </div>
  );
};

export default Akinator;
