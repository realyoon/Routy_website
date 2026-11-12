/**
 * 화면에서 쓰는 코드 값들. 실제 문구는 messages/*.json 에만 있고
 * 여기에는 문구를 두지 않는다.
 */

export type CountryCode = 'jp' | 'kr' | 'cn' | 'tw' | 'us' | 'other';
export type AgeBandCode = 'teens' | '20s' | '30s' | '40s' | '50plus';
export type SkinTypeCode = 'DRY' | 'OILY' | 'COMBINATION' | 'NORMAL';
export type AllergenCode = 'fragrance' | 'essentialOil' | 'paraben' | 'ethanol' | 'silicone';

export const COUNTRY_CODES: CountryCode[] = ['jp', 'kr', 'cn', 'tw', 'us', 'other'];
export const AGE_BAND_CODES: AgeBandCode[] = ['teens', '20s', '30s', '40s', '50plus'];
export const SKIN_TYPE_CODES: SkinTypeCode[] = ['DRY', 'OILY', 'COMBINATION', 'NORMAL'];
export const ALLERGEN_CODES: AllergenCode[] = [
  'fragrance',
  'essentialOil',
  'paraben',
  'ethanol',
  'silicone',
];

export const DEFAULT_COUNTRY: CountryCode = 'jp';

/** zod 스키마가 message 로 내보내는 키. 실제 문구는 auth.errors 에서 찾는다. */
export type AuthErrorKey =
  | 'emailRequired'
  | 'emailInvalid'
  | 'userIdRequired'
  | 'userIdRule'
  | 'invalidCredentials'
  | 'passwordRequired'
  | 'passwordTooShort'
  | 'passwordNeedsLetterAndDigit'
  | 'countryRequired'
  | 'ageBandRequired'
  | 'customTooShort'
  | 'customTooLong'
  | 'customDuplicate'
  | 'customTooMany'
  | 'passwordRule';
