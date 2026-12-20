interface AppLogoProps {
  size?: number;
}

export function AppLogo({ size = 22 }: AppLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="app-logo-bg" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6965db" />
          <stop offset="100%" stopColor="#4f46e5" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#app-logo-bg)" />
      <path
        d="M9.5 10.5L22.5 21.5"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M22.2 10.2L9.8 21.8"
        stroke="#E0E7FF"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="23.5" cy="9.5" r="2.2" fill="#FDE047" />
    </svg>
  );
}
