interface InitialsAvatarProps {
  initials: string;
  color: string;
  size?: 'sm' | 'md';
}

/**
 * Avatar com as iniciais. É decorativo (`aria-hidden`): fica sempre ao lado do nome, que é o texto
 * lido. A cor vem de `lib/avatar.ts` (exceção do §3.6).
 */
export function InitialsAvatar({ initials, color, size = 'sm' }: InitialsAvatarProps) {
  const sizeClass = size === 'md' ? 'size-10 text-body-sm' : 'size-8 text-caption';
  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} rounded-lg flex items-center justify-center text-white font-semibold shrink-0`}
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  );
}
