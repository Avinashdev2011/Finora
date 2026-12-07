export default function FionaLogo({ size = 28, showText = true, textColor = 'inherit' }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, userSelect: 'none' }}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="14" fill="#000000" />
        <rect x="1.5" y="1.5" width="61" height="61" rx="12.5" stroke="#6E52FA" strokeWidth="3" />
        <path d="M18 16H46V23H26V29H40V36H26V48H18V16Z" fill="#FFFFFF" />
        <rect x="38" y="39" width="8" height="9" rx="1.5" fill="#6E52FA" />
      </svg>
      {showText && (
        <span style={{ fontWeight: 800, fontSize: Math.round(size * 0.62), letterSpacing: '-0.02em', color: textColor }}>
          FIONA
        </span>
      )}
    </span>
  );
}
