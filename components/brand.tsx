export function CuminSeeds({ size = 22 }: { size?: number }) {
  return (
    <svg
      className="cumin-mark"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
    >
      <g fill="currentColor">
        <g transform="rotate(-32 16 19)">
          <path
            d="M16 5.5c2.6 3.2 3.8 6 3.8 8.8 0 3.2-1.7 5.5-3.8 7.3-2.1-1.8-3.8-4.1-3.8-7.3 0-2.8 1.2-5.6 3.8-8.8Z"
            opacity="0.72"
          />
          <path
            d="M16 8.4v11.2"
            stroke="#111214"
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
        <g transform="rotate(32 16 19)">
          <path
            d="M16 5.5c2.6 3.2 3.8 6 3.8 8.8 0 3.2-1.7 5.5-3.8 7.3-2.1-1.8-3.8-4.1-3.8-7.3 0-2.8 1.2-5.6 3.8-8.8Z"
            opacity="0.72"
          />
          <path
            d="M16 8.4v11.2"
            stroke="#111214"
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
        <path d="M16 3.2c3.2 4 4.7 7.5 4.7 11 0 4-2.1 6.8-4.7 9-2.6-2.2-4.7-5-4.7-9 0-3.5 1.5-7 4.7-11Z" />
        <path
          d="M16 6.4v12.9M13.5 10.2c.5 2.8.5 5.5-.1 8M18.5 10.2c-.5 2.8-.5 5.5.1 8"
          stroke="#111214"
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function Brand({
  tagline = "PROJECT MANAGEMENT",
}: {
  tagline?: string;
}) {
  return (
    <div className="brand">
      <span className="brand-icon">
        <CuminSeeds size={24} />
      </span>
      <span>
        JEERA<small>{tagline}</small>
      </span>
    </div>
  );
}
