/**
 * Routy 로고 심볼. 지급받은 routy-logo.svg 를 그대로 옮긴 것이다.
 * 색과 좌표는 원본 값이라 임의로 바꾸지 않는다.
 * 장식용이라 스크린리더에서는 감춘다. 옆의 워드마크가 이름을 읽어 준다.
 */
export default function RoutyMark({ size = 82 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="120" height="120" rx="30" fill="#ED93B1" />

      <g clipPath="url(#routyMarkClip)">
        {/* 매장을 잇는 동선 */}
        <path
          d="M70.5 49 C 84 62 56 66 52 80 C 49 94 66 101 82 101"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="19"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M70.5 49 C 84 62 56 66 52 80 C 49 94 66 101 82 101"
          fill="none"
          stroke="#ED93B1"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />

        {/* 도착 지점 핀 */}
        <path d="M93 106 C82 92 84 81 93 81 C102 81 104 92 93 106 Z" fill="#1D9E75" />
        <circle cx="93" cy="89" r="4.6" fill="#FFFFFF" />

        {/* 화장품 튜브 */}
        <g transform="translate(50 33) rotate(38)">
          <rect x="-42" y="-16" width="10" height="32" rx="2.5" fill="#FFFFFF" />
          <rect x="-40" y="-13" width="1.3" height="26" rx="0.6" fill="#ED93B1" />
          <rect x="-37.6" y="-13" width="1.3" height="26" rx="0.6" fill="#ED93B1" />
          <rect x="-35.2" y="-13" width="1.3" height="26" rx="0.6" fill="#ED93B1" />
          <rect x="-32.8" y="-13" width="1.3" height="26" rx="0.6" fill="#ED93B1" />
          <path
            d="M-33 -15.5 L6 -13 Q12 -12.5 12 -8 L12 8 Q12 12.5 6 13 L-33 15.5 Z"
            fill="#FFFFFF"
          />
          <rect x="-27" y="-8.5" width="21" height="17" rx="4" fill="#ED93B1" />
          <rect x="12" y="-9" width="15" height="18" rx="4" fill="#D4537E" />
          <rect x="15.5" y="-9" width="1.6" height="18" fill="#993556" opacity="0.5" />
        </g>
      </g>

      <defs>
        <clipPath id="routyMarkClip">
          <rect width="120" height="120" rx="30" />
        </clipPath>
      </defs>
    </svg>
  );
}
