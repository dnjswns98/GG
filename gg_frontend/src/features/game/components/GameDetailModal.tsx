// import { useState, useEffect, useRef, useCallback, useMemo } from "react";
// import { useNavigate } from "react-router-dom";
// import { X } from "lucide-react";
// import { Game, GameDetailResponse } from "@/features/game/types";
// import { gameApi } from "@/features/game/api/gameApi";
// import { recommendationApi } from '@/features/game/api/recommendationApi';
// import Section from "@/shared/components/Section";
// import GameCardWithWishlist from "@/features/profile/components/GameCardWithWishlist";
// import ReviewList from "@/features/profile/components/ReviewList";
// import SkeletonCard from "@/shared/components/SkeletonCard";
// import ImageWithFallback from "@/shared/components/ImageWithFallback";
// import {
//   Star,
//   Tag,
//   Calendar,
//   Gamepad,
//   Heart,
//   ChevronLeft,
//   ChevronRight,
// } from "lucide-react";
// import EmptyState from "@/shared/components/EmptyState";
// import { formatKRW } from "@/shared/lib/utils";
// import { useAuth } from "@/shared/contexts/AuthContext";
// import { useWishlist } from "@/features/profile/hooks/useWishlist";
// import { useGameModal } from "@/shared/contexts/GameModalContext";

// const convertToGameType = (response: GameDetailResponse): Game => {
//   return {
//     game_id: response.gameId,
//     game_name: response.gameName,
//     release_date: response.releaseDate,
//     game_initial_price: response.gameInitialPrice,
//     game_discount: response.gameDiscount,
//     game_final_price: response.gameFinalPrice,
//     game_description: response.gameDescription,
//     positive: response.positive,
//     negative: response.negative,
//     is_window: response.isWindow,
//     is_mac: response.isMac,
//     is_linux: response.isLinux,
//     average_playtime_2weeks: response.averagePlaytime2weeks,
//     average_playtime_forever: response.averagePlaytimeForever,
//     peak_ccu: response.peakCcu,
//     rating: response.rating,
//     like_count: response.likeCount,
//     genres: response.genres,
//     categories: response.categories,
//     tags: response.tags,
//     developers: response.developers,
//     publishers: response.publishers,
//     supported_languages: response.languages,
//     header_image: "",
//     created_at: new Date().toISOString(),
//     updated_at: new Date().toISOString(),
//     is_deleted: false,
//   };
// };

// const GameDetailModal = () => {
//   const { openGameId, isOpen, closeGameModal } = useGameModal();
//   const navigate = useNavigate();
//   const { isLoggedIn } = useAuth();
//   const [game, setGame] = useState<Game | null>(null);
//   const [similarGames, setSimilarGames] = useState<Game[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);
//   const [activeScreenshot, setActiveScreenshot] = useState(0);
//   const dragStartX = useRef<number | null>(null);
//   const {
//     isWishlisted: checkWishlisted,
//     toggle,
//     isLoading: wishlistLoading,
//     isPending,
//   } = useWishlist();

//   useEffect(() => {
//     if (!isOpen || !openGameId) return;

//     const fetchGameData = async () => {
//       setLoading(true);
//       setError(null);

//       try {
//         const gameData = await gameApi.getGameDetail(openGameId);

//         const convertedGame = convertToGameType(gameData);
//         convertedGame.header_image = gameData.headerImage || "";
//         convertedGame.screenshots = gameData.screenshots || [];
//         setGame(convertedGame);
//         setActiveScreenshot(0);

//         // --- [수정] 유사한 게임 로직 변경 (API 연동) ---

//         // 1. 유사한 게임 ID 목록 가져오기 (k=4)
//         const similarResponse = await recommendationApi.getSimilarGames(openGameId, 4);

        // if (similarGameIds && similarGameIds.length > 0) {
        //   // 2. 각 ID에 대해 상세 정보를 병렬로 가져오기
        //   const similarGamesPromises = similarGameIds.map(async (simId) => {
        //     try {
        //       const gameId = typeof simId === 'object' && simId !== null
        //         ? (simId as any).game_id || (simId as any).gameId || Number(simId)
        //         : Number(simId);
        //       const simGameData = await gameApi.getGameDetail(gameId);

//         if (similarGameIds && similarGameIds.length > 0) {
//           // 2. 각 ID에 대해 상세 정보를 병렬로 가져오기
//           const similarGamesPromises = similarGameIds.map(async (simId) => {
//             try {
//               const simGameData = await gameApi.getGameDetail(simId);

//               // 3. 데이터 변환 및 병합
//               const simConvertedGame = convertToGameType(simGameData);
//               simConvertedGame.header_image = simGameData.headerImage || "";
//               return simConvertedGame;
//             } catch (err) {
//               console.error(
//                 `Failed to fetch details for similar game ${simId}:`,
//                 err
//               );
//               return null; // 하나가 실패해도 전체가 중단되지 않도록 null 반환
//             }
//           });

//           // 4. 모든 Promise가 완료될 때까지 대기
//           const fullSimilarGames = await Promise.all(similarGamesPromises);

//           // 5. null이 아닌 게임들만 필터링하여 상태 업데이트
//           setSimilarGames(
//             fullSimilarGames.filter((game) => game !== null) as Game[]
//           );
//         }
//         // --- [수정] 로직 종료 ---
//       } catch (err) {
//         console.error("Failed to fetch game data:", err);
//         setError("게임 정보를 불러오는데 실패했습니다.");
//         setGame(null);
//       } finally {
//         setLoading(false);
//       }
//     };

//     fetchGameData();
//   }, [openGameId, isOpen]);

//   useEffect(() => {
//     const handleEsc = (e: KeyboardEvent) => {
//       if (e.key === "Escape" && isOpen) {
//         closeGameModal();
//       }
//     };

//     if (isOpen) {
//       document.addEventListener("keydown", handleEsc);
//       document.body.style.overflow = "hidden";
//     }

//     return () => {
//       document.removeEventListener("keydown", handleEsc);
//       document.body.style.overflow = "unset";
//     };
//   }, [isOpen, closeGameModal]);

//   const wishlisted = game ? checkWishlisted(game.game_id) : false;

//   const toggleWishlist = useCallback(async () => {
//     if (!game) return;

//     if (!isLoggedIn) {
//       closeGameModal();
//       navigate("/login");
//       return;
//     }

//     if (wishlistLoading || isPending) return;

//     try {
//       await toggle(
//         {
//           gameId: game.game_id,
//           gameName: game.game_name,
//           headerImage: game.header_image,
//         },
//         !wishlisted
//       );
//     } catch (err) {
//       console.error("위시리스트 업데이트에 실패했습니다.", err);
//     }
//   }, [
//     game,
//     isLoggedIn,
//     wishlistLoading,
//     isPending,
//     toggle,
//     wishlisted,
//     navigate,
//     closeGameModal,
//   ]);

//   const wishlistButtonDisabled = useMemo(
//     () => wishlistLoading || isPending,
//     [wishlistLoading, isPending]
//   );

//   if (!isOpen || !openGameId) {
//     return null;
//   }

//   const handleBackgroundClick = (e: React.MouseEvent) => {
//     if (e.target === e.currentTarget) {
//       closeGameModal();
//     }
//   };

//   return (
//     <div
//       className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-4"
//       onClick={handleBackgroundClick}
//     >
//       <div className="bg-background rounded-lg shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto relative">
//         <button
//           onClick={closeGameModal}
//           className="sticky top-4 right-4 float-right z-20 p-2 bg-background/90 hover:bg-accent/20 rounded-full transition-colors shadow-lg"
//           aria-label="닫기"
//         >
//           <X className="w-6 h-6" />
//         </button>

//         <div className="p-6">
//           {loading ? (
//             <div className="text-center py-20">게임 정보를 불러오는 중...</div>
//           ) : error ? (
//             <EmptyState message={error} />
//           ) : !game ? (
//             <EmptyState message="게임을 찾을 수 없습니다." />
//           ) : (
//             <div>
//               <div className="relative h-48 md:h-64 rounded-xl overflow-hidden mb-6">
//                 <ImageWithFallback
//                   src={game.header_image}
//                   alt={`${game.game_name} 커버`}
//                   className="w-full h-full object-cover"
//                 />
//                 <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
//                 <div className="absolute bottom-0 left-0 p-6">
//                   <h1 className="text-3xl md:text-4xl font-bold text-primary">
//                     {game.game_name}
//                   </h1>
//                   <p className="text-md text-muted mt-1">
//                     {game.genres?.join(", ")}
//                   </p>
//                 </div>
//                 {isLoggedIn && (
//                   <button
//                     onClick={(e) => {
//                       e.preventDefault();
//                       toggleWishlist();
//                     }}
//                     disabled={wishlistButtonDisabled}
//                     className="absolute top-4 right-4 p-2 bg-background/60 text-foreground rounded-full hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-60"
//                     aria-label={
//                       wishlisted ? "위시리스트에서 제거" : "위시리스트에 추가"
//                     }
//                   >
//                     <Heart
//                       className="w-6 h-6"
//                       fill={wishlisted ? "currentColor" : "none"}
//                     />
//                   </button>
//                 )}
//               </div>

//               <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
//                 <div className="lg:col-span-2">
//                   <Section title="게임 설명">
//                     <p className="text-muted leading-relaxed">
//                       {game.game_description}
//                     </p>
//                   </Section>

//                   <Section title="스크린샷">
//                     {game.screenshots && game.screenshots.length > 0 ? (
//                       <div className="space-y-4">
//                         <div
//                           className="relative aspect-video bg-background rounded-xl overflow-hidden shadow-soft select-none"
//                           onPointerDown={(e) => {
//                             dragStartX.current = e.clientX;
//                           }}
//                           onPointerMove={(e) => {
//                             if (dragStartX.current === null) return;
//                             const delta = e.clientX - dragStartX.current;
//                             if (Math.abs(delta) > 12) {
//                               e.preventDefault();
//                             }
//                           }}
//                           onPointerUp={(e) => {
//                             if (dragStartX.current === null) return;
//                             const delta = e.clientX - dragStartX.current;
//                             if (Math.abs(delta) > 60) {
//                               if (delta > 0) {
//                                 setActiveScreenshot(
//                                   (prev) =>
//                                     (prev - 1 + game.screenshots!.length) %
//                                     game.screenshots!.length
//                                 );
//                               } else {
//                                 setActiveScreenshot(
//                                   (prev) =>
//                                     (prev + 1) % game.screenshots!.length
//                                 );
//                               }
//                             }
//                             dragStartX.current = null;
//                           }}
//                           onPointerLeave={() => {
//                             dragStartX.current = null;
//                           }}
//                         >
//                           <ImageWithFallback
//                             src={game.screenshots[activeScreenshot]}
//                             alt={`스크린샷 ${activeScreenshot + 1}`}
//                             className="w-full h-full object-cover pointer-events-none select-none"
//                             draggable={false}
//                           />
//                           <button
//                             type="button"
//                             onClick={() =>
//                               setActiveScreenshot(
//                                 (prev) =>
//                                   (prev - 1 + game.screenshots!.length) %
//                                   game.screenshots!.length
//                               )
//                             }
//                             className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-background/70 hover:bg-background text-foreground shadow-soft p-2 focus-ring"
//                             aria-label="이전 스크린샷"
//                           >
//                             <ChevronLeft className="w-6 h-6" />
//                           </button>
//                           <button
//                             type="button"
//                             onClick={() =>
//                               setActiveScreenshot(
//                                 (prev) => (prev + 1) % game.screenshots!.length
//                               )
//                             }
//                             className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-background/70 hover:bg-background text-foreground shadow-soft p-2 focus-ring"
//                             aria-label="다음 스크린샷"
//                           >
//                             <ChevronRight className="w-6 h-6" />
//                           </button>
//                         </div>

//                         <div className="flex items-center justify-center gap-2 flex-wrap">
//                           {game.screenshots
//                             .slice(0, 7)
//                             .map((screenshot, index) => {
//                               const isActive = index === activeScreenshot;
//                               return (
//                                 <button
//                                   type="button"
//                                   key={`${screenshot}-${index}`}
//                                   onClick={() => setActiveScreenshot(index)}
//                                   className={`relative rounded-lg overflow-hidden border-2 transition-all duration-200 focus-ring ${
//                                     isActive
//                                       ? "border-accent shadow-strong"
//                                       : "border-transparent opacity-70 hover:opacity-100"
//                                   }`}
//                                 >
//                                   <ImageWithFallback
//                                     src={screenshot}
//                                     alt={`스크린샷 썸네일 ${index + 1}`}
//                                     className="w-16 h-10 md:w-20 md:h-14 object-cover pointer-events-none select-none"
//                                     draggable={false}
//                                   />
//                                 </button>
//                               );
//                             })}
//                         </div>
//                       </div>
//                     ) : (
//                       <p className="text-muted-foreground">
//                         등록된 스크린샷이 없습니다.
//                       </p>
//                     )}
//                   </Section>

//                   <Section title="">
//                     <ReviewList gameId={game.game_id} />
//                   </Section>
//                 </div>

//                 <div className="lg:col-span-1">
//                   <div className="bg-surface p-4 rounded-lg shadow-soft">
//                     <div className="space-y-3 text-sm text-muted-foreground">
//                       <div className="flex items-center gap-2">
//                         <Star className="w-5 h-5 text-yellow-400" />
//                         <span>
//                           <strong>평점:</strong> {game.rating} / 5.0
//                         </span>
//                       </div>
//                       <div className="flex items-center gap-2">
//                         <Tag className="w-5 h-5 text-accent" />
//                         <span>
//                           <strong className="text-foreground">가격:</strong>{" "}
//                           {formatKRW(game.game_final_price)}
//                         </span>
//                       </div>
//                       <div className="flex items-center gap-2">
//                         <Calendar className="w-5 h-5 text-accent" />
//                         <span>
//                           <strong className="text-foreground">출시일:</strong>{" "}
//                           {new Date(game.release_date).toLocaleDateString()}
//                         </span>
//                       </div>
//                       <div className="flex items-center gap-2">
//                         <Gamepad className="w-5 h-5 text-accent" />
//                         <span>
//                           <strong className="text-foreground">플랫폼:</strong>{" "}
//                           {[
//                             game.is_window && "Windows",
//                             game.is_mac && "Mac",
//                             game.is_linux && "Linux",
//                           ]
//                             .filter(Boolean)
//                             .join(", ") || "N/A"}
//                         </span>
//                       </div>
//                     </div>
//                   </div>
//                 </div>
//               </div>

//               <Section title="유사한 게임">
//                 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
//                   {loading
//                     ? Array.from({ length: 4 }).map((_, i) => (
//                         <SkeletonCard key={i} />
//                       ))
//                     : similarGames.map((g) => (
//                         <GameCardWithWishlist key={g.game_id} game={g} />
//                       ))}
//                 </div>
//               </Section>
//             </div>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// };

// export default GameDetailModal;
