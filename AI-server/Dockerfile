FROM ghcr.io/astral-sh/uv:latest-python3.12-slim

WORKDIR /code

COPY ./requirements.txt /code/requirements.txt

RUN uv pip install --system --no-cache -r /code/requirements.txt

COPY . /code/

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
