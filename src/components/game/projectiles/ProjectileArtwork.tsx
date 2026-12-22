export function RocketArtwork({ color, napalm, className, pathsOnly }: { color: string; napalm?: boolean; className?: string; pathsOnly?: boolean }) {
  const paths = <>
      <path d="M7 8 L-6 12 L7 16 Z" fill="#f97316" />
      <path d="M7 10 L0 12 L7 14 Z" fill="#fef08a" />
      <path d="M8 9 L5 2 L16 8 M8 15 L5 22 L16 16" fill={color} />
      <rect x="6" y="8" width="20" height="8" rx="3" fill="#fff" stroke="#94a3b8" />
      <path d="M26 8 L35 12 L26 16 Z" fill={color} />
      {napalm && <path d="M12 11 L15 8 L18 12 L15 16 Z" fill="#f97316" />}
  </>;
  return pathsOnly ? paths : <svg viewBox="0 0 36 24" className={className}>{paths}</svg>;
}

export function BatArtwork({ className, pathsOnly }: { className?: string; pathsOnly?: boolean }) {
  const paths = <>
      <path
        d="M25,20 C15,10 0,15 5,30 C5,25 15,25 25,35 C35,25 45,25 45,30 C50,15 35,10 25,20"
        fill="#1e1b4b"
        stroke="#312e81"
        strokeWidth="1.5"
      />
      {/* Eyes */}
      <circle cx="21" cy="22" r="1.5" fill="#ef4444" />
      <circle cx="29" cy="22" r="1.5" fill="#ef4444" />
  </>;
  return pathsOnly ? paths : <svg viewBox="0 0 50 50" className={className}>{paths}</svg>;
}
