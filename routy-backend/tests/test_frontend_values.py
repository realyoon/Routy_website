# 프론트와 맞춘 값(국가/지역·언어·나이대·피부타입·민감도)과 비밀번호 규칙 테스트

import pytest

from conftest import ALL_REQUIRED_AGREEMENTS, DEFAULT_PASSWORD, bearer, code_in


def _verified_signup_body(client, outbox, email="user1@gmail.com", **fields):
    client.post("/send-verification-email", json={"email": email})
    client.post("/verify-email", json={"email": email, "code": code_in(outbox[-1])})
    return {
        "username": "routy01",
        "email": email,
        "password": DEFAULT_PASSWORD,
        "country": "jp",
        "language": "ja",
        "age_group": "20s",
        "agreements": ALL_REQUIRED_AGREEMENTS,
        **fields,
    }


def test_frontend_codes_are_accepted(signup):
    user = signup(language="zh-CN", age_group="50plus", skin_type="OILY")
    assert user["language"] == "zh-CN"
    assert user["age_group"] == "50plus"
    assert user["skin_type"] == "OILY"


@pytest.mark.parametrize(
    "field, value",
    [
        ("country", "JP"),
        ("country", "hk"),
        ("country", "Taiwan"),
        ("language", "zh"),
        ("language", "tw"),
        ("language", "zh-TW"),
        ("age_group", "10s"),
        ("age_group", "50s+"),
        ("skin_type", "dry"),
        ("sensitivity", "true"),
        ("sensitivity", "often"),
    ],
)
def test_old_codes_are_rejected(client, outbox, field, value):
    body = _verified_signup_body(client, outbox, **{field: value})
    response = client.post("/signup", json=body)

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == field


@pytest.mark.parametrize("password", ["abcd1234", "Abcd!@#$", "12345678!", "abcd 123!", "Ab1!"])
def test_password_needs_letter_digit_and_symbol(client, outbox, password):
    body = _verified_signup_body(client, outbox, password=password)
    response = client.post("/signup", json=body)

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "password"


@pytest.mark.parametrize("password", ["abcd123!", "ROUTY2026!"])
def test_uppercase_is_optional(signup, password):
    assert signup(password=password)["username"] == "routy01"


def test_simplified_chinese_email(client, outbox):
    client.post("/send-verification-email", json={"email": "user1@gmail.com", "lang": "zh-CN"})
    assert outbox[-1]["subject"] == "[Routy] 邮箱验证码"


def test_old_chinese_code_is_rejected(client):
    response = client.post("/send-verification-email", json={"email": "user1@gmail.com", "lang": "zh"})
    assert response.status_code == 422


def test_traditional_chinese_is_rejected(client):
    response = client.post("/send-verification-email", json={"email": "user1@gmail.com", "lang": "zh-TW"})
    assert response.status_code == 422


def test_country_and_language_are_separate(signup):
    user = signup(country="tw", language="ja")
    assert user["country"] == "tw"
    assert user["language"] == "ja"


def test_country_is_required(client, outbox):
    body = _verified_signup_body(client, outbox)
    del body["country"]
    response = client.post("/signup", json=body)

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "country"


def test_country_can_be_changed_but_not_emptied(client, signup, login):
    signup()
    headers = bearer(login().json()["access_token"])

    response = client.patch("/users/me", headers=headers, json={"country": "us"})
    assert response.status_code == 200
    assert response.json()["country"] == "us"
    assert response.json()["language"] == "ja"

    response = client.patch("/users/me", headers=headers, json={"country": None})
    assert response.status_code == 422


def test_old_db_gets_country_column(tmp_path, monkeypatch):
    import sqlite3
    from sqlalchemy import create_engine
    import app.database as database

    db_file = tmp_path / "old.db"
    with sqlite3.connect(db_file) as conn:
        conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, language VARCHAR(10))")
        conn.execute("INSERT INTO users (language) VALUES ('ja')")
        conn.execute("CREATE TABLE stores (id VARCHAR(20) PRIMARY KEY)")
        conn.execute("INSERT INTO stores (id) VALUES ('S0001')")
        conn.execute("CREATE TABLE store_products (id INTEGER PRIMARY KEY)")
        conn.execute("INSERT INTO store_products (id) VALUES (1)")

    monkeypatch.setattr(database, "engine", create_engine(f"sqlite:///{db_file}"))
    database.add_missing_columns()
    database.add_missing_columns()          # 두 번 실행해도 안전

    with sqlite3.connect(db_file) as conn:
        assert conn.execute("SELECT country, language FROM users").fetchone() == ("other", "ja")
        assert conn.execute("SELECT active FROM stores").fetchone() == (1,)        # 기존 매장은 운영 중
        assert conn.execute("SELECT active FROM store_products").fetchone() == (1,)


def test_old_codes_in_db_are_converted(tmp_path, monkeypatch):
    import json
    import sqlite3
    from sqlalchemy import create_engine
    import app.database as database

    db_file = tmp_path / "old_codes.db"
    with sqlite3.connect(db_file) as conn:
        conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, country VARCHAR(10), language VARCHAR(10))")
        conn.executemany("INSERT INTO users (country, language) VALUES (?, ?)",
                         [("JP", "ja"), ("HK", "zh-TW"), ("OTHER", "en"), ("kr", "ko")])
        conn.execute("CREATE TABLE reviews (id INTEGER PRIMARY KEY, country VARCHAR(10), language VARCHAR(10))")
        conn.execute("INSERT INTO reviews (country, language) VALUES ('TW', 'zh-TW')")
        conn.execute("CREATE TABLE link_clicks (id INTEGER PRIMARY KEY, country VARCHAR(10), language VARCHAR(10))")
        conn.execute("INSERT INTO link_clicks (country, language) VALUES (NULL, NULL)")
        conn.execute("CREATE TABLE stores (id VARCHAR(20) PRIMARY KEY, languages_supported JSON)")
        conn.execute("INSERT INTO stores VALUES ('S0001', ?)", (json.dumps(["ja", "zh-CN", "zh-TW"]),))
        conn.execute("INSERT INTO stores VALUES ('S0002', ?)", (json.dumps(["zh-TW"]),))

    monkeypatch.setattr(database, "engine", create_engine(f"sqlite:///{db_file}"))
    database.normalize_codes()
    database.normalize_codes()              # 두 번 실행해도 안전

    with sqlite3.connect(db_file) as conn:
        assert conn.execute("SELECT country, language FROM users ORDER BY id").fetchall() == [
            ("jp", "ja"), ("other", "zh-CN"), ("other", "en"), ("kr", "ko"),
        ]
        assert conn.execute("SELECT country, language FROM reviews").fetchone() == ("tw", "zh-CN")
        assert conn.execute("SELECT country, language FROM link_clicks").fetchone() == (None, None)
        stores = dict(conn.execute("SELECT id, languages_supported FROM stores").fetchall())
        assert json.loads(stores["S0001"]) == ["ja", "zh-CN"]
        assert json.loads(stores["S0002"]) == ["zh-CN"]
