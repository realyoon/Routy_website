# 후기 사진(올리기·검사·위치 정보 삭제·붙이기·지우기), 취급 매장 수, 노트 lang, 언어 기본값(en) 테스트

import io
from datetime import datetime, timedelta, timezone

import pytest
from PIL import Image

from conftest import DEFAULT_PASSWORD, bearer
from app.database import SessionLocal
from app.models import ReviewPhoto, Store
from app.review_photos import photo_dir, purge_pending_photos

REVIEW = {"rating": 5, "content": "사진과 함께 남기는 스무 글자 넘는 후기입니다"}
GPS_IFD = 0x8825
MAKE = 0x010F
ORIENTATION = 0x0112


def _jpeg_with_location(size=(40, 20), orientation=None) -> bytes:
    image = Image.new("RGB", size, (200, 120, 90))
    exif = Image.Exif()
    exif[MAKE] = "TestPhone"
    if orientation:
        exif[ORIENTATION] = orientation
    gps = exif.get_ifd(GPS_IFD)
    gps[1] = "N"
    gps[2] = (37.0, 33.0, 50.0)
    gps[3] = "E"
    gps[4] = (126.0, 59.0, 6.0)
    out = io.BytesIO()
    image.save(out, "JPEG", exif=exif)
    return out.getvalue()


def _png() -> bytes:
    out = io.BytesIO()
    Image.new("RGBA", (10, 10), (0, 0, 0, 0)).save(out, "PNG")
    return out.getvalue()


@pytest.fixture
def user_headers(client, catalog, signup, login):
    signup()
    return bearer(login().json()["access_token"])


def _upload(client, headers, data: bytes, name="photo.jpg", content_type="image/jpeg"):
    return client.post("/review-photos", headers=headers, files={"file": (name, data, content_type)})


def _files():
    folder = photo_dir()
    return sorted(path.name for path in folder.iterdir()) if folder.exists() else []


# 올리기와 검사
def test_upload_strips_location_and_keeps_orientation(client, user_headers):
    original = _jpeg_with_location(orientation=6)          # 6 = 90도 돌려서 봐야 하는 휴대폰 사진
    assert Image.open(io.BytesIO(original)).getexif().get_ifd(GPS_IFD)

    response = _upload(client, user_headers, original)
    assert response.status_code == 201
    body = response.json()
    assert len(body["id"]) == 32 and body["url"] == f"/review-photos/{body['id']}"
    assert (body["width"], body["height"]) == (20, 40)      # 방향이 픽셀에 반영됨

    served = client.get(body["url"])
    assert served.status_code == 200
    assert served.headers["content-type"] == "image/jpeg"
    saved = Image.open(io.BytesIO(served.content))
    assert len(saved.getexif()) == 0                        # 위치·기기 정보 모두 없음
    assert b"Exif" not in served.content and b"TestPhone" not in served.content


def test_upload_needs_login(client, catalog):
    response = _upload(client, {}, _jpeg_with_location())
    assert response.json()["code"] == "UNAUTHORIZED"


@pytest.mark.parametrize("data, name, content_type", [
    (b"this is not an image", "fake.jpg", "image/jpeg"),
    (b"GIF89a" + b"\x00" * 50, "anim.gif", "image/gif"),
    (b"<svg xmlns='http://www.w3.org/2000/svg'></svg>", "x.svg", "image/svg+xml"),
])
def test_upload_rejects_non_images(client, user_headers, data, name, content_type):
    response = _upload(client, user_headers, data, name, content_type)
    assert response.status_code == 415
    assert response.json()["code"] == "PHOTO_INVALID"
    assert _files() == []


def test_upload_rejects_gif_even_if_real(client, user_headers):
    out = io.BytesIO()
    Image.new("RGB", (5, 5)).save(out, "GIF")
    assert _upload(client, user_headers, out.getvalue(), "a.gif", "image/gif").json()["code"] == "PHOTO_INVALID"


def test_upload_rejects_over_10mb(client, user_headers, monkeypatch):
    import app.review_photos as review_photos
    monkeypatch.setattr(review_photos, "REVIEW_PHOTO_MAX_BYTES", 1000)
    response = _upload(client, user_headers, _jpeg_with_location(size=(400, 400)))
    assert response.status_code == 413
    assert response.json()["code"] == "PHOTO_TOO_LARGE"


def test_upload_rejects_huge_pixel_count(client, user_headers, monkeypatch):
    import app.review_photos as review_photos
    monkeypatch.setattr(review_photos, "REVIEW_PHOTO_MAX_PIXELS", 100)
    assert _upload(client, user_headers, _jpeg_with_location()).json()["code"] == "PHOTO_INVALID"


def test_large_photo_is_resized(client, user_headers, monkeypatch):
    import app.review_photos as review_photos
    monkeypatch.setattr(review_photos, "REVIEW_PHOTO_MAX_SIDE", 16)
    body = _upload(client, user_headers, _jpeg_with_location(size=(64, 32))).json()
    assert (body["width"], body["height"]) == (16, 8)


def test_png_stays_png(client, user_headers):
    body = _upload(client, user_headers, _png(), "a.png", "image/png").json()
    assert client.get(body["url"]).headers["content-type"] == "image/png"


def test_pending_photo_limit(client, user_headers, monkeypatch):
    import app.review_photos as review_photos
    monkeypatch.setattr(review_photos, "REVIEW_PHOTO_MAX_PENDING", 2)
    for _ in range(2):
        assert _upload(client, user_headers, _png()).status_code == 201
    assert _upload(client, user_headers, _png()).json()["code"] == "TOO_MANY_PHOTOS"


# 후기에 붙이기
def _photo_ids(client, headers, count):
    return [_upload(client, headers, _jpeg_with_location()).json()["id"] for _ in range(count)]


def test_review_with_photos(client, user_headers):
    ids = _photo_ids(client, user_headers, 2)
    response = client.post("/products/P0001/reviews", headers=user_headers, json={**REVIEW, "photo_ids": ids[::-1]})
    assert response.status_code == 201
    assert [photo["id"] for photo in response.json()["photos"]] == ids[::-1]   # 보낸 순서대로

    listed = client.get("/products/P0001/reviews").json()["items"][0]
    assert [photo["id"] for photo in listed["photos"]] == ids[::-1]
    # 후기에 붙은 사진은 사진 삭제 API로 지울 수 없다 (후기 수정으로 뺀다)
    assert client.delete(f"/review-photos/{ids[0]}", headers=user_headers).json()["code"] == "PHOTO_NOT_FOUND"


def test_review_photo_count_limit(client, user_headers):
    ids = _photo_ids(client, user_headers, 6)
    response = client.post("/products/P0001/reviews", headers=user_headers, json={**REVIEW, "photo_ids": ids})
    assert response.status_code == 422


def test_cannot_use_someone_elses_photo(client, catalog, signup, login, user_headers):
    other_photo = _photo_ids(client, user_headers, 1)
    signup(username="other01", email="other@gmail.com")
    other = bearer(login(username="other01").json()["access_token"])

    response = client.post("/products/P0001/reviews", headers=other, json={**REVIEW, "photo_ids": other_photo})
    assert response.status_code == 404
    assert response.json()["code"] == "PHOTO_NOT_FOUND"
    # 실패하면 후기도 만들어지지 않는다
    assert client.get("/products/P0001/reviews").json()["total"] == 0


def test_photo_cannot_move_to_another_review(client, user_headers):
    ids = _photo_ids(client, user_headers, 1)
    client.post("/products/P0001/reviews", headers=user_headers, json={**REVIEW, "photo_ids": ids})
    response = client.post("/products/P0002/reviews", headers=user_headers, json={**REVIEW, "photo_ids": ids})
    assert response.json()["code"] == "PHOTO_NOT_FOUND"


def test_update_replaces_photos_and_deletes_removed_files(client, user_headers):
    first, second = _photo_ids(client, user_headers, 2)
    review = client.post("/products/P0001/reviews", headers=user_headers,
                         json={**REVIEW, "photo_ids": [first, second]}).json()
    third = _photo_ids(client, user_headers, 1)[0]

    response = client.patch(f"/reviews/{review['id']}", headers=user_headers, json={"photo_ids": [third, second]})
    assert response.status_code == 200
    assert [photo["id"] for photo in response.json()["photos"]] == [third, second]
    assert client.get(f"/review-photos/{first}").status_code == 404
    assert len(_files()) == 2

    # photo_ids를 안 보내면 사진은 그대로
    response = client.patch(f"/reviews/{review['id']}", headers=user_headers, json={"rating": 3})
    assert [photo["id"] for photo in response.json()["photos"]] == [third, second]

    response = client.patch(f"/reviews/{review['id']}", headers=user_headers, json={"photo_ids": None})
    assert response.status_code == 422


def test_deleting_review_deletes_photos(client, user_headers):
    ids = _photo_ids(client, user_headers, 2)
    review = client.post("/products/P0001/reviews", headers=user_headers, json={**REVIEW, "photo_ids": ids}).json()
    assert len(_files()) == 2

    assert client.delete(f"/reviews/{review['id']}", headers=user_headers).status_code == 200
    assert _files() == []
    with SessionLocal() as db:
        assert db.query(ReviewPhoto).count() == 0


def test_deleting_account_deletes_all_photos(client, user_headers):
    ids = _photo_ids(client, user_headers, 2)
    client.post("/products/P0001/reviews", headers=user_headers, json={**REVIEW, "photo_ids": ids[:1]})
    assert len(_files()) == 2                                 # 1장은 후기에, 1장은 아직 안 붙임

    response = client.request("DELETE", "/users/me", headers=user_headers, json={"password": DEFAULT_PASSWORD})
    assert response.status_code == 200
    assert _files() == []
    with SessionLocal() as db:
        assert db.query(ReviewPhoto).count() == 0


def test_delete_pending_photo(client, user_headers, catalog, signup, login):
    photo_id = _photo_ids(client, user_headers, 1)[0]
    signup(username="other01", email="other@gmail.com")
    other = bearer(login(username="other01").json()["access_token"])
    assert client.delete(f"/review-photos/{photo_id}", headers=other).json()["code"] == "PHOTO_NOT_FOUND"

    assert client.delete(f"/review-photos/{photo_id}", headers=user_headers).status_code == 200
    assert _files() == []


def test_old_pending_photos_are_purged(client, user_headers):
    old, fresh = _photo_ids(client, user_headers, 2)
    with SessionLocal() as db:
        db.get(ReviewPhoto, old).created_at = datetime.now(timezone.utc) - timedelta(hours=25)
        db.commit()
        assert purge_pending_photos(db) == 1
    assert client.get(f"/review-photos/{old}").status_code == 404
    assert client.get(f"/review-photos/{fresh}").status_code == 200


def test_unknown_photo_is_404(client, catalog):
    assert client.get("/review-photos/" + "0" * 32).json()["code"] == "PHOTO_NOT_FOUND"
    assert client.get("/review-photos/../../routy.db").status_code == 404


# 취급 매장 수
def test_store_count(client, stores):
    items = {item["id"]: item for item in client.get("/products", params={"size": 50}).json()["items"]}
    assert items["P0001"]["store_count"] == 2
    assert items["P0002"]["store_count"] == 1
    assert items["P0003"]["store_count"] == 0
    assert client.get("/products/P0001").json()["store_count"] == 2

    with SessionLocal() as db:                                # 폐점한 매장은 세지 않는다
        db.get(Store, "S0003").active = False
        db.commit()
    assert client.get("/products/P0001").json()["store_count"] == 1


# 노트 lang
def test_notes_follow_lang(client, catalog, signup, login):
    signup()                                                  # 계정 언어는 ja
    headers = bearer(login().json()["access_token"])
    saved = client.put("/users/me/notes/P0001", headers=headers, params={"lang": "en"}, json={})
    assert saved.json()["product_name"] == "Cica Toner"

    assert client.get("/users/me/notes", headers=headers).json()[0]["product_name"] == "シカトナー"
    assert client.get("/users/me/notes", headers=headers, params={"lang": "ko"}).json()[0]["product_name"] == "시카 토너"
    assert client.get("/users/me/notes", headers=headers, params={"lang": "zh-TW"}).status_code == 422


# 언어 기본값은 영어
def test_default_language_is_english(client, outbox, catalog):
    from conftest import ALL_REQUIRED_AGREEMENTS, code_in

    assert client.get("/products/P0001").json()["name"] == "Cica Toner"   # 비로그인 + lang 없음

    client.post("/send-verification-email", json={"email": "nolang@gmail.com"})   # lang 없음
    assert outbox[-1]["subject"] == "[Routy] Email verification code"
    client.post("/verify-email", json={"email": "nolang@gmail.com", "code": code_in(outbox[-1])})

    response = client.post("/signup", json={       # language 없이 가입
        "username": "nolang01", "email": "nolang@gmail.com", "password": DEFAULT_PASSWORD,
        "country": "kr", "age_group": "20s", "agreements": ALL_REQUIRED_AGREEMENTS,
    })
    assert response.status_code == 200, response.json()
    assert response.json()["user"]["language"] == "en"
