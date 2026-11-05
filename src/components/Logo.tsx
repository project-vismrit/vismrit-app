import React from "react";

export interface LogoProps extends React.SVGProps<SVGSVGElement> {}

export const Logo: React.FC<LogoProps> = ({ className, ...props }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 308 320"
      width="308"
      height="320"
      role="img"
      aria-label="V logo"
      className={className}
      {...props}
    >
      <defs>
        <linearGradient id="v-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="var(--logo-start, #66CCFF)" />
          <stop offset="50%" stopColor="var(--logo-middle, #59ACFF)" />
          <stop offset="100%" stopColor="var(--logo-end, #4388E8)" />
        </linearGradient>
      </defs>

      <path
        d="M0 0 H86 L154 204 V320 H114 Z"
        fill="var(--logo-start, #66CCFF)"
      />

      <path
        d="M154 204 L223 0 H308 L193 320 H154 Z"
        fill="var(--logo-end, #59ACFF)"
      />
    </svg>
  );
};

export default Logo;

