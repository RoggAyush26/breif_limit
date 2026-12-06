export function BrandMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="8"
        fill="url(#briefready_bg)"
        stroke="rgba(245, 247, 255, 0.18)"
        strokeWidth="1.2"
      />
      <path
        d="M9.5 11.5H20.5M9.5 16H17.5M9.5 20.5H14.5"
        stroke="#F5F7FF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M18.5 19.8L20.4 21.7L24 17.5"
        stroke="#37D6E8"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient id="briefready_bg" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8257FF" />
          <stop offset="1" stopColor="#3987FF" />
        </linearGradient>
      </defs>
    </svg>
  );
}
