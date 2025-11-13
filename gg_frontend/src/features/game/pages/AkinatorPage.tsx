import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/components/ui/button';
import { useAuth } from '@/shared/contexts/AuthContext';
import { akinatorApi } from '@/features/game/api/akinatorApi';
import { formatKRW } from '@/shared/lib/utils';
// import AdBanner from '@/features/game/components/AdBanner';
import type { AkinatorQuestionResponse } from '@/features/game/types';

const DETECTIVE_VARIANTS = {
  idle: '/akinator/Conan_default.png',
  thinking: '/akinator/Conan_hmm.png',
  searching: '/akinator/Conan_finding.png',
  running: '/akinator/Conan_run.png',
} as const;

const DECORATIVE_DETECTIVES = [
  DETECTIVE_VARIANTS.thinking,
  DETECTIVE_VARIANTS.searching,
  DETECTIVE_VARIANTS.running,
];
const MAX_STEPS = 7;

const Akinator = () => {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();

  const [questionData, setQuestionData] = useState<AkinatorQuestionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quizStarted, setQuizStarted] = useState(false);
  const [isAwaitingResult, setIsAwaitingResult] = useState(false);
  const [stepCount, setStepCount] = useState(0);

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login');
    }
  }, [isLoggedIn, navigate]);

  const fetchQuestion = async ({
    awaitingResult = false,
  }: {
    awaitingResult?: boolean;
  } = {}): Promise<AkinatorQuestionResponse | null> => {
    setLoading(true);
    setError(null);
    setIsAwaitingResult(awaitingResult);

    try {
      const data = await akinatorApi.getQuestion();
      setQuestionData(data);

      if (data.isLastStep) {
        setQuizStarted(false);
      }
      setIsAwaitingResult(false);
      return data;
    } catch (err) {
      console.error('Failed to fetch question:', err);
      setError('질문을 불러오는 중 오류가 발생했습니다. 다시 시도해주세요.');
      setIsAwaitingResult(false);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleStart = async () => {
    setQuizStarted(true);
    setStepCount(1);
    const data = await fetchQuestion();
    if (!data) {
      setQuizStarted(false);
      setStepCount(0);
      return;
    }
    if (data.isLastStep) {
      setStepCount(MAX_STEPS);
    }
  };

  const handleAnswer = async (answerId: number) => {
    setLoading(true);
    setError(null);

    try {
      await akinatorApi.submitAnswer(answerId);
      const data = await fetchQuestion({ awaitingResult: true });
      if (data?.isLastStep) {
        setStepCount(MAX_STEPS);
      } else {
        setStepCount((prev) => Math.min(Math.max(prev, 1) + 1, MAX_STEPS - 1));
      }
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
    setIsAwaitingResult(false);
    setStepCount(0);
  };

  const handleViewGameDetail = () => {
    const gameId = questionData?.result?.gameId;
    if (gameId) {
      navigate(`/game/${gameId}`);
    }
  };

  if (!isLoggedIn) {
    return null;
  }

  const activeDetectiveImage = questionData?.isLastStep
    ? DETECTIVE_VARIANTS.searching
    : isAwaitingResult
      ? DETECTIVE_VARIANTS.running
      : quizStarted && questionData
        ? DETECTIVE_VARIANTS.thinking
        : DETECTIVE_VARIANTS.idle;

  const progressPercent =
    stepCount > 0 ? Math.min((stepCount / MAX_STEPS) * 100, questionData?.isLastStep ? 100 : 99) : 0;
  const detectiveCardClass =
    'h-full rounded-3xl border border-white/10 bg-slate-950/70 p-8 text-white shadow-2xl shadow-black/40 backdrop-blur';

  const renderMainCard = () => {
    if (!quizStarted && !questionData?.isLastStep) {
      return (
        <div className={detectiveCardClass}>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/20 px-3 py-1 text-xs font-semibold text-primary">
            NEW
            <span className="text-white">꼬마 탐정국</span>
          </div>
          <h2 className="mt-6 text-3xl font-semibold leading-tight text-white">
            내 취향을 딱 맞춰줄
            <br />
            감정형 게임 추천
          </h2>
          <p className="mt-4 text-base text-white/70">
            꼬마 탐정이 취향을 파악할 수 있도록 간단한 질문에 답해주세요. 답변이 모일수록 사건
            기록이 풍부해지고 추천 정확도가 올라갑니다.
          </p>

          <div className="mt-8 grid gap-4 text-sm text-white/70">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 px-4 py-3">
              <span className="h-2 w-2 rounded-full bg-primary" />
              맞춤 질문으로 취향의 방향을 정밀 추적해요.
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 px-4 py-3">
              <span className="h-2 w-2 rounded-full bg-primary" />
              답변 기록은 세션 종료 시 함께 초기화됩니다.
            </div>
          </div>

          <Button
            onClick={handleStart}
            className="mt-8 w-full py-6 text-lg font-semibold"
            disabled={loading}
          >
            탐정 호출하기
          </Button>
        </div>
      );
    }

    if (questionData?.isLastStep) {
      return (
        <div className={detectiveCardClass}>
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-300">
            추천 완료
          </div>
          <h2 className="mt-6 text-3xl font-semibold text-white">꼬마 탐정이 찾아낸 게임</h2>
          <p className="mt-2 text-white/70">방금 전의 답변을 기반으로 사건 보고서를 정리했어요.</p>

          {questionData.result && questionData.result.gameName ? (
            <div className="mt-8 rounded-2xl border border-[#f5d7a1]/10 bg-black/30 p-6">
              {questionData.result.headerImage && (
                <div className="overflow-hidden rounded-xl border border-white/10">
                  <img
                    src={questionData.result.headerImage}
                    alt={questionData.result.gameName}
                    className="h-56 w-full object-cover"
                  />
                </div>
              )}
              <h3 className="mt-6 text-2xl font-semibold text-primary">
                {questionData.result.gameName}
              </h3>
              <p className="mt-2 text-sm text-white/70">스팀 스토어에서 자세한 정보를 확인해보세요.</p>
              {typeof questionData.result.gamePrice === 'number' && (
                <div className="mt-4 flex items-center justify-between rounded-xl bg-black/20 px-4 py-3">
                  <span className="text-sm text-white/70">예상 정가</span>
                  <span className="text-2xl font-semibold text-primary">
                    {formatKRW(questionData.result.gamePrice)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-8 rounded-2xl border border-[#f5d7a1]/10 bg-black/30 p-6 text-center text-white/80">
              <p>조건에 딱 맞는 게임을 찾지 못했어요. 답변 범위를 조금 더 넓게 시도해볼까요?</p>
            </div>
          )}

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <Button onClick={handleReset} className="w-full py-6 text-lg font-semibold">
              다시 추천받기
            </Button>
            <Button
              variant="outline"
              onClick={handleViewGameDetail}
              disabled={!questionData.result?.gameId}
              className="w-full border-primary/50 text-primary hover:bg-primary/10 disabled:border-white/20 disabled:text-white/40"
            >
              게임 상세 보기
            </Button>
          </div>
        </div>
      );
    }

    if (questionData?.questions) {
      return (
        <div className={detectiveCardClass}>
          <div className="flex items-center justify-between text-sm text-white/60">
            <span>단서를 모으는 중이에요</span>
            <span>꼬마 탐정이 취향을 분석 중이에요</span>
          </div>

          <h2 className="mt-6 text-3xl font-semibold text-white">
            {questionData.questions.content}
          </h2>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          <div className="mt-8 grid gap-4">
            {questionData.answer?.map((option) => (
              <Button
                key={option.id}
                onClick={() => handleAnswer(option.id)}
                disabled={loading}
                className="w-full justify-start rounded-2xl border border-white/10 bg-white/5 px-5 py-5 text-left text-base font-medium text-white transition hover:border-primary/60 hover:bg-primary/10"
              >
                {option.content}
              </Button>
            ))}
          </div>

          <Button variant="ghost" onClick={handleReset} className="mt-6 w-full text-white/70">
            처음으로 돌아가기
          </Button>
        </div>
      );
    }

    if (loading) {
      return (
        <div className={detectiveCardClass + ' text-center'}>
          <p className="text-lg text-white/70">꼬마 탐정이 다음 질문을 정리하고 있어요...</p>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#02030a] px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-24">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 h-[150%] w-[150%] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(circle,rgba(36,74,155,0.35),transparent_65%)] opacity-35" />
        <div className="absolute left-0 top-0 h-[120%] w-[120%] -translate-x-[15%] -translate-y-[20%] bg-[radial-gradient(circle,rgba(255,255,255,0.08),transparent_60%)] opacity-40" />
        <div className="absolute right-0 bottom-0 h-[130%] w-[130%] translate-x-[18%] translate-y-[15%] bg-[radial-gradient(circle,rgba(12,124,255,0.18),transparent_70%)] opacity-45" />
      </div>
      <div className="pointer-events-none absolute inset-0 opacity-50">
        <div className="absolute left-6 top-16 hidden rotate-3 lg:block">
          <img src={DECORATIVE_DETECTIVES[0]} alt="꾸밈 탐정" className="w-40 opacity-70 blur-[0.5px]" />
        </div>
        <div className="absolute right-8 top-10 hidden -rotate-3 xl:block">
          <img src={DECORATIVE_DETECTIVES[1]} alt="꾸밈 탐정" className="w-48 opacity-60 blur-[0.5px]" />
        </div>
        <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 lg:block">
          <img src={DECORATIVE_DETECTIVES[2]} alt="꾸밈 탐정" className="w-52 opacity-50 blur-[1px]" />
        </div>
      </div>

      <div className="container mx-auto flex flex-col gap-8 py-12">
        <div className="text-center text-white">
          <p className="text-sm font-semibold uppercase tracking-[0.4em] text-primary">Akinator</p>
          <h1 className="mt-4 text-4xl font-bold leading-tight text-white md:text-5xl">
            꼬마 탐정과 함께 하는 취향 맞춤 게임 추천
          </h1>
          <p className="mt-3 text-base text-white/70">
            간단한 질문에 답할수록 사건 카드가 채워지고, 더 정확한 추천이 도착합니다.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px]">
          {renderMainCard()}

          <aside className="relative overflow-hidden rounded-3xl border border-white/10 bg-slate-950/70 p-8 text-white shadow-inner shadow-black/40 backdrop-blur">
            <div className="relative z-10 flex flex-col gap-6">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/60">Companion</p>
                <h3 className="mt-2 text-2xl font-semibold text-white">꼬마 탐정 브리핑</h3>
                <p className="mt-2 text-sm text-white/70">
                  {questionData?.isLastStep
                    ? '탐정이 사건을 해결했어요! 결과를 확인해보세요.'
                    : quizStarted
                      ? '단서를 모으고 취향 단서를 분석하는 중입니다.'
                      : '시작 버튼을 누르면 탐정이 사건을 접수합니다.'}
                </p>
              </div>

              <div className="relative mx-auto w-full max-w-xs">
                <div className="absolute inset-0 animate-pulse rounded-[40%] bg-primary/20 blur-3xl" />
                <img
                  src={activeDetectiveImage}
                  alt="꼬마 탐정 아키네이터"
                  className="relative z-10 w-full drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-white/70">
                  <span>
                    {questionData?.isLastStep ? '추천 완료' : '취향 단서 수집 중'}
                  </span>
                  <span>
                    {questionData?.isLastStep ? '탐정이 결과 전달 중' : quizStarted ? '분석 진행 중' : '대기 중'}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-center text-xs text-white/70">
                  단서가 쌓일수록 추천 정확도가 높아집니다. 탐정이 모든 단서를 정리하면 결과를 전달해드릴게요.
                </div>
              </div>

              <div className="space-y-3 text-sm text-white/70">
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 px-4 py-3">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  질문은 세션 당 한 번씩만 진행돼요.
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 px-4 py-3">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  마음에 들지 않으면 언제든 다시 시작이 가능해요.
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 px-4 py-3">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  결과는 스팀 스토어 데이터를 기반으로 제안돼요.
                </div>
              </div>
            </div>

            <div className="absolute inset-0 rounded-3xl border border-white/10" />
          </aside>
        </div>
      </div>

     {/* <AdBanner
        position="left"
        imageSrc="https://s0.2mdn.net/simgad/10630988051662655178"
        linkUrl="https://www.google.com/url?sa=i&url=https%3A%2F%2Fwww.band.us%2Fband%2F56617084%2Fpost%2F3&psig=AOvVaw1w9bAKNT_cb5_N005oT3y5&ust=1762917645551000&source=images&cd=vfe&opi=89978449&ved=0CBUQjRxqFwoTCKjjzpOS6ZADFQAAAAAdAAAAABAE"
      />
      <AdBanner
        position="right"
        imageSrc="https://s0.2mdn.net/simgad/1385856049178948167"
        linkUrl="https://www.google.com/url?sa=i&url=https%3A%2F%2Fpann.nate.com%2Ftalk%2F314632535&psig=AOvVaw0dfDdjXN1zUjXb9oOJgjRx&ust=1762917752044000&source=images&cd=vfe&opi=89978449&ved=0CBUQjRxqFwoTCLDCzcWS6ZADFQAAAAAdAAAAABAM"
      /> */}
    </div>
  );
};

export default Akinator;
