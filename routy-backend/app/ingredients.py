# 성분 처리: 전성분 나누기, 성분사전으로 이름 맞추기, 제품 성분 분석, 피하고 싶은 성분 찾기.
# 이름은 띄어쓰기·대소문자를 무시하고 "완전히 같은 이름"만 같은 성분으로 본다
# (글자 포함 검색을 하면 '페녹시에탄올'이 '에탄올'로 잘못 걸리기 때문).

import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Ingredient, Product

# 가입 화면 '피하고 싶은 성분' 버튼 값 (성분사전 avoid_code와 연결)
AVOID_CODES = ("fragrance", "essentialOil", "paraben", "ethanol", "silicone")

# 민감도별 자극 점수 가중치 (추천순 정렬에 사용)
SENSITIVITY_WEIGHT = {"NONE": 0, "SOMETIMES": 1, "OFTEN": 2}


def ingredient_key(name: str) -> str:
    return re.sub(r"\s+", "", name).lower()


# 전성분 원문 → 성분 목록. 쉼표(띄어쓰기 유무 무관, 전각 '，' 포함)나 줄바꿈으로 나눈다.
# 숫자 사이 쉼표는 성분명의 일부라 나누지 않는다 ('1,2-헥산다이올')
INGREDIENT_SEPARATOR = re.compile(r"\n|(?<!\d)[,，]|[,，](?!\d)")


def split_ingredients(text: str | None) -> list[str]:
    if not text:
        return []
    parts = INGREDIENT_SEPARATOR.split(text.strip())
    return [part.strip() for part in parts if part.strip()]


# 성분사전 색인: 한국어명·INCI명·다른 표기 → 성분
class IngredientIndex:
    def __init__(self, ingredients: list[Ingredient]):
        self._by_key: dict[str, Ingredient] = {}
        for ingredient in ingredients:
            names = [ingredient.name_ko, ingredient.inci_name, *(ingredient.aliases or [])]
            for name in names:
                if name and name.strip():
                    self._by_key.setdefault(ingredient_key(name), ingredient)

    @classmethod
    def load(cls, db: Session) -> "IngredientIndex":
        return cls(list(db.scalars(select(Ingredient))))

    def resolve(self, name: str) -> Ingredient | None:
        return self._by_key.get(ingredient_key(name))

    # 성분 이름을 대표 키로 바꾼다 (사전에 있으면 한국어 표준명 기준)
    def canonical_key(self, name: str) -> str:
        ingredient = self.resolve(name)
        return ingredient_key(ingredient.name_ko) if ingredient else ingredient_key(name)


# 제품 성분 분석 결과를 Product에 채운다. 사전에 없는 성분 이름 목록을 돌려준다
def analyze_product(product: Product, index: IngredientIndex) -> list[str]:
    keys, avoid_codes, unknown = [], set(), []
    irritation = soothing = 0
    for name in split_ingredients(product.full_ingredients):
        ingredient = index.resolve(name)
        if ingredient is None:
            unknown.append(name)
            keys.append(ingredient_key(name))
            continue
        keys.append(ingredient_key(ingredient.name_ko))
        if ingredient.avoid_code:
            avoid_codes.add(ingredient.avoid_code)
        irritation += ingredient.irritation or 0
        soothing += 1 if ingredient.soothing else 0

    product.ingredient_keys = list(dict.fromkeys(keys))
    product.avoid_codes = sorted(avoid_codes)
    product.irritation_score = irritation
    product.soothing_count = soothing
    return unknown


# 사용자가 고른 '피하고 싶은 성분' → (버튼 코드 묶음, 직접 입력한 성분 키 묶음)
def avoid_terms(items: list[str], index: IngredientIndex) -> tuple[set[str], set[str]]:
    codes, keys = set(), set()
    for item in items:
        if not item or not item.strip():
            continue
        if item in AVOID_CODES:
            codes.add(item)
        else:
            keys.add(index.canonical_key(item))
    return codes, keys


# 제품에 들어 있는 '피하고 싶은 성분' (버튼 코드 또는 직접 입력한 성분 이름)
def matched_avoided(product: Product, codes: set[str], keys: set[str], labels: dict[str, str]) -> list[str]:
    matched = [code for code in sorted(codes) if code in (product.avoid_codes or [])]
    product_keys = set(product.ingredient_keys or [])
    matched += [labels.get(key, key) for key in sorted(keys) if key in product_keys]
    return matched
