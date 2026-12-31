import { useMinuteClock } from '../desktop/useMinuteClock';

const formatTime = (now) => now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ .M$/, '');

// Only shown in a small window on a computer, since a real phone has its own.
export default function StatusBar() {
  const now = useMinuteClock();
  return (
    <div className="phone-status" aria-hidden="true">
      <span>
        {formatTime(now)}
        <svg viewBox="0 0 20 18" width="18" height="16">
          <ellipse cx="3" cy="8.300" rx="2.100" ry="2.800" transform="rotate(-24 3 8.300)" />
          <ellipse cx="7.400" cy="3.700" rx="2.200" ry="3.100" transform="rotate(-8 7.400 3.700)" />
          <ellipse cx="12.600" cy="3.700" rx="2.200" ry="3.100" transform="rotate(8 12.600 3.700)" />
          <ellipse cx="17" cy="8.300" rx="2.100" ry="2.800" transform="rotate(24 17 8.300)" />
          <path d="M10 8c2.800 0 5.800 3.900 5.800 6.700 0 1.900-1.300 2.700-2.700 2.700-1.200 0-1.900-.6-3.100-.6s-1.900.6-3.100.6c-1.400 0-2.700-.8-2.700-2.700C4.200 11.900 7.200 8 10 8Z" />
        </svg>
      </span>
      <span>
        <svg viewBox="0 0 18 12" width="18" height="12">
          <rect y="7.500" width="3.200" height="4.500" rx="1" />
          <rect x="4.900" y="5" width="3.200" height="7" rx="1" />
          <rect x="9.800" y="2.500" width="3.200" height="9.500" rx="1" />
          <rect x="14.700" width="3.200" height="12" rx="1" />
        </svg>
        <svg viewBox="-8.500 -.350 17 13" width="17" height="13">
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            d="M-7.250 3.950a10.600 10.600 0 0 1 14.500 0M-4.250 7.050a6.300 6.300 0 0 1 8.500 0"
          />
          <path d="M0 12.300q-.45 0-.8-.35l-1.200-1.200q-.6-.65.050-1.200a3.200 3.200 0 0 1 3.900 0q.65.550.050 1.200l-1.200 1.200q-.35.350-.8.350Z" />
        </svg>
        <svg viewBox="0 0 26 13" width="26" height="13">
          <rect x=".5" y=".5" width="22" height="12" rx="3.800" fill="none" stroke="currentColor" opacity=".45" />
          <rect x="2" y="2" width="19" height="9" rx="2.500" />
          <path d="M24 4.500q1.600.6 1.600 2t-1.600 2Z" opacity=".5" />
        </svg>
      </span>
    </div>
  );
}
