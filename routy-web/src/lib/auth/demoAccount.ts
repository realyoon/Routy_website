/**
 * 화면 흐름을 확인하려고 둔 임시 데모 계정.
 *
 * 서버와 인증이 없어서 로그인 이후 화면을 볼 방법이 없기 때문에 클라이언트에서
 * 값만 비교한다. 진짜 인증(세션·비밀번호 해싱)이 붙으면 이 파일을 통째로 지운다.
 *
 * 주의: 클라이언트 코드라 빌드 결과에 이 값이 그대로 들어간다. 즉 비밀이 아니다.
 *       실제 사용자 계정을 여기에 넣지 않는다.
 */
export const DEMO_ACCOUNT = {
  userId: 'qwer',
  password: 'Routy2026!',
} as const;

/** 데모 계정과 일치하는지. 아이디는 앞뒤 공백을 무시한다. */
export function isDemoAccount(userId: string, password: string): boolean {
  return userId.trim() === DEMO_ACCOUNT.userId && password === DEMO_ACCOUNT.password;
}
