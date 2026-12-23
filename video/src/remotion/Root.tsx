import { Composition } from 'remotion';

import { EXPLAINER_FRAMES, OblikoExplainer } from './OblikoExplainer';
import { OblikoViral, VIRAL_FRAMES } from './OblikoViral';
import { FPS } from './theme';
import { UGC_FRAMES, UgcAd } from './UgcAd';

export const Root = () => (
  <>
    <Composition id="OblikoViral" component={OblikoViral} durationInFrames={VIRAL_FRAMES} fps={FPS} width={2160} height={3840} />
    <Composition id="OblikoExplainer" component={OblikoExplainer} durationInFrames={EXPLAINER_FRAMES} fps={FPS} width={2160} height={3840} />
    <Composition id="OblikoUgc" component={UgcAd} durationInFrames={UGC_FRAMES} fps={FPS} width={1080} height={1920} />
  </>
);
