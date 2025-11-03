from pydantic import Field, AnyHttpUrl
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # MongoDB 설정
    mongodb_uri: str = Field(..., env="MONGODB_URI")
    mongodb_db_name: str = Field(default="game_recommendation", env="MONGODB_DB_NAME")
    mongodb_collection_name: str = Field(default="games", env="MONGODB_COLLECTION_NAME")

    # 로컬 LLM 서버 설정
    llm_endpoint: AnyHttpUrl = Field(..., env="LLM_ENDPOINT")
    llm_model_name: str = Field(default="Qwen3-8B-Q4_K_M.gguf", env="LLM_MODEL_NAME")
    llm_temperature: float = Field(default=0.7, env="LLM_TEMPERATURE")

    # 로컬 임베딩 모델 설정
    embedding_model: str = Field(default="intfloat/multilingual-e5-small", env="EMBEDDING_MODEL")
    embedding_dimension: int = Field(default=384, env="EMBEDDING_DIMENSION")

    # MongoDB Atlas Search 인덱스
    text_search_index: str = Field(..., env="TEXT_SEARCH_INDEX")
    vector_search_index: str = Field(..., env="VECTOR_SEARCH_INDEX")

    # RAG 설정
    retriever_k: int = Field(..., env="RETRIEVER_K")
    hybrid_search_alpha: float = Field(..., env="HYBRID_SEARCH_ALPHA")

    # LangSmith 설정 (선택사항)
    langchain_tracing_v2: bool = Field(..., env="LANGCHAIN_TRACING_V2")
    langchain_endpoint: str = Field(..., env="LANGCHAIN_ENDPOINT")
    langchain_api_key: str = Field(..., env="LANGCHAIN_API_KEY")
    langchain_project: str = Field(..., env="LANGCHAIN_PROJECT")

    # 서버 설정
    request_timeout_seconds: float = Field(default=60.0)

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()