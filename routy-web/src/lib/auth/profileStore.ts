/**
 * 가입할 때 입력한 아이디·국가·나이대를 이 브라우저(localStorage)에 이메일별로 남겨 둔다.
 *
 * 계정 DB 가 없어서 서버는 이 값을 기억하지 못한다. 로그인 토큰에도 담지만, 로그인 화면으로 다시
 * 로그인하면 토큰에는 이메일만 들어 있다. 그때 내 정보 화면이 이 기록으로 빈칸을 채운다.
 * 다른 기기·브라우저에서는 보이지 않는다(계정 DB 가 생기면 이 파일은 지운다).
 */

const PROFILES_KEY = 'routy.profiles';
const SIGNUP_DRAFT_KEY = 'routy.draftSignup';

export interface SavedProfile {
  userId: string | null;
  /** 국가 코드 (소문자, 예: jp) */
  countryCode: string | null;
  /** 나이대 코드 (예: 20s) */
  ageBand: string | null;
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

function readAll(): Record<string, SavedProfile> {
  try {
    const data = JSON.parse(window.localStorage.getItem(PROFILES_KEY) ?? '{}') as unknown;
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, SavedProfile>) : {};
  } catch {
    return {};
  }
}

/** 가입을 마친 직후 부른다. 같은 이메일로 다시 가입하면 덮어쓴다. */
export function saveSignupProfile(email: string, profile: SavedProfile): void {
  try {
    const all = readAll();
    all[email.trim().toLowerCase()] = {
      userId: text(profile.userId),
      countryCode: text(profile.countryCode)?.toLowerCase() ?? null,
      ageBand: text(profile.ageBand),
    };
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(all));
  } catch {
    // 저장이 막혀도(사생활 보호 모드 등) 가입은 계속된다.
  }
}

/**
 * 이 이메일로 가입할 때 입력한 값. 없으면 이번 탭의 가입 기록(routy.draftSignup)에서 찾는다.
 * 그것도 없으면 null.
 */
export function readSignupProfile(email: string | null): SavedProfile | null {
  if (email) {
    const saved = readAll()[email.trim().toLowerCase()];
    if (saved) return saved;
  }
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(SIGNUP_DRAFT_KEY) ?? 'null') as Record<string, unknown> | null;
    if (!draft) return null;
    // 다른 사람의 가입 기록이면 쓰지 않는다.
    if (email && text(draft.email) && text(draft.email)!.toLowerCase() !== email.toLowerCase()) return null;
    return {
      userId: text(draft.userId),
      countryCode: text(draft.countryCode)?.toLowerCase() ?? null,
      ageBand: text(draft.ageBand),
    };
  } catch {
    return null;
  }
}
