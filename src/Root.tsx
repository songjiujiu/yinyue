import {Composition, staticFile} from 'remotion';
import type {CalculateMetadataFunction} from 'remotion';
import {getAudioDurationInSeconds} from '@remotion/media-utils';
import {MusicVisualizer, type MusicVisualizerProps} from './MusicVisualizer';

const fps = 18;

const defaultProps: MusicVisualizerProps = {
  audioSrc: 'input.wav',
  title: 'WAV Visualizer',
  artist: '',
  lyrics: [],
  coverSrc: '',
  accentColor: '#12d6c8',
  secondaryColor: '#ffb84c',
  backgroundColor: '#101318',
};

const calculateMetadata: CalculateMetadataFunction<MusicVisualizerProps> = async ({
  props,
}) => {
  const duration = await getAudioDurationInSeconds(staticFile(props.audioSrc));

  return {
    durationInFrames: Math.ceil(duration * fps),
    fps,
    props,
  };
};

export const RemotionRoot = () => {
  return (
    <Composition
      id="MusicVisualizer"
      component={MusicVisualizer}
      width={720}
      height={1280}
      fps={fps}
      durationInFrames={fps * 10}
      defaultProps={defaultProps}
      calculateMetadata={calculateMetadata}
    />
  );
};
