import time
import asyncio
from functools import wraps
from loguru import logger


def log_timing(operation_name: str):
    """함수 실행 시간을 로깅하는 데코레이터"""
    def decorator(func):
        @wraps(func)
        async def async_wrapper(*args, **kwargs):
            start_time = time.time()
            logger.debug(f"[TIMING] {operation_name} - START")
            try:
                result = await func(*args, **kwargs)
                elapsed = time.time() - start_time
                logger.info(f"[TIMING] {operation_name} - COMPLETED in {elapsed:.3f}s")
                return result
            except Exception as e:
                elapsed = time.time() - start_time
                logger.error(f"[TIMING] {operation_name} - FAILED after {elapsed:.3f}s: {e}")
                raise

        @wraps(func)
        def sync_wrapper(*args, **kwargs):
            start_time = time.time()
            logger.debug(f"[TIMING] {operation_name} - START")
            try:
                result = func(*args, **kwargs)
                elapsed = time.time() - start_time
                logger.info(f"[TIMING] {operation_name} - COMPLETED in {elapsed:.3f}s")
                return result
            except Exception as e:
                elapsed = time.time() - start_time
                logger.error(f"[TIMING] {operation_name} - FAILED after {elapsed:.3f}s: {e}")
                raise

        return async_wrapper if asyncio.iscoroutinefunction(func) else sync_wrapper
    return decorator
