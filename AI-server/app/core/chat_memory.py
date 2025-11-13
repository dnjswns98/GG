from typing import Dict, List, Optional
from langchain_core.chat_history import InMemoryChatMessageHistory
from langchain_core.messages import HumanMessage, AIMessage, BaseMessage
from loguru import logger


class ChatMemoryManager:
    """사용자별 채팅 기록 관리 (인메모리)"""
    
    def __init__(self, max_messages_per_user: int = 6):
        """
        Args:
            max_messages_per_user: 사용자당 저장할 최대 메시지 수 (기본 6개 = 3쌍)
        """
        self.sessions: Dict[str, InMemoryChatMessageHistory] = {}
        self.max_messages = max_messages_per_user
        logger.info(f"ChatMemoryManager initialized (max_messages: {max_messages_per_user})")
    
    def get_session(self, user_id: str) -> InMemoryChatMessageHistory:
        """사용자 세션 가져오기 (없으면 생성)"""
        if user_id not in self.sessions:
            self.sessions[user_id] = InMemoryChatMessageHistory()
            logger.info(f"New chat session created for user: {user_id}")
        return self.sessions[user_id]
    
    def get_messages(self, user_id: str) -> List[BaseMessage]:
        """사용자의 대화 기록 조회"""
        session = self.get_session(user_id)
        messages = session.messages
        logger.debug(f"Retrieved {len(messages)} messages for user: {user_id}")
        return messages
    
    def add_user_message(self, user_id: str, content: str):
        """사용자 메시지 추가"""
        session = self.get_session(user_id)
        session.add_message(HumanMessage(content=content))
        self._trim_history(user_id)
        logger.info(f"Added user message for user: {user_id}")
    
    def add_ai_message(self, user_id: str, content: str):
        """AI 응답 메시지 추가"""
        session = self.get_session(user_id)
        session.add_message(AIMessage(content=content))
        self._trim_history(user_id)
        logger.info(f"Added AI message for user: {user_id}")
    
    def _trim_history(self, user_id: str):
        """최대 메시지 수 초과 시 오래된 메시지 제거"""
        session = self.get_session(user_id)
        messages = session.messages
        
        if len(messages) > self.max_messages:
            excess = len(messages) - self.max_messages
            session.messages = messages[excess:]
            logger.info(f"Trimmed {excess} old messages for user: {user_id}")
    
    def clear_session(self, user_id: str):
        """특정 사용자 세션 초기화"""
        if user_id in self.sessions:
            self.sessions[user_id].clear()
            logger.info(f"Cleared session for user: {user_id}")
    
    def clear_all_sessions(self):
        """모든 세션 초기화 (테스트/디버깅용)"""
        self.sessions.clear()
        logger.warning("All chat sessions cleared")
    
    def get_session_count(self) -> int:
        """현재 활성 세션 수"""
        return len(self.sessions)
    
    def format_history_for_prompt(self, user_id: str) -> str:
        """대화 기록을 프롬프트용 텍스트로 포맷팅"""
        messages = self.get_messages(user_id)
        
        if not messages:
            return ""
        
        formatted_lines = ["대화 기록:"]
        for msg in messages:
            if isinstance(msg, HumanMessage):
                formatted_lines.append(f"사용자: {msg.content}")
            elif isinstance(msg, AIMessage):
                formatted_lines.append(f"AI: {msg.content}")
        
        formatted_text = "\n".join(formatted_lines)
        logger.debug(f"Formatted history for user {user_id}: {len(formatted_text)} chars")
        return formatted_text


_memory_manager: Optional[ChatMemoryManager] = None


def get_memory_manager() -> ChatMemoryManager:
    """ChatMemoryManager 싱글톤 인스턴스 반환"""
    global _memory_manager
    if _memory_manager is None:
        _memory_manager = ChatMemoryManager(max_messages_per_user=6)
        logger.info("Global ChatMemoryManager initialized")
    return _memory_manager
