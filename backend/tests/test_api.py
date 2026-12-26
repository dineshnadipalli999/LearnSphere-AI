from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_register_login_and_private_space():
    email = "test@example.com"
    registered = client.post(
        "/api/auth/register",
        json={"name": "Test User", "email": email, "password": "test-password"},
    )
    assert registered.status_code in (200, 409)

    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": "test-password"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    created = client.post(
        "/api/spaces",
        headers=headers,
        json={"name": "Test Space", "description": "Testing", "goal": "Learn"},
    )
    assert created.status_code == 200
    space_id = created.json()["id"]
    listed = client.get("/api/spaces", headers=headers)
    assert listed.status_code == 200
    assert any(space["id"] == space_id for space in listed.json())
