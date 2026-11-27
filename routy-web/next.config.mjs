import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/*
 * 같은 와이파이의 휴대폰에서 개발 서버를 열 때만 필요한 설정이다.
 * 없으면 Next 다음 메이저 버전부터 /_next/* 요청이 막힌다. 개발용이라 배포에는 영향이 없다.
 *
 * IP 는 기기마다 다르므로 코드에 적지 않고 .env.local 의 DEV_LAN_ORIGIN 에서 읽는다.
 * 예: DEV_LAN_ORIGIN=192.168.0.10   (.env.local 은 git 에 올라가지 않는다)
 * 휴대폰으로 볼 일이 없으면 설정하지 않아도 된다.
 */
const devLanOrigins = (process.env.DEV_LAN_ORIGIN ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(devLanOrigins.length ? { allowedDevOrigins: devLanOrigins } : {}),
};

export default withNextIntl(nextConfig);
