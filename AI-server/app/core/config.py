from pydantic import Field, AnyHttpUrl, computed_field
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # MongoDB 설정
    mongodb_uri: str = Field(..., env="MONGODB_URI")
    mongodb_db_name: str = Field(default="game_recommendation", env="MONGODB_DB_NAME")
    mongodb_collection_name: str = Field(default="games", env="MONGODB_COLLECTION_NAME")

    # 로컬 LLM 서버 설정
    llm_endpoint: AnyHttpUrl = Field(..., env="LLM_ENDPOINT")
    llm_model_name: str = Field(default="gemma3-4b-it.gguf", env="LLM_MODEL_NAME")
    llm_temperature: float = Field(default=0.7, env="LLM_TEMPERATURE")

    # 로컬 임베딩 모델 설정
    embedding_model: str = Field(default="intfloat/multilingual-e5-small", env="EMBEDDING_MODEL")
    embedding_dimension: int = Field(default=384, env="EMBEDDING_DIMENSION")

    # MongoDB Atlas Search 인덱스
    text_search_index: str = Field(..., env="TEXT_SEARCH_INDEX")
    vector_search_index: str = Field(..., env="VECTOR_SEARCH_INDEX")

    # RAG 설정
    retriever_k: int = Field(..., env="RETRIEVER_K")
    rrf_k: int = Field(default=60, ge=1, description="RRF parameter k")


    # LangSmith 설정 (선택사항)
    langchain_tracing_v2: bool = Field(..., env="LANGCHAIN_TRACING_V2")
    langchain_endpoint: str = Field(..., env="LANGCHAIN_ENDPOINT")
    langchain_api_key: str = Field(..., env="LANGCHAIN_API_KEY")
    langchain_project: str = Field(..., env="LANGCHAIN_PROJECT")

    postgres_host: str = Field(..., env="POSTGRES_HOST")
    postgres_port: int = Field(..., env="POSTGRES_PORT")
    postgres_user: str = Field(..., env="POSTGRES_USER")
    postgres_password: str = Field(..., env="POSTGRES_PASSWORD")
    postgres_db: str = Field(..., env="POSTGRES_DB")
    
    @computed_field
    @property
    def postgres_uri(self) -> str:
        """PostgreSQL 연결 URI 생성"""
        return f"postgresql+asyncpg://{self.postgres_user}:{self.postgres_password}@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
    # 서버 설정
    request_timeout_seconds: float = Field(default=60.0)

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()