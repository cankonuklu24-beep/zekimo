import { getAvatarById } from '../lib/cosmetics';

interface AvatarImageProps {
  avatarId: string | null | undefined;
  fallbackInitial: string;
  sizeClass?: string;
  alt?: string;
  className?: string;
}

/**
 * Renders the user's selected static avatar image, or falls back to their themed initial badge.
 * Avatars are static images only (no character animations or interactive mascots).
 */
export function AvatarImage({
  avatarId,
  fallbackInitial,
  sizeClass = 'h-9 w-9',
  alt = '',
  className = '',
}: AvatarImageProps) {
  const avatar = getAvatarById(avatarId);

  if (avatar) {
    return (
      <img
        src={avatar.imageUrl}
        alt={alt || avatar.nameEn}
        draggable={false}
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-2 ring-white/70 dark:ring-slate-800/80 ${className}`}
      />
    );
  }

  return (
    <span
      className={`va-accent-bg inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${className}`}
    >
      {fallbackInitial}
    </span>
  );
}
