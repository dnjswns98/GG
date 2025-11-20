from prometheus_client import Counter, Histogram, Gauge
import time
from functools import wraps
from loguru import logger

# HTTP 요청 메트릭
http_requests_total = Counter(
    'ai_server_http_requests_total',
    'Total HTTP requests',
    ['method', 'endpoint', 'status']
)

http_request_duration_seconds = Histogram(
    'ai_server_http_request_duration_seconds',
    'HTTP request latency',
    ['method', 'endpoint']
)

# RAG 메트릭
rag_search_duration_seconds = Histogram(
    'ai_server_rag_search_duration_seconds',
    'RAG search latency',
    ['search_type']  # vector, bm25, hybrid
)

llm_generation_duration_seconds = Histogram(
    'ai_server_llm_generation_duration_seconds',
    'LLM generation latency'
)

intent_classification_total = Counter(
    'ai_server_intent_classification_total',
    'Intent classification count',
    ['intent_type']  # general, user_centric, exploratory
)

# 데이터베이스 메트릭
db_connection_status = Gauge(
    'ai_server_db_connection_status',
    'Database connection status (1=connected, 0=disconnected)',
    ['database']  # mongodb, postgresql
)

db_query_duration_seconds = Histogram(
    'ai_server_db_query_duration_seconds',
    'Database query latency',
    ['database', 'operation']
)

# 게임 추천 메트릭
game_recommendations_total = Counter(
    'ai_server_game_recommendations_total',
    'Total game recommendations',
    ['intent_type']
)

game_recommendations_no_results = Counter(
    'ai_server_game_recommendations_no_results',
    'Recommendations with no results',
    ['intent_type']
)

invalid_query_total = Counter(
    'ai_server_invalid_query_total',
    'Total invalid queries rejected'
)


def track_rag_search(search_type: str):
    """RAG 검색 시간 추적 데코레이터"""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            start = time.time()
            try:
                result = await func(*args, **kwargs)
                return result
            finally:
                duration = time.time() - start
                rag_search_duration_seconds.labels(search_type=search_type).observe(duration)
                logger.debug(f"[METRICS] {search_type} search took {duration:.3f}s")
        return wrapper
    return decorator


def track_llm_generation(func):
    """LLM 생성 시간 추적 데코레이터"""
    @wraps(func)
    async def wrapper(*args, **kwargs):
        start = time.time()
        try:
            result = await func(*args, **kwargs)
            return result
        finally:
            duration = time.time() - start
            llm_generation_duration_seconds.observe(duration)
            logger.debug(f"[METRICS] LLM generation took {duration:.3f}s")
    return wrapper


def track_db_query(database: str, operation: str):
    """데이터베이스 쿼리 시간 추적 데코레이터"""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            start = time.time()
            try:
                result = await func(*args, **kwargs)
                return result
            finally:
                duration = time.time() - start
                db_query_duration_seconds.labels(database=database, operation=operation).observe(duration)
                logger.debug(f"[METRICS] {database} {operation} took {duration:.3f}s")
        return wrapper
    return decorator
