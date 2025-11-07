FROM python:3.11-slim

WORKDIR /app

# 필요한 패키지 설치
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 코드 복사
COPY . .

# uvicorn 실행 (포트 8001)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]

