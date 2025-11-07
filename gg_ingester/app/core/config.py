from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # Database
    DB_HOST: str
    DB_PORT: int
    DB_NAME: str
    DB_USER: str
    DB_PASSWORD: str

    # Redis
    REDIS_HOST: str
    REDIS_PORT: int
    REDIS_PASSWORD: str
    REDIS_DB: int
    REDIS_MAX_CONNECTIONS: int = 50
    REDIS_SOCKET_TIMEOUT: float = 10.0
    REDIS_SOCKET_CONNECT_TIMEOUT: float = 10.0
    REDIS_RETRY_ON_TIMEOUT: bool = True
    REDIS_HEALTH_CHECK_INTERVAL: int = 30

    # Steam API
    STEAM_API_KEY: str

    # Collector settings
    COLLECTOR_START_CONC: int = 150
    COLLECTOR_MAX_CONC: int = 400
    COLLECTOR_WINDOW: int = 400
    COLLECTOR_TARGET_RLR: float = 0.015  # 1.5%
    COLLECTOR_RETRIES: int = 2
    COLLECTOR_BACKOFF_BASE: float = 1.2
    COLLECTOR_BACKOFF_MAX: float = 12.0
    COLLECTOR_WARM_DELAY: float = 0.8

    # Schedule intervals (seconds)
    SCHEDULE_TOP100: int = 300   # 5분
    SCHEDULE_TOP500: int = 900   # 15분
    SCHEDULE_TOP1000: int = 3600 # 1시간
    SCHEDULE_ALL: int = 86400    # 24시간

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
    }

settings = Settings()

