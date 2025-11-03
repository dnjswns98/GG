import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/components/ui/button';
import { useAuth } from '@/shared/contexts/AuthContext';
import { akinatorApi } from '@/features/game/api/akinatorApi';
import type { AkinatorQuestionResponse } from '@/features/game/types';

const Akinator = () => {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();

  const [questionData, setQuestionData] = useState<AkinatorQuestionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quizStarted, setQuizStarted] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login');
    }
  }, [isLoggedIn, navigate]);

  const fetchQuestion = async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await akinatorApi.getQuestion();
      setQuestionData(data);

      if (data.isLastStep) {
        // 최종 단계 - 추천 결과
        setQuizStarted(false);
      }
    } catch (err) {
      console.error('Failed to fetch question:', err);
      setError('질문을 불러오는 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleStart = () => {
    setQuizStarted(true);
    fetchQuestion();
  };

  const handleAnswer = async (answerId: number) => {
    setLoading(true);
    setError(null);

    try {
      // 답변 제출
      await akinatorApi.submitAnswer(answerId);

      // 다음 질문 또는 결과 조회
      await fetchQuestion();
    } catch (err) {
      console.error('Failed to submit answer:', err);
      setError('답변을 전송하는 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setQuestionData(null);
    setQuizStarted(false);
    setError(null);
  };

  if (!isLoggedIn) {
    return null;
  }

  return (
    <div className="container mx-auto p-4 min-h-screen flex flex-col items-center justify-center">
      <h1 className="text-4xl font-bold mb-8 text-primary">게임 아키네이터</h1>

      {!quizStarted && !questionData?.isLastStep ? (
        <div className="bg-surface p-8 rounded-xl shadow-strong w-full max-w-lg text-center">
          <h2 className="text-2xl font-semibold mb-6 text-primary">
            게임 추천을 시작해볼까요?
          </h2>
          <p className="text-muted-foreground mb-6">
            10개의 질문에 답하면 당신에게 맞는 게임을 추천해드립니다!
          </p>
          <Button onClick={handleStart} className="w-full py-3 text-lg" disabled={loading}>
            시작하기
          </Button>
        </div>
      ) : questionData?.isLastStep ? (
        <div className="bg-surface p-8 rounded-xl shadow-strong w-full max-w-2xl text-center">
          <h2 className="text-2xl font-semibold mb-6 text-primary">추천 결과</h2>

          {questionData.results && questionData.results.length > 0 ? (
            <div>
              <p className="text-lg mb-6">당신에게 이 게임들을 추천합니다!</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {questionData.results.map((result, index) => (
                  <div
                    key={index}
                    className="bg-muted p-4 rounded-lg hover:bg-accent transition-colors"
                  >
                    {result.headerImage && (
                      <img
                        src={result.headerImage}
                        alt={result.gameName}
                        className="w-full h-40 object-cover rounded mb-3"
                      />
                    )}
                    <h3 className="font-semibold text-lg text-primary">
                      {result.gameName}
                    </h3>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-lg mb-6">
              죄송합니다. 조건에 맞는 게임을 찾지 못했습니다.
            </p>
          )}

          <Button onClick={handleReset} className="w-full py-3 text-lg">
            다시 시작하기
          </Button>
        </div>
      ) : questionData?.questions ? (
        <div className="bg-surface p-8 rounded-xl shadow-strong w-full max-w-lg text-center">
          {error && (
            <div className="mb-4 p-3 bg-red-500/20 text-red-500 rounded">
              {error}
            </div>
          )}

          <h2 className="text-2xl font-semibold mb-6 text-primary">
            {questionData.questions.content}
          </h2>

          <div className="space-y-4">
            {questionData.answer?.map((option) => (
              <Button
                key={option.id}
                onClick={() => handleAnswer(option.id)}
                disabled={loading}
                className="w-full py-3 text-lg"
              >
                {option.content}
              </Button>
            ))}
          </div>
        </div>
      ) : loading ? (
        <div className="bg-surface p-8 rounded-xl shadow-strong w-full max-w-lg text-center">
          <p className="text-lg text-muted-foreground">로딩 중...</p>
        </div>
      ) : null}
    </div>
  );
};

export default Akinator;
