import asyncio
import random
import time
from typing import Any, Tuple
from aiohttp import (
    ClientSession,
    TCPConnector,
    ClientConnectorError,
    ServerDisconnectedError,
    ClientPayloadError,
)

import logging
from app.core.config import settings
from app.db.connection import load_game_ids, save_player_counts
from app.redis.connection import update_ranking_cache

logger = logging.getLogger(__name__)

API = "https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/"
UA = "GGFetcher/1.1 (+https://goodgamefinder.xyz)"


def preview(s: str, n: int = 200) -> str:
    s = s.replace("\n", " ").replace("\r", " ")
    return s[:n]


async def parse_response(resp) -> Tuple[int, int, str, str]:
    """
    반환: (result, player_count, error_type, error_detail)
    정상: (1, pc, "", "")
    실패: (0, 0, 이유, 상세)
    """
    status = resp.status
    ctype = resp.headers.get("Content-Type", "")
    try:
        if "json" in ctype.lower():
            data: Any = await resp.json(content_type=None)
        else:
            text = await resp.text()
            try:
                import json
                data = json.loads(text)
            except Exception:
                return 0, 0, "non_json_body", f"http={status}, ctype={ctype}, body='{preview(text)}'"
    except ClientPayloadError as e:
        return 0, 0, "payload_error", f"http={status}, ctype={ctype}, err={e}"

    if not isinstance(data, dict):
        return 0, 0, "schema_not_dict", f"http={status}, type={type(data).__name__}"
    r = data.get("response")
    if not isinstance(r, dict):
        return 0, 0, "missing_response", f"http={status}, keys={list(data.keys())}"

    try:
        result = int(r.get("result", 0))
    except Exception:
        return 0, 0, "invalid_result", f"http={status}, value={r.get('result')}"

    if result != 1:
        return 0, 0, "api_result_not_1", f"http={status}, result={result}"

    try:
        pc = int(r.get("player_count", 0))
    except Exception:
        return 0, 0, "invalid_player_count", f"http={status}, value={r.get('player_count')}"
    return 1, pc, "", ""


async def call_api(
    appid: int,
    key: str,
    session: ClientSession,
    retries: int,
    backoff_base: float,
    backoff_max: float,
):
    attempt = 0
    sleep_for = backoff_base
    while True:
        attempt += 1
        try:
            # 약간의 지터로 요청 분산
            await asyncio.sleep(random.uniform(0, 0.03))
            async with session.get(
                API,
                params={"key": key, "appid": appid},
                timeout=10,
            ) as resp:
                status = resp.status

                # 404 에러: player_count = 0으로 저장 (재시도 없음)
                if status == 404:
                    return appid, 0, 0, status, "not_found", "Game not found (404)"

                # 420/429 에러: 1.5초 대기 후 재시도
                if status in (420, 429):
                    if attempt <= retries:
                        # 1.5초 고정 대기
                        await asyncio.sleep(1.5)
                        continue
                    # 재시도 소진 → player_count = 0으로 저장
                    return appid, 0, 0, status, f"rate_limit_{status}", f"gave_up_after_{attempt-1}_retries"

                # 5xx 서버 에러 → 백오프 재시도
                if 500 <= status < 600:
                    ra = resp.headers.get("Retry-After")
                    if attempt <= retries:
                        if ra:
                            try:
                                delay = max(float(ra), backoff_base)
                            except Exception:
                                delay = sleep_for
                        else:
                            jitter = random.uniform(0, sleep_for * 0.3)
                            delay = min(sleep_for + jitter, backoff_max)
                        await asyncio.sleep(delay)
                        sleep_for = min(sleep_for * 2, backoff_max)
                        continue
                    # 재시도 소진 → 본문 파싱해서 이유 기록
                    result, pc, et, ed = await parse_response(resp)
                    return appid, 0, 0, status, f"server_{status}", f"gave_up_after_{attempt-1}_retries: {ed}"

                # 정상/기타 상태 → 본문 파싱
                result, pc, et, ed = await parse_response(resp)
                return appid, pc, result, status, et, ed

        except (asyncio.TimeoutError,) as e:
            et, ed, status = "timeout", str(e), 0
        except (ClientConnectorError, ServerDisconnectedError) as e:
            et, ed, status = "connection_error", str(e), 0
        except Exception as e:
            et, ed, status = "unexpected_exc", f"{type(e).__name__}: {e}", 0

        if attempt <= retries:
            jitter = random.uniform(0, sleep_for * 0.3)
            delay = min(sleep_for + jitter, backoff_max)
            await asyncio.sleep(delay)
            sleep_for = min(sleep_for * 2, backoff_max)
            continue
        return appid, 0, 0, status, et, ed


async def run_batch(appids, key, session, retries, backoff_base, backoff_max, concurrency):
    sem = asyncio.Semaphore(concurrency)

    async def wrapped(appid):
        async with sem:
            return await call_api(appid, key, session, retries, backoff_base, backoff_max)

    tasks = [asyncio.create_task(wrapped(a)) for a in appids]
    results = await asyncio.gather(*tasks)
    return results


async def collect_players(
    limit: int | None = None,
    group: str = "all",
    start_conc: int | None = None,
    max_conc: int | None = None,
    window: int | None = None,
    target_rlr: float | None = None,
    retries: int | None = None,
    backoff_base: float | None = None,
    backoff_max: float | None = None,
    warm_delay: float | None = None,
) -> dict:
    """
    플레이어 수 수집 메인 함수
    
    Args:
        limit: 수집할 게임 수 (None이면 전체)
        group: 그룹 이름 (top100, top500, top1000, all)
        start_conc, max_conc, window, target_rlr, retries, backoff_base, backoff_max, warm_delay: 수집 설정
    
    Returns:
        수집 결과 통계
    """
    # 설정값 가져오기 (인자 우선, 없으면 설정에서)
    start_conc = start_conc or settings.COLLECTOR_START_CONC
    max_conc = max_conc or settings.COLLECTOR_MAX_CONC
    window = window or settings.COLLECTOR_WINDOW
    target_rlr = target_rlr or settings.COLLECTOR_TARGET_RLR
    retries = retries or settings.COLLECTOR_RETRIES
    backoff_base = backoff_base or settings.COLLECTOR_BACKOFF_BASE
    backoff_max = backoff_max or settings.COLLECTOR_BACKOFF_MAX
    warm_delay = warm_delay or settings.COLLECTOR_WARM_DELAY

    # DB에서 game_id 목록 조회
    # 상위 N개 수집 시 player_count 기준으로 조회
    by_player_count = limit is not None and limit <= 1000
    appids = await load_game_ids(limit=limit, by_player_count=by_player_count)
    total = len(appids)
    if total == 0:
        return {
            "success": False,
            "message": "⚠️ 처리할 appid가 없습니다.",
            "total": 0,
        }

    logger.info(
        f"[{group}] 총 {total}개 처리 시작... (AIMD adaptive, start={start_conc}, max={max_conc}, window={window}, target_rlr={target_rlr*100:.2f}%)"
    )

    connector = TCPConnector(limit=max_conc, ttl_dns_cache=300)
    headers = {"User-Agent": UA, "Accept": "application/json"}
    results_all = []
    done = 0
    err = 0
    rate_hits = 0
    conc = start_conc

    async with ClientSession(connector=connector, headers=headers) as session:
        # 웜업: 초기 분산
        if warm_delay > 0:
            await asyncio.sleep(warm_delay)

        # 배치 단위로 진행하며, 매 배치 후 420/429 비율로 동시성 조정
        for i in range(0, total, window):
            batch = appids[i : i + window]
            t0 = time.time()
            batch_results = await run_batch(
                batch, settings.STEAM_API_KEY, session, retries, backoff_base, backoff_max, conc
            )
            t1 = time.time()

            results_all.extend(batch_results)
            done += len(batch_results)

            # 통계 집계
            batch_err = 0
            batch_rl = 0
            for (_appid, _pc, _res, http, et, _ed) in batch_results:
                if _res != 1:
                    batch_err += 1
                if http in (420, 429):
                    batch_rl += 1

            err += batch_err
            rate_hits += batch_rl
            pct = done / total * 100
            rlr = batch_rl / len(batch_results) if batch_results else 0.0
            dur = t1 - t0
            rps = len(batch_results) / dur if dur > 0 else 0.0

            # 진행 상황 로그
            logger.debug(
                f"[{group}] [{done}/{total}] ({pct:6.2f}%) err={err} rate={rate_hits} conc={conc} rlr={rlr*100:.2f}% rps={rps:.1f}"
            )

            # AIMD: 레이트리밋 비율이 목표보다 낮으면 동시성 증가, 높으면 감소
            if rlr <= target_rlr:
                conc = min(conc + 20, max_conc)  # step_up = 20
            else:
                new_conc = max(int(conc * 0.6), 10)  # mult_down = 0.6
                conc = new_conc


    # 모든 결과 처리 (성공/실패 모두)
    # - 성공한 경우: 실제 player_count 저장
    # - 실패한 경우: player_count = 0으로 저장
    all_results = []
    for appid, pc, result, _, _, _ in results_all:
        if result == 1:
            # 성공: 실제 player_count (None이면 0)
            all_results.append((appid, pc if pc is not None else 0))
        else:
            # 실패: player_count = 0으로 저장
            all_results.append((appid, 0))

    # PostgreSQL에 저장
    if all_results:
        await save_player_counts(all_results)
        
        # 통계 계산
        # - API 호출 성공 + player_count > 0: 플레이어 있음
        # - API 호출 성공 + player_count == 0: 플레이어 없음 (정상)
        # - API 호출 실패: 수집 실패
        player_exists = sum(1 for _, pc in all_results if pc > 0)
        player_zero = sum(1 for appid, pc, result, _, _, _ in results_all if result == 1 and pc == 0)
        collection_failed = sum(1 for _, _, result, _, _, _ in results_all if result != 1)
        
        logger.info(f"[{group}] ✅ DB 저장 완료: 총 {len(all_results)}건 모두 저장됨 (플레이어 있음 {player_exists}건, 플레이어 없음 {player_zero}건, 수집실패 {collection_failed}건)")

    # Redis에 랭킹 캐시 업데이트 (player_count > 0인 것만)
    # Redis 실패해도 수집은 성공으로 처리
    if all_results:
        # player_count > 0인 것만 필터링하여 랭킹 캐시에 저장
        ranking_results = [(appid, pc) for appid, pc in all_results if pc > 0]
        if ranking_results:
            # player_count 내림차순 정렬
            ranking_results.sort(key=lambda x: x[1], reverse=True)
            # TTL 설정 (그룹별 주기에 맞춰)
            ttl_map = {
                "top100": settings.SCHEDULE_TOP100,
                "top500": settings.SCHEDULE_TOP500,
                "top1000": settings.SCHEDULE_TOP1000,
                "all": settings.SCHEDULE_ALL,
            }
            ttl = ttl_map.get(group, 3600)
            try:
                await update_ranking_cache(group, ranking_results, ttl=ttl)
                logger.info(f"[{group}] ✅ Redis 캐시 업데이트 완료: {len(ranking_results)}건 (TTL={ttl}초)")
            except Exception as e:
                # Redis 실패해도 수집은 성공으로 처리
                logger.warning(f"[{group}] ⚠️ Redis 캐시 업데이트 실패 (수집은 성공): {e}")

    success_count = sum(1 for _, pc in all_results if pc > 0)
    return {
        "success": True,
        "group": group,
        "total": total,
        "success_count": success_count,
        "error_count": err,
        "rate_limit_hits": rate_hits,
    }

