import { BookOpen } from 'lucide-react';

type CoverTone = 'orange' | 'blue' | 'slate' | 'green' | 'amber';

interface BookCoverProps {
  title: string;
  courseCode: string;
  size?: 'card' | 'detail';
  isSold?: boolean;
  showCourseBadge?: boolean;
}

const TONE_STYLES: Record<CoverTone, string> = {
  orange: 'from-cover-orange-start to-cover-orange-end text-on-dark',
  blue: 'from-cover-blue-start to-cover-blue-end text-on-dark',
  slate: 'from-cover-slate-start to-cover-slate-end text-on-dark',
  green: 'from-cover-green-start to-cover-green-end text-on-dark',
  amber: 'from-cover-amber-start to-cover-amber-end text-on-dark',
};

function getCoverTone(courseCode: string): CoverTone {
  const code = courseCode.toUpperCase();
  if (code.startsWith('JPD') || code.startsWith('JPN')) return 'orange';
  if (code.startsWith('MAE') || code.startsWith('MAS')) return 'blue';
  if (
    code.startsWith('PRO') ||
    code.startsWith('CSD') ||
    code.startsWith('PRJ') ||
    code.startsWith('SWP')
  ) {
    return 'slate';
  }
  if (
    code.startsWith('MAD') ||
    code.startsWith('DBI') ||
    code.startsWith('OSG')
  ) {
    return 'green';
  }
  return 'amber';
}

function getCoverLines(title: string): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return [words.join(' ').toUpperCase()];
  }
  const mid = Math.min(2, Math.ceil(words.length / 2));
  const line1 = words.slice(0, mid).join(' ').toUpperCase();
  const line2 = words.slice(mid, mid + 3).join(' ').toUpperCase();
  return [line1, line2];
}

export function BookCover({
  title,
  courseCode,
  size = 'card',
  isSold = false,
  showCourseBadge = true,
}: BookCoverProps) {
  const tone = getCoverTone(courseCode);
  const lines = getCoverLines(title);
  const isDetail = size === 'detail';

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${TONE_STYLES[tone]} ${
        isDetail
          ? 'flex min-h-[220px] flex-col justify-between rounded-2xl p-s5'
          : 'flex h-36 flex-col justify-between p-s4'
      } ${isSold ? 'opacity-75 saturate-50' : ''}`}
    >
      {/* Subtle spine highlight */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-s3 bg-brand/20"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-s5 -bottom-s5 h-24 w-24 rounded-full bg-on-dark/10"
        aria-hidden="true"
      />

      <div className="relative flex items-start justify-between gap-s2 pl-s2">
        <span
          className="text-[10px] font-bold tracking-[0.14em] text-on-dark/85 uppercase"
          aria-hidden="true"
        >
          FPTU · DA NANG
        </span>
        {showCourseBadge && (
          <span className="inline-flex shrink-0 items-center rounded-full bg-card/95 px-s3 py-s1 text-xs font-extrabold tracking-wide text-ink shadow-sm">
            {courseCode}
          </span>
        )}
      </div>

      <div className="relative my-auto pl-s2" aria-hidden="true">
        <div
          className={`font-black leading-tight tracking-tight text-on-dark drop-shadow-xs ${
            isDetail ? 'text-2xl' : 'line-clamp-2 text-base'
          }`}
        >
          {lines.map((line, idx) => (
            <div key={idx} className="truncate">
              {line}
            </div>
          ))}
        </div>
      </div>

      <div
        className="relative flex items-center justify-between pl-s2 text-on-dark/85"
        aria-hidden="true"
      >
        <span className="text-[11px] font-medium tracking-wide">
          Campus Textbook
        </span>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-on-dark/15 backdrop-blur-xs">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}
