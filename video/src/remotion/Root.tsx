import { Composition } from 'remotion';

import { Keynote, KEYNOTE_FRAMES } from './Keynote';
import { EXPLAINER_FRAMES, OblikoExplainer } from './OblikoExplainer';
import { OblikoViral, VIRAL_FRAMES } from './OblikoViral';
import { FPS } from './theme';
import { UGC_FRAMES, UgcAd } from './UgcAd';

export const Root = () => (
  <>
    <Composition id="OblikoViral" component={OblikoViral} durationInFrames={VIRAL_FRAMES} fps={FPS} width={2160} height={3840} />
    <Composition id="OblikoExplainer" component={OblikoExplainer} durationInFrames={EXPLAINER_FRAMES} fps={FPS} width={2160} height={3840} />
    <Composition id="OblikoUgc" component={UgcAd} durationInFrames={UGC_FRAMES} fps={FPS} width={1080} height={1920} />
    <Composition id="OblikoKeynote" component={Keynote} durationInFrames={KEYNOTE_FRAMES * 2} fps={60} width={1920} height={1080} />
  </>
);
