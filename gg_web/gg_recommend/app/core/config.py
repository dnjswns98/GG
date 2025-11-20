from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DB_HOST: str
    DB_PORT: int
    DB_NAME: str
    DB_USER: str
    DB_PASSWORD: str

    ALPHA: float = 0.6
    BETA: float = 0.1
    GAMMA: float = 0.15
    DELTA: float = 0.1
    KAPPA: float = 0.2
    ZETA: float = 0.1  # review_score_z 가중치 (리뷰 점수)

    CF_K: int = 200
    CB_TOPM: int = 500
    FINAL_TOPN: int = 40

    ART_DIR: str = "app/data/artifacts"

    # Training schedule (Cron format: minute hour day month day_of_week)
    # 매일 03:30 KST에 학습 실행
    TRAIN_SCHEDULE_HOUR: int = 3
    TRAIN_SCHEDULE_MINUTE: int = 30

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
    }

settings = Settings()
