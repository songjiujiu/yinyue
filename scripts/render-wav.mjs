import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, extname, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const args = process.argv.slice(2);

const usage = `
Usage:
  npm run render:wav -- ./song.wav [out/video.mp4] [title] [artist] [lyrics.lrc]

Examples:
  npm run render:wav -- ./my-track.wav
  npm run render:wav -- ./my-track.wav out/my-track.mp4 "My Track" "Artist Name"
  npm run render:wav -- ./my-track.wav out/my-track.mp4 "My Track" "Artist Name" ./lyrics.lrc
`;

const input = args[0];

if (!input) {
  console.error(usage.trim());
  process.exit(1);
}

const inputPath = resolve(input);

if (!existsSync(inputPath)) {
  console.error(`Audio file not found: ${inputPath}`);
  process.exit(1);
}

if (extname(inputPath).toLowerCase() !== '.wav') {
  console.error('Please provide a .wav file.');
  process.exit(1);
}

mkdirSync('public', {recursive: true});
mkdirSync('out', {recursive: true});

const publicAudioPath = resolve('public', 'input.wav');
copyFileSync(inputPath, publicAudioPath);

const output = args[1] ?? `out/${basename(inputPath, extname(inputPath))}-visualizer.mp4`;
const title = args[2] ?? basename(inputPath, extname(inputPath));
const artist = args[3] ?? '';
const lyricsPath = args[4] ? resolve(args[4]) : null;

const parseLrcTimestamp = (timestamp) => {
  const match = timestamp.match(/^(\d+):(\d{2})(?:\.(\d{1,3}))?$/);

  if (!match) {
    return null;
  }

  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const fraction = Number((match[3] ?? '0').padEnd(3, '0'));

  return minutes * 60 + seconds + fraction / 1000;
};

const parseLyricsFile = (filePath) => {
  if (!filePath) {
    return [];
  }

  if (!existsSync(filePath)) {
    console.error(`Lyrics file not found: ${filePath}`);
    process.exit(1);
  }

  const extension = extname(filePath).toLowerCase();
  const raw = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');

  if (extension === '.json') {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      console.error('Lyrics JSON must be an array of { "start": number, "text": string }.');
      process.exit(1);
    }

    return parsed
      .filter((line) => typeof line?.start === 'number' && typeof line?.text === 'string')
      .sort((a, b) => a.start - b.start);
  }

  if (extension === '.lrc') {
    const timedLines = [];

    for (const rawLine of raw.split(/\r?\n/)) {
      const timestamps = [...rawLine.matchAll(/\[(\d+:\d{2}(?:\.\d{1,3})?)\]/g)];
      const text = rawLine.replace(/\[[^\]]+\]/g, '').trim();

      if (timestamps.length === 0 || text.length === 0) {
        continue;
      }

      for (const timestamp of timestamps) {
        const start = parseLrcTimestamp(timestamp[1]);

        if (start !== null) {
          timedLines.push({start, text});
        }
      }
    }

    return timedLines.sort((a, b) => a.start - b.start);
  }

  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text, index) => ({
      start: index * 4,
      text,
    }));
};

const lyrics = parseLyricsFile(lyricsPath);

const propsPath = resolve('out', 'visualizer-props.json');
writeFileSync(
  propsPath,
  JSON.stringify(
    {
      audioSrc: 'input.wav',
      title,
      artist,
      lyrics,
      accentColor: '#12d6c8',
      secondaryColor: '#ffb84c',
      backgroundColor: '#101318',
    },
    null,
    2
  )
);

const result = spawnSync(
  'npx',
  [
    'remotion',
    'render',
    'src/index.tsx',
    'MusicVisualizer',
    output,
    '--props',
    propsPath,
  ],
  {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }
);

process.exit(result.status ?? 1);
