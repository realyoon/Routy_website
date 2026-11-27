# Google 로그인 테스트: 실제 Google은 부르지 않고 토큰 교환(_post_form)을 가짜로 바꾼다

import time

import jwt
import pytest

from app import config, google_auth
from conftest import ALL_REQUIRED_AGREEMENTS, bearer

CLIENT_ID = "test-client.apps.googleusercontent.com"
REDIRECT = "http://localhost:3000/ko/auth/google/callback"


def _id_token(**claims):
    payload = {
        "iss": "https://accounts.google.com",
        "aud": CLIENT_ID,
        "exp": int(time.time()) + 600,
        "email": "Traveler@Gmail.com",
        "email_verified": True,
        **claims,
    }
    return jwt.encode(payload, "google-signs-this-not-us-0123456789abcdef", algorithm="HS256")


@pytest.fixture
def google(monkeypatch):
    """가짜 Google. state['id_token']을 바꾸면 다음 교환 결과가 바뀐다. 보낸 요청은 calls에 쌓인다."""
    monkeypatch.setattr(config, "GOOGLE_CLIENT_ID", CLIENT_ID)
    monkeypatch.setattr(config, "GOOGLE_CLIENT_SECRET", "test-secret")
    state = {"id_token": _id_token(), "calls": []}

    def fake_post_form(url, fields):
        state["calls"].append((url, fields))
        return {"id_token": state["id_token"], "access_token": "unused"}

    monkeypatch.setattr(google_auth, "_post_form", fake_post_form)
    return state


def _google_login(client, redirect_uri=REDIRECT):
    return client.post("/auth/google", json={"code": "auth-code", "redirect_uri": redirect_uri})


def _signup_body(signup_token, **fields):
    return {
        "signup_token": signup_token,
        "username": "traveler1",
        "country": "jp",                 # 프론트엔드와 같은 소문자 코드
        "language": "ja",
        "age_group": "20s",
        "agreements": ALL_REQUIRED_AGREEMENTS,
        **fields,
    }


def test_not_configured(client, monkeypatch):
    monkeypatch.setattr(config, "GOOGLE_CLIENT_ID", None)
    response = _google_login(client)
    assert response.status_code == 503
    assert response.json()["code"] == "GOOGLE_NOT_CONFIGURED"


def test_new_user_gets_signup_token_then_signs_up(client, google):
    response = _google_login(client)
    assert response.status_code == 200, response.json()
    data = response.json()
    assert data["status"] == "signup"
    assert data["email"] == "traveler@gmail.com"
    assert data["access_token"] is None

    url, fields = google["calls"][0]
    assert url == google_auth.TOKEN_URL
    assert fields["redirect_uri"] == REDIRECT
    assert fields["client_secret"] == "test-secret"

    response = client.post("/auth/google/signup", json=_signup_body(data["signup_token"], skin_type="DRY"))
    assert response.status_code == 200, response.json()
    created = response.json()
    assert created["user"]["email"] == "traveler@gmail.com"
    assert created["user"]["is_email_verified"] is True
    assert created["user"]["skin_type"] == "DRY"

    me = client.get("/users/me", headers=bearer(created["access_token"]))
    assert me.status_code == 200
    assert me.json()["username"] == "traveler1"


def test_existing_email_logs_in(client, google, signup):
    signup(username="routy01", email="traveler@gmail.com")

    response = _google_login(client)
    assert response.status_code == 200, response.json()
    data = response.json()
    assert data["status"] == "login"
    assert data["signup_token"] is None

    me = client.get("/users/me", headers=bearer(data["access_token"]))
    assert me.json()["username"] == "routy01"


def test_google_user_cannot_log_in_with_password_guess(client, google, login):
    token = _google_login(client).json()["signup_token"]
    client.post("/auth/google/signup", json=_signup_body(token))
    assert login(username="traveler1", password="").status_code == 401


@pytest.mark.parametrize(
    "claims",
    [
        {"email_verified": False},
        {"aud": "someone-else"},
        {"iss": "https://evil.example.com"},
        {"exp": int(time.time()) - 10},
        {"email": None},
    ],
)
def test_rejects_bad_id_token(client, google, claims):
    google["id_token"] = _id_token(**claims)
    response = _google_login(client)
    assert response.status_code == 400
    assert response.json()["code"] == "GOOGLE_AUTH_FAILED"


@pytest.mark.parametrize(
    "redirect_uri",
    [
        "https://evil.example.com/ko/auth/google/callback",
        "http://localhost:3000/ko/somewhere-else",
        "http://localhost:3000/fr/auth/google/callback",
        "http://localhost:3000/ko/auth/google/callback?next=x",
    ],
)
def test_rejects_unknown_redirect_uri(client, google, redirect_uri):
    response = _google_login(client, redirect_uri)
    assert response.status_code == 400
    assert response.json()["code"] == "GOOGLE_AUTH_FAILED"
    assert google["calls"] == []


def test_signup_rejects_bad_token(client, google):
    response = client.post("/auth/google/signup", json=_signup_body("not-a-token"))
    assert response.status_code == 400
    assert response.json()["code"] == "INVALID_SIGNUP_TOKEN"


def test_access_token_is_not_a_signup_token(client, google, signup, login):
    signup()
    access = login().json()["access_token"]
    response = client.post("/auth/google/signup", json=_signup_body(access))
    assert response.json()["code"] == "INVALID_SIGNUP_TOKEN"


def test_signup_checks_username_and_agreements(client, google, signup):
    signup(username="traveler1", email="other@gmail.com")
    token = _google_login(client).json()["signup_token"]

    taken = client.post("/auth/google/signup", json=_signup_body(token))
    assert taken.json()["code"] == "USERNAME_TAKEN"

    no_consent = client.post(
        "/auth/google/signup",
        json=_signup_body(token, username="traveler2", agreements={"terms": True}),
    )
    assert no_consent.json()["code"] == "CONSENT_REQUIRED"


def test_signup_token_cannot_be_reused(client, google):
    token = _google_login(client).json()["signup_token"]
    assert client.post("/auth/google/signup", json=_signup_body(token)).status_code == 200
    again = client.post("/auth/google/signup", json=_signup_body(token, username="traveler2"))
    assert again.json()["code"] == "EMAIL_TAKEN"
