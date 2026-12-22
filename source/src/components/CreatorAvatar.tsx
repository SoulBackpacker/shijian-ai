import { useMemo, useState } from 'react';
import type { Creator } from '../types';

interface CreatorAvatarProps {
  creator?: Creator;
  fallbackName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

function getGithubAvatar(creator?: Creator): string | null {
  if (!creator) return null;
  if (creator.profileUrl) {
    const pm = creator.profileUrl.match(/^https?:\/\/github\.com\/([a-zA-Z0-9-]+)/);
    if (pm) return `https://avatars.githubusercontent.com/${pm[1]}?s=96`;
  }
  for (const link of creator.secondaryLinks || []) {
    const m = link.url.match(/^https?:\/\/github\.com\/([a-zA-Z0-9-]+)\/?$/);
    if (m) return `https://avatars.githubusercontent.com/${m[1]}?s=96`;
  }
  return null;
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'AI';
  if (/[\u4e00-\u9fa5]/.test(clean)) {
    return clean.slice(0, 2);
  }
  const parts = clean.replace(/["'()]/g, '').split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function toneIndex(seed: string): number {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i);
  return sum % 6;
}

export function CreatorAvatar({ creator, fallbackName = 'AI', size = 'sm' }: CreatorAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const name = creator?.name || fallbackName;
  const avatarUrl = useMemo(() => getGithubAvatar(creator), [creator]);
  const tone = toneIndex(creator?.slug || name);

  return (
    <span className={`avatar avatar--${size} avatar--tone-${tone}`} aria-hidden="true">
      {avatarUrl && !imgFailed ? (
        <img src={avatarUrl} alt="" loading="lazy" onError={() => setImgFailed(true)} />
      ) : (
        getInitials(name)
      )}
    </span>
  );
}
