import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch
from main import app, Settings


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def mock_settings():
    with patch('main.settings') as mock:
        mock.llm_endpoint = "http://test-llm-server:8000/v1/chat/completions"
        mock.llm_model_name = "test-model"
        mock.llm_temperature = 0.7
        mock.request_timeout_seconds = 30.0
        yield mock


def test_health_endpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_chat_endpoint_structure(client, mock_settings):
    payload = {
        "user_id": "test_user",
        "message": "Hello"
    }
    response = client.post("/chat", json=payload)
    assert response.status_code == 200
    assert response.headers["content-type"] == "text/event-stream; charset=utf-8"
