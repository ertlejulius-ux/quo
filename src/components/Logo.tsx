import { RevealMark } from './marks/RevealMark';

// Neutral brand mark. "Obliko" is only a working title (home screen), so no wordmark in the app yet.
export function Logo({ size = 48, color }: { size?: number; color?: string }) {
  return <RevealMark size={size} color={color} simple={size < 28} />;
}
