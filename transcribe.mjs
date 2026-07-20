// 语音转文字工具 — 使用 Whisper 本地运行
import { pipeline, env } from '@xenova/transformers';
import wavefile from 'wavefile';
import ffmpegPath from '@ffmpeg-installer/ffmpeg';
import ffmpeg from 'fluent-ffmpeg';
import { readFileSync, unlinkSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

ffmpeg.setFfmpegPath(ffmpegPath.path);
env.remoteHost = 'https://hf-mirror.com/';

const audioPath = process.argv[2];
if (!audioPath) {
  console.log('用法: node transcribe.mjs <音频文件路径>');
  process.exit(1);
}

console.log('🎤 加载 Whisper 模型...');
const startTime = Date.now();
const transcriber = await pipeline('automatic-speech-recognition', 'Xenova/whisper-small');
console.log(`✅ 模型就绪 (${((Date.now() - startTime) / 1000).toFixed(0)}s)`);

// 1. 用 ffmpeg 把 m4a 转成 wav
console.log('🔄 转换音频格式...');
const wavPath = join(tmpdir(), 'transcribe_temp.wav');
await new Promise((resolve, reject) => {
  ffmpeg(audioPath)
    .toFormat('wav')
    .audioFrequency(16000)
    .audioChannels(1)
    .output(wavPath)
    .on('end', resolve)
    .on('error', reject)
    .run();
});

// 2. 读取 wav 并转为 Float32Array
const buffer = readFileSync(wavPath);
const wav = new wavefile.WaveFile(buffer);
wav.toBitDepth('32f');
const audioData = wav.getSamples();
const floatData = audioData instanceof Float64Array
  ? new Float32Array(audioData)
  : (audioData.length === 1 ? audioData[0] : audioData);

// 3. 转写
console.log('📝 正在转写...');
const result = await transcriber(floatData, {
  language: 'zh',
  task: 'transcribe',
  chunk_length_s: 30,
  stride_length_s: 5,
});

// 清理临时文件
try { unlinkSync(wavPath); } catch {}

console.log('');
console.log('═══════════════════════════════════════');
console.log('           转 写 结 果');
console.log('═══════════════════════════════════════');
console.log('');
console.log(result.text);
console.log('');
console.log('═══════════════════════════════════════');
console.log(`⏱️ 耗时 ${((Date.now() - startTime) / 1000).toFixed(0)} 秒`);
