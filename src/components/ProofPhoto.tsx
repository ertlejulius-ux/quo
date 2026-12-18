import { useTranslation } from 'react-i18next';

import { useSignedUrl } from '@/hooks/queries';

import { PhotoPair } from './PhotoPair';

type Props = {
  backPath: string;
  frontPath: string;
  questTitle: string;
};

// The proof from a friend's post. Photos come through short-lived signed links.
export function ProofPhoto({ backPath, frontPath, questTitle }: Props) {
  const { t } = useTranslation();
  const back = useSignedUrl('proofs', backPath);
  const front = useSignedUrl('proofs', frontPath);
  return <PhotoPair backUri={back.data} frontUri={front.data} label={t('feed.photoA11y', { quest: questTitle })} />;
}
