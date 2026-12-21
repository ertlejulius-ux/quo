import {
  Award,
  Camera,
  Coffee,
  Compass,
  Crown,
  Flame,
  Footprints,
  Gift,
  Handshake,
  Heart,
  Landmark,
  Map,
  Medal,
  MessageCircle,
  Moon,
  Mountain,
  Rocket,
  Route,
  Star,
  Sun,
  Target,
  Trees,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';

// Icons a badge can have. The admin area stores the name (e.g. "flame").
// To offer a new icon: import it above and add it here.
export const BADGE_ICONS: Record<string, LucideIcon> = {
  award: Award,
  camera: Camera,
  coffee: Coffee,
  compass: Compass,
  crown: Crown,
  flame: Flame,
  footprints: Footprints,
  gift: Gift,
  handshake: Handshake,
  heart: Heart,
  landmark: Landmark,
  map: Map,
  medal: Medal,
  'message-circle': MessageCircle,
  moon: Moon,
  mountain: Mountain,
  rocket: Rocket,
  route: Route,
  sparkles: Star, // no sparkle icon: it reads as "AI"
  star: Star,
  sun: Sun,
  target: Target,
  trees: Trees,
  trophy: Trophy,
  users: Users,
  zap: Zap,
};

export function BadgeIcon({ name, size = 24, color }: { name: string; size?: number; color: string }) {
  const Icon = BADGE_ICONS[name] ?? Award;
  return <Icon size={size} color={color} />;
}
