# Remotion WAV 音乐可视化

这个项目可以把 `.wav` 音乐渲染成竖屏 `9:16` 的 MP4 可视化视频，画面包含封面背景、环形频谱、底部柱状频谱、标题信息和可选歌词。

## 渲染

```powershell
npm run render:wav -- .\你的音乐.wav out\video.mp4 "歌曲标题" "作者名"
```

添加歌词和封面时，传入第 5、6 个参数：

```powershell
npm run render:wav -- .\你的音乐.wav out\video.mp4 "歌曲标题" "作者名" .\lyrics\example.lrc .\cover.png
```

歌词建议使用 `.lrc` 格式：

```text
[00:12.30]第一句歌词
[00:18.00]第二句歌词
[01:04.50]第三句歌词
```

也支持普通 `.txt`。普通文本没有精确时间轴时，程序会按整首歌时长自动均匀分配歌词。

## 预览

```powershell
npm run dev
```

## 测试样例

```powershell
npm run sample:wav
npm run render:wav -- public\input.wav out\sample-visualizer.mp4 "Sample WAV" "Remotion" .\lyrics\example.lrc
```

## 调整画面

主要视觉逻辑在 `src/MusicVisualizer.tsx`。`sampleCount` 和 `ringCount` 必须是 2 的幂，比如 `32`、`64`、`128`。
