from typing import Dict, Any, AsyncGenerator
from app.core.config import settings
from app.core.metrics import track_llm_generation
from loguru import logger
import httpx
import time
import json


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
        """LLM으로 텍스트 생성 (비스트리밍, 하위 호환성 유지)"""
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
    
    async def generate_stream(self, prompt: str) -> AsyncGenerator[str, None]:
        """LLM으로 스트리밍 텍스트 생성"""
        body = {
            "model": self.model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": self.temperature,
            "stream": True,
        }
        
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            try:
                async with client.stream("POST", self.endpoint, json=body) as response:
                    response.raise_for_status()
                    
                    async for line in response.aiter_lines():
                        if line.startswith("data: "):
                            data_str = line[6:]  # "data: " 제거
                            
                            if data_str.strip() == "[DONE]":
                                break
                            
                            try:
                                data = json.loads(data_str)
                                if "choices" in data and len(data["choices"]) > 0:
                                    delta = data["choices"][0].get("delta", {})
                                    content = delta.get("content", "")
                                    if content:
                                        yield content
                            except json.JSONDecodeError:
                                logger.warning(f"Failed to parse JSON: {data_str}")
                                continue
                                
            except Exception as e:
                logger.error(f"[LLM] Streaming failed: {e}")
                yield f"\n\n[오류: {str(e)}]"
