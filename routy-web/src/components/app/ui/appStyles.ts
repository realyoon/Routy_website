/**
 * 서비스 화면이 공유하는 클래스 조각.
 *
 * hover 표현은 hover-fade(opacity .6 / .15s) 하나뿐이다. 배경이 진해지거나
 * 그림자가 생기는 hover 는 쓰지 않는다. 포커스 링은 키보드 사용자를 위해 남긴다.
 */
export const APP_FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2';

/** 누를 수 있는 모든 요소(button, a)에 붙인다. */
export const APP_TAP = `hover-fade ${APP_FOCUS}`;

/**
 * Glow Route 팔레트를 쓰는 /app 메인 화면용. 위 두 개와 같고 포커스 링 색만 캔디 핑크다.
 * 후기 화면은 아직 위의 brand 링을 쓴다.
 */
export const GLOW_FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2';

export const GLOW_TAP = `hover-fade ${GLOW_FOCUS}`;
