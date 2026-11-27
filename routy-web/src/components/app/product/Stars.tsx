import { IconStar, IconStarFilled, IconStarHalfFilled } from '@tabler/icons-react';

/**
 * 읽기 전용 별 5개. 0.5 단위로 반 별을 그린다. 색은 캔디 핑크, 빈 별은 연한 회색.
 * 점수는 스크린리더가 읽도록 부모가 따로 글자로 넣는다(여기는 장식).
 */
export default function Stars({ score, size = 14 }: { score: number; size?: number }) {
  const rounded = Math.round(score * 2) / 2;
  return (
    <span className="flex shrink-0" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => {
        if (n <= rounded) return <IconStarFilled key={n} size={size} className="text-glow-primary" />;
        if (n - 0.5 === rounded) return <IconStarHalfFilled key={n} size={size} className="text-glow-primary" />;
        return <IconStar key={n} size={size} stroke={1.6} className="text-starEmpty" />;
      })}
    </span>
  );
}
