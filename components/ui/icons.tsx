import type { SVGProps } from "react";

function Svg({ size = 18, fill = "none", children, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconDashboard = (p: { size?: number }) => (
  <Svg size={p.size}>
    <rect x="3" y="3" width="7" height="9" rx="1" />
    <rect x="14" y="3" width="7" height="5" rx="1" />
    <rect x="14" y="12" width="7" height="9" rx="1" />
    <rect x="3" y="16" width="7" height="5" rx="1" />
  </Svg>
);

export const IconCases = (p: { size?: number }) => (
  <Svg size={p.size}>
    <path d="M3 8a2 2 0 0 1 2-2h3l2 2.4h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Svg>
);

export const IconCalls = (p: { size?: number }) => (
  <Svg size={p.size}>
    <path d="M6 4h3l1.5 4-2 1.2a10 10 0 0 0 4.3 4.3L14 15.5l4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4 6a2 2 0 0 1 2-2z" />
  </Svg>
);

export const IconSettings = (p: { size?: number }) => (
  <Svg size={p.size}>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 3v2.4M12 18.6V21M4.5 7.2l2 1.2M17.5 15.6l2 1.2M4.5 16.8l2-1.2M17.5 8.4l2-1.2" />
  </Svg>
);

export const IconBolt = (p: { size?: number }) => (
  <Svg size={p.size ?? 16}>
    <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
  </Svg>
);

export const IconClock = (p: { size?: number }) => (
  <Svg size={p.size ?? 15}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
);

export const IconSearch = (p: { size?: number }) => (
  <Svg size={p.size ?? 14}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);
