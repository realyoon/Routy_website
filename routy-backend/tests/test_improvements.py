# 2차 보완 테스트: 가입 후 바로 로그인, 메일 발송 실패, 이메일 변경, 모든 기기 로그아웃, 쉬운 비밀번호 차단

from conftest import ALL_REQUIRED_AGREEMENTS, DEFAULT_PASSWORD, bearer, code_in
from app.routers import auth as auth_router
from app.routers import users as users_router


def _verified_signup_body(client, outbox, email="user1@gmail.com", **fields):
    client.post("/send-verification-email", json={"email": email})
    client.post("/verify-email", json={"email": email, "code": code_in(outbox[-1])})
    return {
        "username": "routy01",
        "email": email,
        "password": DEFAULT_PASSWORD,
        "country": "JP",
        "language": "ja",
        "age_group": "20s",
        "agreements": ALL_REQUIRED_AGREEMENTS,
        **fields,
    }


def test_signup_returns_login_token(client, outbox):
    response = client.post("/signup", json=_verified_signup_body(client, outbox))
    body = response.json()

    assert response.status_code == 200
    assert body["user"]["username"] == "routy01"
    assert body["expires_in"] == 24 * 60 * 60
    assert client.get("/users/me", headers=bearer(body["access_token"])).status_code == 200


def test_email_send_failure_is_reported(client, outbox, monkeypatch):
    working_sender = auth_router.send_email
    monkeypatch.setattr(auth_router, "send_email", lambda *args: False)

    response = client.post("/send-verification-email", json={"email": "user1@gmail.com"})
    assert response.status_code == 503
    assert response.json()["code"] == "EMAIL_SEND_FAILED"

    monkeypatch.setattr(auth_router, "send_email", working_sender)
    response = client.post("/send-verification-email", json={"email": "user1@gmail.com"})
    assert response.status_code == 200


def test_find_username_send_failure_is_reported(client, signup, monkeypatch):
    signup()
    monkeypatch.setattr(auth_router, "send_email", lambda *args: False)

    response = client.post("/find-username", json={"email": "user1@gmail.com"})
    assert response.json()["code"] == "EMAIL_SEND_FAILED"


def test_change_email(client, outbox, signup, login):
    signup()
    token = login().json()["access_token"]

    response = client.post(
        "/users/me/email/send-code",
        headers=bearer(token),
        json={"new_email": "new@gmail.com", "lang": "en"},
    )
    assert response.status_code == 200
    assert outbox[-1]["to"] == "new@gmail.com"
    assert outbox[-1]["subject"] == "[Routy] Email change code"

    response = client.put(
        "/users/me/email",
        headers=bearer(token),
        json={"new_email": "new@gmail.com", "code": code_in(outbox[-1]), "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200
    assert response.json()["email"] == "new@gmail.com"
    new_token = response.json()["access_token"]

    # 예전 이메일로 변경 알림 (새 이메일은 가려서 표시, 가입 언어=일본어)
    notice = outbox[-1]
    assert notice["to"] == "user1@gmail.com"
    assert notice["subject"] == "[Routy] アカウントのメールアドレスが変更されました"
    assert "ne*@gmail.com" in notice["body"]
    assert "new@gmail.com" not in notice["body"]

    # 다른 기기(예전 토큰)는 로그아웃, 새 토큰은 사용 가능
    assert client.get("/users/me", headers=bearer(token)).json()["code"] == "INVALID_TOKEN"
    assert client.get("/users/me", headers=bearer(new_token)).json()["email"] == "new@gmail.com"

    response = client.post("/find-username", json={"email": "new@gmail.com"})
    assert response.status_code == 200


def test_change_email_rejects_taken_and_same_email(client, signup, login):
    signup(username="first01", email="first@gmail.com")
    signup(username="second01", email="second@gmail.com")
    token = login(username="second01").json()["access_token"]

    response = client.post("/users/me/email/send-code", headers=bearer(token), json={"new_email": "first@gmail.com"})
    assert response.json()["code"] == "EMAIL_TAKEN"

    response = client.post("/users/me/email/send-code", headers=bearer(token), json={"new_email": "second@gmail.com"})
    assert response.json()["code"] == "SAME_AS_CURRENT_EMAIL"


def test_change_email_needs_correct_password(client, outbox, signup, login):
    signup()
    token = login().json()["access_token"]
    client.post("/users/me/email/send-code", headers=bearer(token), json={"new_email": "new@gmail.com"})

    response = client.put(
        "/users/me/email",
        headers=bearer(token),
        json={"new_email": "new@gmail.com", "code": code_in(outbox[-1]), "password": "wrong1234!"},
    )
    assert response.json()["code"] == "WRONG_CURRENT_PASSWORD"


def test_logout_all_revokes_every_token(client, signup, login):
    signup()
    first = login().json()["access_token"]
    second = login().json()["access_token"]

    response = client.post("/users/me/logout-all", headers=bearer(first))
    assert response.status_code == 200

    assert client.get("/users/me", headers=bearer(first)).json()["code"] == "INVALID_TOKEN"
    assert client.get("/users/me", headers=bearer(second)).json()["code"] == "INVALID_TOKEN"
    assert login().status_code == 200


def test_common_password_is_rejected(client, outbox):
    body = _verified_signup_body(client, outbox, password="Qwer1234!")
    response = client.post("/signup", json=body)

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "password"


def test_password_cannot_contain_username(client, outbox):
    body = _verified_signup_body(client, outbox, password="xRouty01!")
    response = client.post("/signup", json=body)

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "password"


def test_email_change_code_is_bound_to_user(client, outbox, signup, login, use_ip):
    signup(username="first01", email="first@gmail.com")
    signup(username="second01", email="second@gmail.com")
    first = bearer(login("first01").json()["access_token"])
    second = bearer(login("second01").json()["access_token"])

    client.post("/users/me/email/send-code", headers=first, json={"new_email": "new@gmail.com"})
    first_code = code_in(outbox[-1])

    # 다른 계정이 같은 새 이메일로 요청해도 첫 번째 사용자의 코드는 그대로 (쿨다운에도 안 걸림)
    use_ip("10.0.0.2")
    response = client.post("/users/me/email/send-code", headers=second, json={"new_email": "new@gmail.com"})
    assert response.status_code == 200
    second_code = code_in(outbox[-1])

    # 남의 코드로는 바꿀 수 없다
    if second_code != first_code:
        response = client.put(
            "/users/me/email",
            headers=second,
            json={"new_email": "new@gmail.com", "code": first_code, "password": DEFAULT_PASSWORD},
        )
        assert response.json()["code"] == "CODE_MISMATCH"

    response = client.put(
        "/users/me/email",
        headers=first,
        json={"new_email": "new@gmail.com", "code": first_code, "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200

    # 먼저 바꾼 사람이 이메일을 가져가면, 나머지는 EMAIL_TAKEN
    response = client.put(
        "/users/me/email",
        headers=second,
        json={"new_email": "new@gmail.com", "code": second_code, "password": DEFAULT_PASSWORD},
    )
    assert response.json()["code"] == "EMAIL_TAKEN"


def test_email_change_still_works_when_notice_fails(client, outbox, signup, login, monkeypatch):
    signup()
    token = login().json()["access_token"]
    client.post("/users/me/email/send-code", headers=bearer(token), json={"new_email": "new@gmail.com"})
    code = code_in(outbox[-1])

    monkeypatch.setattr(users_router, "send_email", lambda *args: False)
    response = client.put(
        "/users/me/email",
        headers=bearer(token),
        json={"new_email": "new@gmail.com", "code": code, "password": DEFAULT_PASSWORD},
    )
    assert response.status_code == 200
    assert response.json()["email"] == "new@gmail.com"
