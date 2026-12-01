/**
 * 지도 핀 이미지 (동그라미 + 글자). TMAP Marker 의 icon 은 이미지 주소를 받으므로 SVG data URL 로 만든다.
 * 라벨이 두 글자를 넘으면(예: '출발', 'Start') 작은 글씨로 줄인다.
 */
export function pinIcon(label: string, background: string, color: string, size: number): string {
  const fontSize = label.length > 2 ? Math.round(size * 0.3) : Math.round(size * 0.45);
  const radius = size / 2 - 2;
  const escaped = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="${background}" stroke="#FFFFFF" stroke-width="2"/>` +
    `<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" fill="${color}" ` +
    `font-family="Pretendard, sans-serif" font-weight="800" font-size="${fontSize}">${escaped}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
