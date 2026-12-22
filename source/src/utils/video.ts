export interface PlayableVideo {
  kind: 'youtube' | 'bilibili' | 'direct';
  id: string;
  embedUrl: string;
  watchUrl: string;
}

export function parsePlayableVideo(url: string | null | undefined): PlayableVideo | null {
  if (!url) return null;
  const raw = url.trim();

  // YouTube: watch?v=, youtu.be/, shorts/, live/, embed/
  const ytMatch = raw.match(
    /(?:youtube\.com\/(?:watch\?.*?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch) {
    const id = ytMatch[1];
    return {
      kind: 'youtube',
      id,
      embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&hl=zh-CN&cc_load_policy=1&cc_lang_pref=zh-Hans`,
      watchUrl: raw,
    };
  }

  // Bilibili BV video
  const biliMatch = raw.match(/bilibili\.com\/video\/(BV[a-zA-Z0-9]+)/i);
  if (biliMatch) {
    const id = biliMatch[1];
    return {
      kind: 'bilibili',
      id,
      embedUrl: `https://player.bilibili.com/player.html?bvid=${id}&high_quality=1&autoplay=1`,
      watchUrl: raw,
    };
  }

  // Direct MP4 / WebM
  if (/\.(mp4|webm|mov)(\?.*)?$/i.test(raw)) {
    return {
      kind: 'direct',
      id: raw,
      embedUrl: raw,
      watchUrl: raw,
    };
  }

  return null;
}
