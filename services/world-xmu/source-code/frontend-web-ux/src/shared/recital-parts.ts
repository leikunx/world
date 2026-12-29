// One MPEG-1 Layer III frame contains 1,152 samples at 48 kHz.
// Keep the first request small. Subsequent requests can use more of the
// 98 KB part budget without delaying the start of a selected performance.
export const secondsPerFrame = 1152 / 48000;
export const historyFrames = 8;
const section = 240;
export function partFrame(index: number) {
  return index === 0 ? 0 : 200 + (index - 1) * section;
}
export function partTime(index: number) {
  return partFrame(index) * secondsPerFrame;
}

// 48 kHz MPEG-1 Layer III, no padding. VBR means every frame can have a
// different length (144 * bit rate / sample rate).
const kbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
export function nextFrame(data: Uint8Array, i: number) {
  const header = data[i + 2] ?? 0;
  const bytes = kbps[header >> 4]! * 3;
  if (data[i] !== 255 || data[i + 1] !== 251 || (header & 15) !== 4 || !bytes)
    throw Error("Expected a 48 kHz MP3 frame at " + i);
  if (i + bytes > data.length) throw Error("Truncated recording");
  return i + bytes;
}

// Keep the opening requests and incomplete tail unchanged. Five 240-frame
// sections cover six original 200-frame sections. Sending 248/248/248/248/208
// frames once makes the last file byte-identical to an original cached part.
// Each decoder input still starts eight frames before its playback time.
export function carriedFrames(index: number, count: number) {
  const position = ((index - 1) % 5) + 1;
  return index > 5 && index + 5 - position < count - 1 ? position * historyFrames : 0;
}

// decodeAudioData detaches its input. Save only the next section's compressed
// prefix, including its preroll, before handing off the exact decoder bytes.
export function playbackPart(
  data: Uint8Array<ArrayBuffer>,
  index: number,
  count: number,
  prefixes: Map<number, Uint8Array>,
) {
  if (carriedFrames(index, count)) {
    const prefix = prefixes.get(index);
    if (!prefix) throw Error("Missing recording history");
    const joined = new Uint8Array(prefix.length + data.length);
    joined.set(prefix);
    joined.set(data, prefix.length);
    data = joined;
  }
  if (!carriedFrames(index + 1, count)) return data;
  let end = 0;
  for (let i = 0; i < section; i++) end = nextFrame(data, end);
  const prefix = data.slice(end);
  for (let i = 0; i < historyFrames; i++) end = nextFrame(data, end);
  prefixes.set(index + 1, prefix);
  return end === data.length ? data : data.slice(0, end);
}
