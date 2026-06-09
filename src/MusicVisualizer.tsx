import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {useAudioData, visualizeAudio} from '@remotion/media-utils';

export type LyricLine = {
  start: number;
  end?: number;
  text: string;
};

export type MusicVisualizerProps = {
  audioSrc: string;
  title?: string;
  artist?: string;
  lyrics?: LyricLine[];
  accentColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
};

const sampleCount = 64;
const ringCount = 64;

const clamp = (value: number, min: number, max: number) => {
  return Math.min(max, Math.max(min, value));
};

const getCurrentLyricIndex = (lyrics: LyricLine[], time: number) => {
  let currentIndex = -1;

  for (let i = 0; i < lyrics.length; i++) {
    if (lyrics[i].start <= time) {
      currentIndex = i;
    } else {
      break;
    }
  }

  return currentIndex;
};

export const MusicVisualizer = ({
  audioSrc,
  title = 'WAV Visualizer',
  artist = '',
  lyrics = [],
  accentColor = '#12d6c8',
  secondaryColor = '#ffb84c',
  backgroundColor = '#101318',
}: MusicVisualizerProps) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const currentTime = frame / fps;
  const audioUrl = staticFile(audioSrc);
  const audioData = useAudioData(audioUrl);

  const spectrum = audioData
    ? visualizeAudio({
        fps,
        frame,
        audioData,
        numberOfSamples: sampleCount,
      })
    : new Array(sampleCount).fill(0);

  const ringSpectrum = audioData
    ? visualizeAudio({
        fps,
        frame,
        audioData,
        numberOfSamples: ringCount,
      })
    : new Array(ringCount).fill(0);

  const energy =
    spectrum.reduce((sum, value) => sum + value, 0) / Math.max(1, spectrum.length);
  const bass = spectrum.slice(0, 12).reduce((sum, value) => sum + value, 0) / 12;

  const pulse = spring({
    fps,
    frame,
    config: {
      damping: 18,
      mass: 0.7,
      stiffness: 90,
    },
  });

  const centerX = width / 2;
  const centerY = height * 0.43;
  const coreSize = interpolate(clamp(bass, 0, 0.85), [0, 0.85], [250, 365]);
  const orbOpacity = interpolate(clamp(energy, 0, 0.6), [0, 0.6], [0.32, 0.68]);
  const lyricIndex = getCurrentLyricIndex(lyrics, currentTime);
  const currentLyric = lyricIndex >= 0 ? lyrics[lyricIndex] : null;
  const nextLyric = lyricIndex >= 0 ? lyrics[lyricIndex + 1] : lyrics[0];
  const previousLyric = lyricIndex > 0 ? lyrics[lyricIndex - 1] : null;
  const currentLyricEnd =
    currentLyric?.end ?? nextLyric?.start ?? (currentLyric ? currentLyric.start + 4 : 0);
  const lyricFade = currentLyric
    ? interpolate(
        currentTime,
        [
          currentLyric.start,
          currentLyric.start + 0.25,
          Math.max(currentLyric.start + 0.3, currentLyricEnd - 0.35),
          currentLyricEnd,
        ],
        [0, 1, 1, 0],
        {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}
      )
    : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        color: 'white',
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif',
        overflow: 'hidden',
      }}
    >
      <Audio src={audioUrl} />

      <AbsoluteFill
        style={{
          background:
            `radial-gradient(circle at 50% 50%, ${accentColor}33 0%, transparent 28%), ` +
            `linear-gradient(135deg, ${backgroundColor} 0%, #16191f 45%, #251b17 100%)`,
        }}
      />

      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.055) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          opacity: 0.25,
        }}
      />

      <div
        style={{
          position: 'absolute',
          left: centerX - coreSize / 2,
          top: centerY - coreSize / 2,
          width: coreSize,
          height: coreSize,
          borderRadius: '50%',
          background:
            `radial-gradient(circle, ${accentColor} 0%, ${accentColor}66 28%, transparent 68%)`,
          filter: 'blur(8px)',
          opacity: orbOpacity,
          transform: `scale(${0.92 + pulse * 0.08 + bass * 0.28})`,
        }}
      />

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
        }}
      >
        <defs>
          <linearGradient id="bar-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accentColor} />
            <stop offset="50%" stopColor="#f6f3df" />
            <stop offset="100%" stopColor={secondaryColor} />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="6" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {ringSpectrum.map((value, index) => {
          const angle = (index / ringSpectrum.length) * Math.PI * 2 - Math.PI / 2;
          const baseRadius = 205;
          const spike = interpolate(clamp(value, 0, 1), [0, 1], [16, 145]);
          const inner = baseRadius + bass * 48;
          const outer = inner + spike;
          const x1 = centerX + Math.cos(angle) * inner;
          const y1 = centerY + Math.sin(angle) * inner;
          const x2 = centerX + Math.cos(angle) * outer;
          const y2 = centerY + Math.sin(angle) * outer;
          const opacity = interpolate(clamp(value, 0, 0.8), [0, 0.8], [0.22, 0.92]);

          return (
            <line
              key={index}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="url(#bar-gradient)"
              strokeWidth={5}
              strokeLinecap="round"
              opacity={opacity}
              filter="url(#glow)"
            />
          );
        })}

        <circle
          cx={centerX}
          cy={centerY}
          r={190 + bass * 36}
          fill="transparent"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth={1.5}
        />
      </svg>

      <div
        style={{
          position: 'absolute',
          left: 72,
          right: 72,
          top: 88,
          textAlign: 'center',
        }}
      >
        <div>
          <div
            style={{
              fontSize: 28,
              lineHeight: 1,
              color: 'rgba(255,255,255,0.68)',
              textTransform: 'uppercase',
              letterSpacing: 0,
              marginBottom: 18,
            }}
          >
            Now playing
          </div>
          <div
            style={{
              fontSize: 76,
              lineHeight: 1.02,
              fontWeight: 750,
              textWrap: 'balance',
            }}
          >
            {title}
          </div>
          {artist ? (
            <div
              style={{
                marginTop: 18,
                fontSize: 34,
                lineHeight: 1.25,
                color: 'rgba(255,255,255,0.74)',
              }}
            >
              {artist}
            </div>
          ) : null}
        </div>
      </div>

      {lyrics.length > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: 78,
            right: 78,
            top: 1180,
            height: 270,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: 24,
            textShadow: '0 8px 28px rgba(0,0,0,0.72)',
          }}
        >
          {previousLyric ? (
            <div
              style={{
                maxWidth: '100%',
                fontSize: 34,
                lineHeight: 1.32,
                color: 'rgba(255,255,255,0.38)',
              }}
            >
              {previousLyric.text}
            </div>
          ) : null}

          <div
            style={{
              maxWidth: '100%',
              fontSize: 58,
              lineHeight: 1.22,
              fontWeight: 760,
              color: '#fff8db',
              opacity: lyricFade,
              transform: `translateY(${interpolate(lyricFade, [0, 1], [14, 0])}px)`,
            }}
          >
            {currentLyric?.text ?? ''}
          </div>

          {nextLyric ? (
            <div
              style={{
                maxWidth: '100%',
                fontSize: 34,
                lineHeight: 1.32,
                color: 'rgba(255,255,255,0.46)',
              }}
            >
              {nextLyric.text}
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        style={{
          position: 'absolute',
          left: 60,
          right: 60,
          bottom: 112,
          height: 260,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 6,
        }}
      >
        {spectrum.map((value, index) => {
          const mirrored = spectrum[Math.abs(sampleCount - 1 - index)] ?? value;
          const combined = (value + mirrored) / 2;
          const heightPx = interpolate(clamp(combined, 0, 1), [0, 1], [22, 252]);
          const opacity = interpolate(clamp(combined, 0, 0.75), [0, 0.75], [0.3, 1]);

          return (
            <div
              key={index}
              style={{
                flex: 1,
                height: heightPx,
                borderRadius: 3,
                background:
                  index % 2 === 0
                    ? `linear-gradient(180deg, ${accentColor}, rgba(255,255,255,0.22))`
                    : `linear-gradient(180deg, ${secondaryColor}, rgba(255,255,255,0.2))`,
                boxShadow: `0 0 ${12 + combined * 24}px ${accentColor}55`,
                opacity,
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
