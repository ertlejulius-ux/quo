import { RevealMark } from './marks/RevealMark';

// Neutral brand mark. The app has no fixed name yet, so no wordmark is shown anywhere.
export function Logo({ size = 48, color }: { size?: number; color?: string }) {
  return <RevealMark size={size} color={color} simple={size < 28} />;
}
