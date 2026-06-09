import {
  AbsoluteFill,
  Audio,
  Img,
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
  coverSrc?: string;
  accentColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
};

const sampleCount = 32;
const ringCount = 32;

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
  coverSrc,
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
  const coverSize = Math.min(width * 0.9, height * 0.52);
  const coverTop = height * 0.045;
  const coverLeft = (width - coverSize) / 2;
  const centerY = coverTop + coverSize / 2;
  const titleTop = coverTop + coverSize + height * 0.025;
  const lyricsTop = titleTop + height * 0.14;
  const coverUrl = coverSrc ? staticFile(coverSrc) : null;
  const coreSize = interpolate(
    clamp(bass, 0, 0.85),
    [0, 0.85],
    [coverSize * 0.38, coverSize * 0.55]
  );
  const orbOpacity = interpolate(clamp(energy, 0, 0.6), [0, 0.6], [0.18, 0.45]);
  const coverPulse = 1 + bass * 0.018 + pulse * 0.004;
  const slowDrift = Math.sin(frame / 55) * 10;
  const scanOffset = frame % 72;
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

      {coverUrl ? (
        <Img
          src={coverUrl}
          style={{
            position: 'absolute',
            inset: 0,
            width,
            height,
            objectFit: 'cover',
            opacity: 0.28,
            transform: `scale(${1.34 + bass * 0.02}) translateY(${slowDrift}px)`,
          }}
        />
      ) : null}

      <AbsoluteFill
        style={{
          background:
            `radial-gradient(circle at 50% 34%, ${accentColor}55 0%, transparent 23%), ` +
            `radial-gradient(circle at 88% 12%, ${secondaryColor}38 0%, transparent 26%), ` +
            `linear-gradient(180deg, rgba(3,3,5,0.58) 0%, rgba(8,6,12,0.3) 38%, ${backgroundColor} 86%)`,
        }}
      />

      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.075) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)',
          backgroundSize: '54px 54px',
          opacity: 0.18,
          transform: `translateY(${scanOffset}px)`,
        }}
      />

      <AbsoluteFill
        style={{
          backgroundImage:
            'repeating-linear-gradient(180deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 9px)',
          mixBlendMode: 'screen',
          opacity: 0.18,
        }}
      />

      {coverUrl ? (
        <Img
          src={coverUrl}
          style={{
            position: 'absolute',
            left: coverLeft,
            top: coverTop,
            width: coverSize,
            height: coverSize,
            objectFit: 'cover',
            borderRadius: 14,
            boxShadow: `0 0 ${22 + bass * 36}px ${accentColor}55, 0 24px 72px rgba(0,0,0,0.84)`,
            outline: '2px solid rgba(255,255,255,0.16)',
            transform: `scale(${coverPulse}) rotate(${Math.sin(frame / 100) * 0.22}deg)`,
          }}
        />
      ) : null}

      <div
        style={{
          position: 'absolute',
          left: centerX - coreSize / 2,
          top: centerY - coreSize / 2,
          width: coreSize,
          height: coreSize,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accentColor}aa 0%, ${accentColor}55 31%, transparent 70%)`,
          filter: 'blur(14px)',
          opacity: orbOpacity,
          transform: `scale(${0.92 + pulse * 0.08 + bass * 0.28})`,
          mixBlendMode: 'screen',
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
          <filter id="hard-glow">
            <feGaussianBlur stdDeviation="13" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {[0, 1, 2].map((ring) => (
          <circle
            key={ring}
            cx={centerX}
            cy={centerY}
          r={255 + ring * 92 + bass * 60 + ((frame * (ring + 1)) % 80) * 0.35}
            fill="transparent"
            stroke={ring % 2 === 0 ? accentColor : secondaryColor}
            strokeWidth={1.5 + ring}
            opacity={0.15 + bass * 0.24}
            strokeDasharray={`${18 + ring * 7} ${20 + ring * 11}`}
          />
        ))}

        {ringSpectrum.map((value, index) => {
          const angle = (index / ringSpectrum.length) * Math.PI * 2 - Math.PI / 2;
          const baseRadius = coverSize * 0.36;
          const spike = interpolate(clamp(value, 0, 1), [0, 1], [18, coverSize * 0.18]);
          const inner = baseRadius + bass * 42;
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
            />
          );
        })}

        <circle
          cx={centerX}
          cy={centerY}
          r={coverSize * 0.32 + bass * 48}
          fill="transparent"
          stroke="rgba(255,255,255,0.34)"
          strokeWidth={2}
          strokeDasharray="10 18"
        />
      </svg>

      <div
        style={{
          position: 'absolute',
          left: width * 0.055,
          right: width * 0.055,
          top: titleTop,
          textAlign: 'center',
        }}
      >
        <div>
          <div
            style={{
              fontSize: Math.max(17, width * 0.022),
              lineHeight: 1,
              color: 'rgba(255,255,255,0.62)',
              textTransform: 'uppercase',
              letterSpacing: 0,
              marginBottom: 12,
            }}
          >
            Now playing
          </div>
          <div
            style={{
              fontSize: Math.max(42, width * 0.064),
              lineHeight: 1.02,
              fontWeight: 750,
              textWrap: 'balance',
              color: '#fff7e8',
              textShadow: `0 0 28px ${accentColor}99, 4px 0 ${secondaryColor}55, -4px 0 ${accentColor}55`,
            }}
          >
            {title}
          </div>
          {artist ? (
            <div
              style={{
                marginTop: 14,
                fontSize: Math.max(22, width * 0.03),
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
            left: width * 0.07,
            right: width * 0.07,
            top: lyricsTop,
            height: height * 0.16,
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
                fontSize: Math.max(21, width * 0.029),
                lineHeight: 1.32,
                color: 'rgba(255,255,255,0.34)',
              }}
            >
              {previousLyric.text}
            </div>
          ) : null}

          <div
            style={{
              maxWidth: '100%',
              fontSize:
                currentLyric && currentLyric.text.length > 16
                  ? Math.max(30, width * 0.047)
                  : Math.max(36, width * 0.055),
              lineHeight: 1.22,
              fontWeight: 760,
              color: '#fff8db',
              opacity: lyricFade,
              transform: `translateY(${interpolate(lyricFade, [0, 1], [14, 0])}px)`,
              textShadow: `0 0 18px ${secondaryColor}aa, 0 0 42px ${accentColor}77, 0 8px 26px rgba(0,0,0,0.88)`,
            }}
          >
            {currentLyric?.text ?? ''}
          </div>

          {nextLyric ? (
            <div
              style={{
                maxWidth: '100%',
                fontSize: Math.max(21, width * 0.029),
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
          left: width * 0.055,
          right: width * 0.055,
          bottom: height * 0.055,
          height: height * 0.13,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 6,
        }}
      >
        {spectrum.map((value, index) => {
          const mirrored = spectrum[Math.abs(sampleCount - 1 - index)] ?? value;
          const combined = (value + mirrored) / 2;
          const heightPx = interpolate(clamp(combined, 0, 1), [0, 1], [14, height * 0.125]);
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
