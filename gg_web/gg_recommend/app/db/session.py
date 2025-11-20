from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from app.core.config import settings

# SQLAlchemy URL: postgresql+psycopg://user:password@host:port/dbname
SQLALCHEMY_DATABASE_URL = (
    f"postgresql+psycopg://{settings.DB_USER}:{settings.DB_PASSWORD}"
    f"@{settings.DB_HOST}:{settings.DB_PORT}/{settings.DB_NAME}"
)

# Connection pool 설정으로 성능 최적화
engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    pool_pre_ping=True,
    pool_size=10,           # 기본 연결 풀 크기
    max_overflow=20,        # 추가 연결 허용
    pool_recycle=3600,      # 1시간마다 연결 재활용
    pool_timeout=30,        # 연결 대기 시간
    echo=False              # SQL 로깅 비활성화 (프로덕션)
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

def ping():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
