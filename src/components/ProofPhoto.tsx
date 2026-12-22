import { useTranslation } from 'react-i18next';

import { useSignedUrl } from '@/hooks/queries';

import { PhotoPair } from './PhotoPair';

type Props = {
  onLongPress?: () => void;
  onDoubleTap?: () => void;
  backPath: string;
  frontPath: string;
  questTitle: string;
  closesAt?: number; // a friend's post: when it closes
};

// The proof from a friend's post. Photos come through short-lived signed links.
export function ProofPhoto({ onLongPress, onDoubleTap, backPath, frontPath, questTitle, closesAt }: Props) {
  const { t } = useTranslation();
  const back = useSignedUrl('proofs', backPath, closesAt);
  const front = useSignedUrl('proofs', frontPath, closesAt);
  return <PhotoPair onLongPress={onLongPress} onDoubleTap={onDoubleTap} backUri={back.data} frontUri={front.data} label={t('feed.photoA11y', { quest: questTitle })} />;
}
