# 제품 가져오기·목록·상세, 노트, 후기 테스트

import pytest

from conftest import _product, bearer
from app.database import SessionLocal
from app.ingredients import split_ingredients
from app.product_import import import_catalog

def _ids(response):
    return [item["id"] for item in response.json()["items"]]


def _user_token(signup, login, **fields):
    signup(**fields)
    return login().json()["access_token"]


# 가져오기
def test_import_report(catalog):
    assert catalog["ingredients"] == 6
    assert catalog["products"] == 4
    assert catalog["errors"] == []
    assert catalog["unknown_ingredients"] == [("1,2-헥산다이올", 1)]


def test_import_rejects_bad_rows(client):
    with SessionLocal() as db:
        report = import_catalog(
            db,
            [(3, {"ingredient_id": "I0001", "name_ko": "정제수", "avoid_code": "nope"})],
            [
                (4, _product("P0001", "토너", "정제수", category="unknown")),
                (5, {"product_id": "P0002", "brand": "B"}),
                (6, _product("P0003", "토너", "정제수")),
                (7, _product("P0003", "중복", "정제수")),
            ],
        )
    assert report["products"] == 1
    assert len(report["errors"]) == 4


def test_import_twice_updates_instead_of_duplicating(client, catalog):
    changed = [_product("P0001", "시카 토너 리뉴얼", "정제수, 향료")]
    with SessionLocal() as db:
        import_catalog(db, [], list(enumerate(changed, 4)))
    response = client.get("/products", params={"q": "리뉴얼"})
    assert _ids(response) == ["P0001"]
    assert client.get("/products").json()["total"] == 4


# 목록
def test_list_without_login(client, catalog):
    response = client.get("/products")
    assert response.status_code == 200
    assert response.json()["total"] == 4
    assert response.json()["items"][0]["review_count"] == 0


def test_filter_by_category_skin_type_and_search(client, catalog):
    assert _ids(client.get("/products", params={"category": "cream"})) == ["P0004"]
    oily = _ids(client.get("/products", params={"skin_type": "OILY"}))
    assert "P0003" in oily and "P0001" not in oily    # 권장 피부타입이 없는 제품은 모두에게 보임
    assert _ids(client.get("/products", params={"q": "cica"})) == ["P0001"]


def test_avoid_code_excludes_products(client, catalog):
    ids = _ids(client.get("/products", params={"avoid": "fragrance"}))
    assert "P0002" not in ids and "P0001" in ids


def test_typed_ingredient_matches_exact_name_only(client, catalog):
    # '에탄올'을 직접 입력하면 변성알코올(=에탄올) 제품은 빠지고, 페녹시에탄올 제품은 남는다
    ids = _ids(client.get("/products", params={"avoid": "에탄올"}))
    assert "P0003" not in ids
    assert "P0001" in ids


def test_warning_instead_of_excluding(client, catalog):
    response = client.get("/products", params={"avoid": "fragrance", "exclude_avoided": False})
    items = {item["id"]: item for item in response.json()["items"]}
    assert items["P0002"]["contains_avoided"] == ["fragrance"]
    assert items["P0001"]["contains_avoided"] == []


def test_my_profile_avoided_ingredients_are_applied(client, catalog, signup, login):
    token = _user_token(signup, login, avoided_ingredients=["ethanol"])
    ids = _ids(client.get("/products", headers=bearer(token)))
    assert "P0003" not in ids

    ids = _ids(client.get("/products", headers=bearer(token), params={"use_my_profile": False}))
    assert "P0003" in ids


def test_sensitive_user_sees_low_irritation_first(client, catalog, signup, login):
    token = _user_token(signup, login, sensitivity="OFTEN")
    ids = _ids(client.get("/products", headers=bearer(token)))
    assert ids[0] == "P0001"       # 진정 성분, 자극 0
    assert ids[-1] == "P0002"      # 향료(자극 2)


def test_price_sort_and_paging(client, catalog):
    response = client.get("/products", params={"sort": "price_asc", "size": 2, "page": 2})
    assert _ids(response) == ["P0001", "P0004"]
    assert response.json()["total"] == 4


def test_name_follows_language(client, catalog):
    items = {item["id"]: item for item in client.get("/products", params={"lang": "ja"}).json()["items"]}
    assert items["P0001"]["name"] == "シカトナー"
    assert items["P0002"]["name"] == "Scent Toner"     # 일본어 이름이 없으면 영어
    assert items["P0003"]["name"] == "상쾌 토너"        # 영어도 없으면 한국어


# 상세
def test_product_detail_marks_ingredients(client, catalog, signup, login):
    token = _user_token(signup, login, avoided_ingredients=["fragrance"])
    response = client.get("/products/P0002", headers=bearer(token), params={"lang": "ja"})
    body = response.json()

    assert response.status_code == 200
    assert body["contains_avoided"] == ["fragrance"]
    fragrance = next(item for item in body["ingredients"] if item["name"] == "향료")
    assert fragrance["avoided"] is True
    assert fragrance["display_name"] == "香料"
    assert fragrance["irritation"] == 2
    assert body["my_note_status"] is None


def test_unknown_product(client, catalog):
    response = client.get("/products/P9999")
    assert response.status_code == 404
    assert response.json()["code"] == "PRODUCT_NOT_FOUND"


# 노트
def test_note_save_change_and_delete(client, catalog, signup, login):
    token = _user_token(signup, login)
    headers = bearer(token)

    response = client.put("/users/me/notes/P0001", headers=headers, json={"memo": "명동에서 사기"})
    assert response.status_code == 200
    assert response.json()["status"] == "INTERESTED"
    assert response.json()["product_name"] == "シカトナー"   # 가입 언어(일본어)

    response = client.put("/users/me/notes/P0001", headers=headers, json={"status": "PURCHASED"})
    assert response.json()["status"] == "PURCHASED"
    assert response.json()["memo"] == "명동에서 사기"         # memo를 안 보내면 유지

    response = client.put("/users/me/notes/P0001", headers=headers, json={"memo": "2개 구매"})
    assert response.json()["status"] == "PURCHASED"          # status를 안 보내면 유지

    client.put("/users/me/notes/P0004", headers=headers, json={})
    assert len(client.get("/users/me/notes", headers=headers).json()) == 2
    purchased = client.get("/users/me/notes", headers=headers, params={"status": "PURCHASED"}).json()
    assert [note["product_id"] for note in purchased] == ["P0001"]

    assert client.get("/products/P0001", headers=headers).json()["my_note_status"] == "PURCHASED"

    assert client.delete("/users/me/notes/P0004", headers=headers).status_code == 200
    assert client.delete("/users/me/notes/P0004", headers=headers).json()["code"] == "NOTE_NOT_FOUND"


def test_note_needs_login_and_real_product(client, catalog, signup, login):
    assert client.get("/users/me/notes").json()["code"] == "UNAUTHORIZED"
    token = _user_token(signup, login)
    response = client.put("/users/me/notes/P9999", headers=bearer(token), json={})
    assert response.json()["code"] == "PRODUCT_NOT_FOUND"


# 후기
REVIEW = {"rating": 5, "content": "순하고 촉촉해서 아침저녁으로 매일 쓰고 있어요"}


def _purchase(client, headers, product_id="P0001", status="PURCHASED"):
    client.put(f"/users/me/notes/{product_id}", headers=headers, json={"status": status})


def test_anyone_logged_in_can_review_and_verified_follows_note(client, catalog, signup, login):
    assert client.post("/products/P0001/reviews", json=REVIEW).json()["code"] == "UNAUTHORIZED"
    headers = bearer(_user_token(signup, login))

    # 노트 없이도 쓸 수 있다 (구매 조건 없음). 이때는 verified 배지가 없다
    response = client.post("/products/P0001/reviews", headers=headers, json=REVIEW)
    assert response.status_code == 201
    body = response.json()
    assert body["author"] == "rou***"
    assert body["verified"] is False
    assert body["photos"] == []
    assert body["country"] == "jp" and body["language"] == "ja"
    assert body["is_mine"] is True

    # 노트를 '관심'으로 두면 그대로 false, '구매함' 이상이면 true (지금 노트 상태 기준)
    _purchase(client, headers, status="INTERESTED")
    assert client.get("/products/P0001/reviews").json()["items"][0]["verified"] is False
    for status in ("PURCHASED", "USING", "FINISHED"):
        _purchase(client, headers, status=status)
        assert client.get("/products/P0001/reviews").json()["items"][0]["verified"] is True
    assert client.get("/users/me/reviews", headers=headers).json()[0]["verified"] is True

    _purchase(client, headers, status="INTERESTED")
    assert client.get("/products/P0001/reviews").json()["items"][0]["verified"] is False


@pytest.mark.parametrize("username, masked", [
    ("qwer", "qw***"), ("abcde", "ab***"), ("routy01", "rou***"), ("taiwan01", "taiw***"),
    ("rankcheck01", "rank***"), ("abcdefghijklmnopqrst", "abcd***"),
])
def test_mask_username(username, masked):
    from app.catalog import mask_username
    assert mask_username(username) == masked


def test_old_review_authors_are_refreshed(client, catalog, signup, login):
    from app.catalog import refresh_review_authors
    from app.models import Review

    headers = bearer(_user_token(signup, login))
    client.post("/products/P0001/reviews", headers=headers, json=REVIEW)
    with SessionLocal() as db:
        db.query(Review).update({"author_name": "ro***01"})   # 예전 규칙으로 저장된 이름
        db.commit()
        assert refresh_review_authors(db) == 1
        db.commit()
    assert client.get("/products/P0001/reviews").json()["items"][0]["author"] == "rou***"


def test_one_review_per_product(client, catalog, signup, login):
    headers = bearer(_user_token(signup, login))
    _purchase(client, headers)
    client.post("/products/P0001/reviews", headers=headers, json=REVIEW)
    response = client.post("/products/P0001/reviews", headers=headers, json=REVIEW)
    assert response.status_code == 409
    assert response.json()["code"] == "REVIEW_ALREADY_EXISTS"


@pytest.mark.parametrize("body", [{"rating": 0, "content": "스무 글자 이상이 되도록 길게 쓴 후기 내용"},
                                  {"rating": 6, "content": "스무 글자 이상이 되도록 길게 쓴 후기 내용"},
                                  {"rating": 3, "content": "짧음"},
                                  {"rating": 3, "content": "열아홉 글자짜리 후기 내용이에요!"[:19]},
                                  {"rating": 3, "content": "가" * 1001}])
def test_review_input_rules(client, catalog, signup, login, body):
    headers = bearer(_user_token(signup, login))
    _purchase(client, headers)
    response = client.post("/products/P0001/reviews", headers=headers, json=body)
    assert response.status_code == 422


def test_review_list_filters_and_summary(client, catalog, signup, login):
    signup(username="japan01", email="jp@gmail.com", country="jp", language="ja", skin_type="DRY")
    signup(username="taiwan01", email="tw@gmail.com", country="tw", language="zh-CN", skin_type="OILY")
    for username, rating in (("japan01", 5), ("taiwan01", 2)):
        headers = bearer(login(username=username).json()["access_token"])
        _purchase(client, headers)
        response = client.post("/products/P0001/reviews", headers=headers,
                               json={"rating": rating, "content": "스무 글자 이상이 되도록 길게 쓴 후기 내용입니다"})
        assert response.status_code == 201

    body = client.get("/products/P0001/reviews").json()
    assert body["total"] == 2
    assert body["summary"]["average"] == 3.5
    assert body["summary"]["distribution"]["5"] == 1
    assert body["items"][0]["is_mine"] is False

    tw = client.get("/products/P0001/reviews", params={"country": "tw"}).json()
    assert [item["author"] for item in tw["items"]] == ["taiw***"]
    assert client.get("/products/P0001/reviews", params={"skin_type": "DRY"}).json()["summary"]["average"] == 5.0
    assert client.get("/products/P0001/reviews", params={"language": "zh-CN"}).json()["total"] == 1

    low = client.get("/products/P0001/reviews", params={"sort": "rating_low"}).json()
    assert low["items"][0]["rating"] == 2

    item = client.get("/products", params={"q": "시카"}).json()["items"][0]
    assert item["rating_average"] == 3.5 and item["review_count"] == 2


def test_update_and_delete_own_review_only(client, catalog, signup, login):
    signup(username="owner01", email="owner@gmail.com")
    signup(username="other01", email="other@gmail.com")
    owner = bearer(login(username="owner01").json()["access_token"])
    other = bearer(login(username="other01").json()["access_token"])
    _purchase(client, owner)
    review_id = client.post("/products/P0001/reviews", headers=owner, json=REVIEW).json()["id"]

    assert client.patch(f"/reviews/{review_id}", headers=other, json={"rating": 1}).json()["code"] == "REVIEW_NOT_FOUND"
    assert client.delete(f"/reviews/{review_id}", headers=other).json()["code"] == "REVIEW_NOT_FOUND"

    response = client.patch(f"/reviews/{review_id}", headers=owner, json={"rating": 3})
    assert response.json()["rating"] == 3
    assert response.json()["content"] == REVIEW["content"]
    assert client.patch(f"/reviews/{review_id}", headers=owner, json={"content": None}).status_code == 422

    assert len(client.get("/users/me/reviews", headers=owner).json()) == 1
    assert client.get("/users/me/notes", headers=owner).json()[0]["has_review"] is True

    assert client.delete(f"/reviews/{review_id}", headers=owner).status_code == 200
    assert client.get("/products/P0001/reviews").json()["total"] == 0


def test_delete_account_removes_notes_and_reviews(client, catalog, signup, login):
    headers = bearer(_user_token(signup, login))
    _purchase(client, headers)
    client.post("/products/P0001/reviews", headers=headers, json=REVIEW)

    response = client.request("DELETE", "/users/me", headers=headers, json={"password": "Abcd1234!"})
    assert response.status_code == 200
    assert client.get("/products/P0001/reviews").json()["total"] == 0


@pytest.mark.parametrize("text, expected", [
    ("정제수, 글리세린, 1,2-헥산다이올", ["정제수", "글리세린", "1,2-헥산다이올"]),
    ("정제수,글리세린,1,2-헥산다이올", ["정제수", "글리세린", "1,2-헥산다이올"]),
    ("정제수，글리세린\n향료,", ["정제수", "글리세린", "향료"]),
    ("CI 77491,CI 77492", ["CI 77491", "CI 77492"]),
])
def test_split_ingredients(text, expected):
    assert split_ingredients(text) == expected
