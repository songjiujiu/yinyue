import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, extname, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const args = process.argv.slice(2);

const usage = `
Usage:
  npm run render:wav -- ./song.wav [out/video.mp4] [title] [artist] [lyrics.txt] [cover.png]

Examples:
  npm run render:wav -- ./my-track.wav
  npm run render:wav -- ./my-track.wav out/my-track.mp4 "My Track" "Artist Name"
  npm run render:wav -- ./my-track.wav out/my-track.mp4 "My Track" "Artist Name" ./lyrics.lrc ./cover.png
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
const coverPath = args[5] ? resolve(args[5]) : null;

const getWavDurationSeconds = (filePath) => {
  const file = readFileSync(filePath);

  if (file.toString('ascii', 0, 4) !== 'RIFF' || file.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }

  let byteRate = null;
  let dataSize = null;
  let offset = 12;

  while (offset + 8 <= file.length) {
    const chunkId = file.toString('ascii', offset, offset + 4);
    const chunkSize = file.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;

    if (chunkId === 'fmt ' && chunkStart + 12 <= file.length) {
      byteRate = file.readUInt32LE(chunkStart + 8);
    }

    if (chunkId === 'data') {
      dataSize = chunkSize;
      break;
    }

    offset = chunkStart + chunkSize + (chunkSize % 2);
  }

  if (!byteRate || !dataSize) {
    return null;
  }

  return dataSize / byteRate;
};

const formatLrcTimestamp = (seconds) => {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  const wholeSeconds = Math.floor(clamped % 60);
  const hundredths = Math.floor((clamped - Math.floor(clamped)) * 100);

  return `${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}.${String(
    hundredths
  ).padStart(2, '0')}`;
};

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

const parseLyricsFile = (filePath, durationSeconds) => {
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

  if (extension === '.lrc' || /\[\d+:\d{2}(?:\.\d{1,3})?\]/.test(raw)) {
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

  const plainLines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^\[[^\]]+\]$/.test(line));

  const startOffset = 7;
  const endPadding = 10;
  const usableDuration = Math.max(plainLines.length * 2.2, (durationSeconds ?? 0) - startOffset - endPadding);
  const step = plainLines.length > 0 ? usableDuration / plainLines.length : 4;

  return plainLines.map((text, index) => ({
    start: startOffset + index * step,
    end: startOffset + (index + 1) * step,
    text,
  }));
};

const durationSeconds = getWavDurationSeconds(inputPath);
const lyrics = parseLyricsFile(lyricsPath, durationSeconds);
let coverSrc = '';

if (lyrics.length > 0) {
  const generatedLrcPath = resolve('out', 'generated-lyrics.lrc');
  writeFileSync(
    generatedLrcPath,
    lyrics.map((line) => `[${formatLrcTimestamp(line.start)}]${line.text}`).join('\n'),
    'utf8'
  );
}

if (coverPath) {
  if (!existsSync(coverPath)) {
    console.error(`Cover image not found: ${coverPath}`);
    process.exit(1);
  }

  const coverExt = extname(coverPath).toLowerCase() || '.png';
  const publicCoverName = `cover${coverExt}`;
  const publicCoverPath = resolve('public', publicCoverName);
  copyFileSync(coverPath, publicCoverPath);
  coverSrc = publicCoverName;
}

const propsPath = resolve('out', 'visualizer-props.json');
writeFileSync(
  propsPath,
  JSON.stringify(
    {
      audioSrc: 'input.wav',
      title,
      artist,
      lyrics,
      coverSrc,
      accentColor: '#b85cff',
      secondaryColor: '#dfe6b1',
      backgroundColor: '#050307',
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
