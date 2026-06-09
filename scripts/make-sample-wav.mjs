import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const sampleRate = 44100;
const durationSeconds = 8;
const channels = 1;
const bitsPerSample = 16;
const sampleCount = sampleRate * durationSeconds;
const byteRate = (sampleRate * channels * bitsPerSample) / 8;
const blockAlign = (channels * bitsPerSample) / 8;
const dataSize = sampleCount * blockAlign;
const buffer = Buffer.alloc(44 + dataSize);

buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(channels, 22);
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(byteRate, 28);
buffer.writeUInt16LE(blockAlign, 32);
buffer.writeUInt16LE(bitsPerSample, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);

for (let i = 0; i < sampleCount; i++) {
  const t = i / sampleRate;
  const beat = 0.5 + 0.5 * Math.sin(Math.PI * 2 * 1.7 * t);
  const tone =
    Math.sin(Math.PI * 2 * 110 * t) * 0.42 +
    Math.sin(Math.PI * 2 * 220 * t) * 0.25 +
    Math.sin(Math.PI * 2 * 440 * t) * 0.18 * beat +
    Math.sin(Math.PI * 2 * 880 * t) * 0.1 * Math.sin(Math.PI * 2 * 0.25 * t);
  const envelope = Math.min(1, t * 2) * Math.min(1, (durationSeconds - t) * 2);
  const sample = Math.max(-1, Math.min(1, tone * envelope));
  buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
}

mkdirSync('public', {recursive: true});
writeFileSync(resolve('public', 'input.wav'), buffer);
console.log('Wrote public/input.wav');
