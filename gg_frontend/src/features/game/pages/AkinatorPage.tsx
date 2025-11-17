import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/components/ui/button';
import { useAuth } from '@/shared/contexts/AuthContext';
import { akinatorApi } from '@/features/game/api/akinatorApi';
import { formatKRW } from '@/shared/lib/utils';
import type { AkinatorQuestion, AkinatorResult, AkinatorUserAnswer } from '@/features/game/types';
import '@/style/AkinatorPage.css';

const DETECTIVE_VARIANTS = {
  idle: '/akinator/squirrel_idle.png',
  thinking: '/akinator/squirrel_search.png',
  searching: '/akinator/squirrel_think.png',
  running: '/akinator/squirrel_back.png',
} as const;

const Akinator = () => {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();

  const [questions, setQuestions] = useState<AkinatorQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quizStarted, setQuizStarted] = useState(false);
  const [isAwaitingResult, setIsAwaitingResult] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<AkinatorUserAnswer[]>([]);
  const [result, setResult] = useState<AkinatorResult | null>(null);
  const [showQuestion, setShowQuestion] = useState(false);
  const prevQuestionIndexRef = useRef(0);

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login');
    }
  }, [isLoggedIn, navigate]);

  useEffect(() => {
    if (quizStarted && questions[currentQuestionIndex]) {
      const prevIndex = prevQuestionIndexRef.current;
      prevQuestionIndexRef.current = currentQuestionIndex;

      if (currentQuestionIndex > prevIndex) {
        setShowQuestion(false);
        const timer = setTimeout(() => setShowQuestion(true), 80);
        return () => clearTimeout(timer);
      }

      setShowQuestion(true);
    }
  }, [currentQuestionIndex, quizStarted, questions]);

  const handleStart = async () => {
    setQuizStarted(true);
    setLoading(true);
    setError(null);
    setQuestions([]);
    setResult(null);
    setUserAnswers([]);
    setCurrentQuestionIndex(0);

    try {
      const data = await akinatorApi.getQuestions();
      setQuestions(data);
    } catch (err) {
      console.error('Failed to fetch questions:', err);
      setError('질문을 불러오는 중 오류가 발생했습니다. 다시 시도해주세요.');
      setQuizStarted(false);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = async (questionId: number, answerId: number) => {
    if (isAwaitingResult) return;

    const updatedAnswers = [
      ...userAnswers.filter((answer) => answer.questionId !== questionId),
      { questionId, answerId },
    ];
    setUserAnswers(updatedAnswers);

    const isLastQuestion = currentQuestionIndex >= questions.length - 1;

    if (!isLastQuestion) {
      setCurrentQuestionIndex((prev) => Math.min(prev + 1, questions.length - 1));
      return;
    }

    setIsAwaitingResult(true);
    setError(null);

    try {
      const response = await akinatorApi.submitAnswers(updatedAnswers);
      setResult(response);
      setQuizStarted(false);
    } catch (err) {
      console.error('Failed to submit answers:', err);
      setError('추천 결과를 불러오는 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setIsAwaitingResult(false);
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex === 0 || isAwaitingResult) return;
    setError(null);
    setCurrentQuestionIndex((prev) => Math.max(prev - 1, 0));
  };

  const handleReset = () => {
    setQuestions([]);
    setQuizStarted(false);
    setError(null);
    setIsAwaitingResult(false);
    setCurrentQuestionIndex(0);
    setUserAnswers([]);
    setResult(null);
    setShowQuestion(false);
  };

  const handleViewGameDetail = () => {
    const gameId = result?.gameId;
    if (gameId) {
      navigate(`/game/${gameId}`);
    }
  };

  if (!isLoggedIn) {
    return null;
  }

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentQuestionIndex];
  const hasCurrentAnswer = currentQuestion
    ? userAnswers.some((answer) => answer.questionId === currentQuestion.id)
    : false;
  const hasResult = Boolean(result);
  const canGoPrevious = quizStarted && currentQuestionIndex > 0;

  const activeDetectiveImage = hasResult
    ? DETECTIVE_VARIANTS.searching
    : isAwaitingResult
      ? DETECTIVE_VARIANTS.running
      : quizStarted && currentQuestion
        ? DETECTIVE_VARIANTS.thinking
        : DETECTIVE_VARIANTS.idle;

  const progressPercent = hasResult
    ? 100
    : totalQuestions > 0
      ? Math.min(
          ((currentQuestionIndex + (hasCurrentAnswer ? 1 : 0)) / totalQuestions) * 100,
          quizStarted ? 99 : 0,
        )
      : 0;

  const renderProgressBar = (wrapperClass: string) => (
    <div className={wrapperClass}>
      <div className="w-full rounded-2xl border border-white/10 bg-slate-900/50 p-4 backdrop-blur-xl">
        <div className="flex items-center justify-between text-sm font-medium text-white/70 mb-2">
          <span>🎯 취향 분석 진행도</span>
          <span className="font-mono">{Math.round(progressPercent)}%</span>
        </div>
        <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
    </div>
  );

  const renderAnimatedContent = () => {
    if (result) {
      return (
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center items-center justify-center lg:gap-5 py-1 w-full">
        {/* 결과 말풍선 - 좌측 */}
        <div className="relative w-full max-w-2xl animate-[fadeInUp_0.6s_ease-out]">
          <div className="rounded-3xl border border-emerald-400/30 bg-gradient-to-br from-slate-900/95 to-slate-800/95 p-4 shadow-xl backdrop-blur-xl">
            <div className="absolute top-1/2 -right-4 h-8 w-8 -translate-y-1/2 rotate-45 border-r border-t border-emerald-400/30 bg-gradient-to-br from-slate-900/95 to-slate-800/95" />
              
              <div className="flex items-center gap-3 mb-6">
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/20 px-4 py-2 text-sm font-semibold text-emerald-300">
                  🎉 사건 해결 완료!
                </span>
              </div>

              <h2 className="text-3xl font-bold text-white mb-4">
                꼬마 탐정이 찾아낸 게임!
              </h2>

          {result.gameName ? (
            <div className="space-y-6">
              {result.headerImage && (
                <div className="overflow-hidden rounded-2xl border border-white/20 shadow-lg">
                  <img
                    src={result.headerImage}
                    alt={result.gameName}
                    className="h-36 lg:h-28 w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </div>
              )}
              <div className="space-y-3">
                <h3 className="text-3xl font-bold text-emerald-400">
                  {result.gameName}
                </h3>
                {typeof result.gamePrice === 'number' && (
                  <div className="flex items-center gap-3">
                    <span className="text-white/60">예상 정가:</span>
                    <span className="text-3xl font-bold text-emerald-400">
                      {formatKRW(result.gamePrice)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
                <div className="rounded-2xl bg-slate-950/50 p-6 text-center">
                  <p className="text-lg text-white/70">
                    조건에 맞는 게임을 찾지 못했어요 😢<br/>
                    다시 한번 시도해볼까요?
                  </p>
                </div>
              )}

              <div className="mt-4 flex gap-4">
                <Button 
                  onClick={handleReset}
                  className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 text-base sm:text-lg font-semibold rounded-2xl transition-all duration-300 hover:scale-105"
                >
                  🔄 다시 추천받기
                </Button>
                <Button
                  onClick={handleViewGameDetail}
                  disabled={!result.gameId}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-3 text-base sm:text-lg font-semibold rounded-2xl transition-all duration-300 hover:scale-105 disabled:opacity-50"
                >
                  🎮 게임 상세 보기
                </Button>
              </div>
            </div>
          </div>

          {/* 캐릭터 - 우측 */}
          <div className="relative animate-[bounce_2s_ease-in-out_infinite] flex-shrink-0 w-full lg:w-auto flex justify-center lg:justify-center">
            <img
              src={activeDetectiveImage}
              alt="꼬마 탐정"
              className="relative z-10 w-44 sm:w-52 lg:w-60 max-w-full"
            />
          </div>
        </div>
      );
    }

    if (isAwaitingResult) {
      return (
        <div className="flex flex-col items-center gap-5 py-6">
          <div className="relative">
            <video
              autoPlay
              loop
              muted
              className="relative z-10 w-60 h-60 rounded-3xl object-cover shadow-2xl"
            >
              <source src="/cat_move.mp4" type="video/mp4" />
            </video>
          </div>
          <div className="text-center space-y-2 animate-pulse">
            <p className="text-xl font-bold text-white">🔍 탐정이 열심히 찾는 중...</p>
            <p className="text-base text-white/70">잠시만 기다려주세요!</p>
          </div>
        </div>
      );
    }

    if (quizStarted && currentQuestion) {
      return (
        <div className="flex flex-col-reverse gap-2.5 lg:flex-row lg:items-center items-center justify-center lg:gap-4 py-1 w-full">
          {/* 질문 말풍선 - 좌측 */}
          <div className={`relative w-full max-w-2xl transition-all duration-500 ${showQuestion ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4'}`}>
            <div className="rounded-3xl border border-primary/30 bg-gradient-to-br from-slate-900/95 to-slate-800/95 p-3 shadow-xl backdrop-blur-xl">
              {/* 말풍선 꼬리 - 우측으로 */}
              <div className="absolute top-1/2 -right-4 h-8 w-8 -translate-y-1/2 rotate-45 border-r border-t border-primary/30 bg-gradient-to-br from-slate-900/95 to-slate-800/95" />
              
              {/* 진행도 */}
              <div className="flex items-center justify-between mb-3 text-xs sm:text-sm">
                <span className="text-primary font-semibold">
                  💡 단서 수집 중...
                </span>
                <span className="text-white/70 font-mono">
                  {currentQuestionIndex + 1} / {totalQuestions}
                </span>
              </div>

              {/* 질문 */}
              <h2 className="text-base sm:text-xl font-bold text-white mb-2.5 leading-tight">
                {currentQuestion.content}
              </h2>

              {error && (
                <div className="mb-3.5 rounded-2xl border border-red-500/50 bg-red-500/10 px-3 py-2.5 text-red-200 animate-[shake_0.5s_ease-in-out]">
                  ⚠️ {error}
                </div>
              )}

              {/* 답변 옵션 */}
              <div className="space-y-1">
                {currentQuestion.answers.map((option, index) => (
                  <button
                    key={option.id}
                    onClick={() => handleAnswer(currentQuestion.id, option.id)}
                    disabled={loading || isAwaitingResult}
                    className="group relative w-full overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-2 text-left transition-all duration-300 hover:border-primary/60 hover:bg-primary/10 hover:scale-[1.02] disabled:opacity-50"
                    style={{
                      animation: `fadeInUp 0.4s ease-out ${index * 0.1}s both`
                    }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/0 via-primary/5 to-primary/0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <span className="relative flex items-center gap-1.5 text-sm sm:text-base font-medium text-white">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary group-hover:bg-primary group-hover:text-white transition-all duration-300">
                        {String.fromCharCode(65 + index)}
                      </span>
                      {option.content}
                    </span>
                  </button>
                ))}
              </div>

              {/* 하단 버튼 */}
              <div className="mt-2.5 flex gap-3">
                {canGoPrevious && (
                  <button
                    onClick={handlePreviousQuestion}
                    disabled={loading}
                    className="w-full rounded-2xl bg-white/5 px-3 py-1.5 text-xs sm:text-sm text-white/70 transition-all duration-300 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ⬅️ 이전 질문으로
                  </button>
                )}
                <button
                  onClick={handleReset}
                  className={`w-full rounded-2xl bg-white/5 px-3 py-1.5 text-xs sm:text-sm text-white/60 transition-all duration-300 hover:bg-white/10 hover:text-white ${canGoPrevious ? '' : 'flex-1'}`}
                >
                  🔙 처음으로 돌아가기
                </button>
              </div>
            </div>
          </div>

          {/* 캐릭터 - 우측 */}
          <div className="relative animate-[bounce_1s_ease-in-out_infinite] flex-shrink-0 w-full lg:w-auto flex justify-center lg:justify-center">
            <img
              src={activeDetectiveImage}
              alt="꼬마 탐정"
              className="relative z-10 w-44 sm:w-52 lg:w-60 max-w-full"
            />
          </div>
        </div>
      );
    }

    if (loading) {
      return (
        <div className="flex flex-col items-center gap-4 py-6">
          <div className="relative animate-spin-slow">
            <img
              src={DETECTIVE_VARIANTS.thinking}
              alt="로딩 중"
              className="w-48 sm:w-56"
            />
          </div>
          <p className="text-base sm:text-lg text-white/70 animate-pulse">
            질문을 준비하고 있어요...
          </p>
        </div>
      );
    }

    // 시작 화면
    return (
      <div className="flex flex-col-reverse gap-3.5 lg:flex-row lg:items-center items-center justify-center lg:gap-5 w-full lg:py-1">
        {/* 인사 말풍선 - 좌측 */}
        <div className="relative w-full max-w-2xl">
          <div className="rounded-3xl border border-primary/30 bg-gradient-to-br from-slate-900/95 to-slate-800/95 p-3.5 shadow-xl backdrop-blur-xl">
            <div className="absolute top-1/2 -right-4 h-8 w-8 -translate-y-1/2 rotate-45 border-r border-t border-primary/30 bg-gradient-to-br from-slate-900/95 to-slate-800/95" />
            
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/20 px-4 py-2 text-sm font-semibold text-primary mb-4">
              <span className="text-white">꼬마 탐정국</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2.5 leading-tight">
              안녕! 난 게임 취향을 찾아주는<br/>
              꼬마 탐정이야! 
            </h2>

            <p className="text-base sm:text-lg text-white/70 mb-4 leading-relaxed">
              간단한 질문 몇 개만 답해주면, 너의 취향에 딱 맞는 게임을 찾아줄게!
              답변이 많을수록 더 정확한 추천을 할 수 있어.
            </p>

            <div className="space-y-1.5 mb-4">
              {[
                '맞춤 질문으로 취향을 정밀 분석해요 ',
                '모든 답변은 세션 종료 시 초기화돼요 ',
                '스팀 스토어 데이터 기반 추천이에요 '
              ].map((text, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-3"
                  style={{
                    animation: `fadeInLeft 0.5s ease-out ${index * 0.15}s both`
                  }}
                >
                  <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                  <span className="text-white/80">{text}</span>
                </div>
              ))}
            </div>

            <button
              onClick={handleStart}
              disabled={loading}
              className="group relative w-full overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 px-8 py-3 text-base sm:text-lg font-bold text-white transition-all duration-300 hover:scale-[1.02] disabled:opacity-50"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-blue-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <span className="relative flex items-center justify-center gap-3">
                탐정 호출하기!
              </span>
            </button>
          </div>
        </div>

        {/* 캐릭터 - 우측 */}
        <div className="relative animate-[float_3s_ease-in-out_infinite] flex-shrink-0 w-full lg:w-auto flex justify-center lg:justify-center">
              <img
                src={activeDetectiveImage}
                alt="꼬마 탐정"
                className="relative z-10 w-44 sm:w-52 lg:w-60 max-w-full"
            />
        </div>
      </div>
    );
  };

  return (
    <div 
      className="relative w-full overflow-hidden min-h-[calc(100vh-64px)] max-h-[calc(100vh-64px)]"
      style={{
        backgroundImage: 'url(/akinator/aki-bg.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      {/* 배경 오버레이 */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 h-[150%] w-[150%] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(circle,rgba(36,74,155,0.35),transparent_65%)] opacity-35" />
        <div className="absolute left-0 top-0 h-[120%] w-[120%] -translate-x-[15%] -translate-y-[20%] bg-[radial-gradient(circle,rgba(255,255,255,0.08),transparent_60%)] opacity-40" />
        <div className="absolute right-0 bottom-0 h-[130%] w-[130%] translate-x-[18%] translate-y-[15%] bg-[radial-gradient(circle,rgba(12,124,255,0.18),transparent_70%)] opacity-45" />
      </div>

      {/* 메인 컨텐츠 */}
      <div className="relative z-10 w-full px-0">
        <div className="flex flex-col h-full gap-2 lg:gap-1.5">
          {/* 헤더 */}
          <div className="text-center text-white pt-2 pb-2 lg:pt-2 lg:pb-1 lg:flex-none">
            <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.4em] text-primary animate-[fadeIn_0.8s_ease-out]">
              Akinator
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold leading-tight text-white md:text-4xl animate-[fadeInUp_0.8s_ease-out_0.2s_both]">
              꼬마 탐정과 함께 하는 취향 맞춤 게임 추천
            </h1>
            <p className="mt-2 text-sm sm:text-base text-white/70 animate-[fadeInUp_0.8s_ease-out_0.4s_both]">
              간단한 질문에 답할수록 사건 카드가 채워지고, 더 정확한 추천이 도착합니다.
            </p>
          </div>

          {/* 메인 컨텐츠 영역 */}
          <div className="flex-1 flex flex-col justify-center items-center gap-3 lg:min-h-0">
            {renderAnimatedContent()}

            {/* 프로그레스 바 */}
            {quizStarted && !hasResult && (
              <>
                {/* 모바일/태블릿: 흐름 내부 */}
                <div className="mt-1 mb-2 mx-auto max-w-3xl animate-[fadeIn_0.6s_ease-out] w-full px-2 lg:hidden">
                  {renderProgressBar('w-full')}
                </div>
                {/* 데스크톱: 화면 하단 고정 */}
                <div className="hidden lg:block fixed bottom-2 left-0 right-0 z-20 px-4 pointer-events-none">
                  <div className="mx-auto max-w-3xl pointer-events-none">
                    {renderProgressBar('w-full')}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Akinator;
