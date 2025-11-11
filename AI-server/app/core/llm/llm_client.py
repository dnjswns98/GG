from typing import Dict, Any
from app.core.config import settings
from app.core.metrics import track_llm_generation
from loguru import logger
import httpx
import time


class LLMClient:
    """LLM API 클라이언트"""
    
    def __init__(
        self,
        endpoint: str = None,
        model: str = None,
        temperature: float = None,
        timeout: int = None
    ):
        self.endpoint = endpoint or str(settings.llm_endpoint)
        self.model = model or settings.llm_model_name
        self.temperature = temperature or settings.llm_temperature
        self.timeout = timeout or settings.request_timeout_seconds
    
    @track_llm_generation
    async def generate(self, prompt: str) -> str:
        """LLM으로 텍스트 생성"""
        start_time = time.time()
        logger.debug("[LLM] Request START")
        
        body = {
            "model": self.model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": self.temperature,
            "stream": False,
        }
        
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            try:
                response = await client.post(self.endpoint, json=body)
                response.raise_for_status()
                data = response.json()
                
                if "choices" in data and len(data["choices"]) > 0:
                    answer = data["choices"][0].get("message", {}).get("content", "")
                else:
                    answer = "LLM 응답을 파싱할 수 없습니다."
                
                elapsed = time.time() - start_time
                logger.info(f"[LLM] Request COMPLETED in {elapsed:.3f}s")
                
                return answer
            
            except Exception as e:
                elapsed = time.time() - start_time
                logger.error(f"[LLM] Request FAILED after {elapsed:.3f}s: {e}")
                return f"추천을 생성하는 중 오류가 발생했습니다: {str(e)}"
