export const GHOST_SAMPLE_HZ = 12.5;
export const GHOST_SAMPLE_INTERVAL = 1 / GHOST_SAMPLE_HZ;
export const GHOST_MAX_FRAMES = 1500;
export const GHOST_MAGIC = 0x4647;
export const GHOST_VERSION = 1;

const HEADER_BYTES = 12;
const FRAME_BYTES = 6;
const POS_SCALE = 100;
const PITCH_SCALE = 1000;
const B64_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LUT = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_ALPHA.length; i += 1) B64_LUT[B64_ALPHA.charCodeAt(i)] = i;

export interface GhostSample {
  x: number;
  y: number;
  pitch: number;
}

export interface GhostRecording {
  version: number;
  sampleHz: number;
  duration: number;
  cargoRemaining: number;
  frames: GhostSample[];
}

function clampInt16(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-32768, Math.min(32767, Math.round(value)));
}

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const trip = (b0 << 16) | (b1 << 8) | b2;
    out += B64_ALPHA[(trip >> 18) & 63];
    out += B64_ALPHA[(trip >> 12) & 63];
    out += has1 ? B64_ALPHA[(trip >> 6) & 63] : '=';
    out += has2 ? B64_ALPHA[trip & 63] : '=';
  }
  return out;
}

export function base64ToBytes(b64: string): Uint8Array | null {
  if (typeof b64 !== 'string' || b64.length === 0 || b64.length % 4 !== 0) return null;
  let pad = 0;
  if (b64.endsWith('==')) pad = 2;
  else if (b64.endsWith('=')) pad = 1;

  const byteLen = (b64.length / 4) * 3 - pad;
  const out = new Uint8Array(byteLen);
  let outIdx = 0;

  for (let i = 0; i < b64.length; i += 4) {
    const c0 = b64.charCodeAt(i);
    const c1 = b64.charCodeAt(i + 1);
    const c2 = b64.charCodeAt(i + 2);
    const c3 = b64.charCodeAt(i + 3);
    const isLast = i + 4 === b64.length;
    const v0 = c0 < 128 ? B64_LUT[c0] : -1;
    const v1 = c1 < 128 ? B64_LUT[c1] : -1;
    const v2 = isLast && pad === 2 && c2 === 61 ? 0 : c2 < 128 ? B64_LUT[c2] : -1;
    const v3 = isLast && pad >= 1 && c3 === 61 ? 0 : c3 < 128 ? B64_LUT[c3] : -1;
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return null;
    if (isLast && pad === 2 && c2 !== 61) return null;

    const trip = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[outIdx++] = (trip >> 16) & 0xff;
    if (outIdx < byteLen) out[outIdx++] = (trip >> 8) & 0xff;
    if (outIdx < byteLen) out[outIdx++] = trip & 0xff;
  }
  return out;
}

export function encodeGhost(recording: GhostRecording): string {
  const frameCount = Math.min(recording.frames.length, GHOST_MAX_FRAMES);
  const bytes = new Uint8Array(HEADER_BYTES + frameCount * FRAME_BYTES);
  const view = new DataView(bytes.buffer);

  view.setUint16(0, GHOST_MAGIC, true);
  view.setUint8(2, GHOST_VERSION);
  view.setUint8(3, Math.max(0, Math.min(255, Math.round(recording.cargoRemaining))));
  view.setUint32(4, Math.max(0, Math.round(recording.duration * 1000)), true);
  view.setUint16(8, frameCount, true);
  view.setUint16(10, 0, true);

  let prevX = 0;
  let prevY = 0;
  let prevP = 0;

  for (let i = 0; i < frameCount; i += 1) {
    const f = recording.frames[i];
    const qx = clampInt16(f.x * POS_SCALE);
    const qy = clampInt16(f.y * POS_SCALE);
    const qp = clampInt16(f.pitch * PITCH_SCALE);
    const dx = i === 0 ? qx : clampInt16(qx - prevX);
    const dy = i === 0 ? qy : clampInt16(qy - prevY);
    const dp = i === 0 ? qp : clampInt16(qp - prevP);

    const offset = HEADER_BYTES + i * FRAME_BYTES;
    view.setInt16(offset, dx, true);
    view.setInt16(offset + 2, dy, true);
    view.setInt16(offset + 4, dp, true);

    prevX = i === 0 ? dx : prevX + dx;
    prevY = i === 0 ? dy : prevY + dy;
    prevP = i === 0 ? dp : prevP + dp;
  }

  return bytesToBase64(bytes);
}

export function decodeGhost(encoded: string): GhostRecording | null {
  const bytes = base64ToBytes(encoded);
  if (!bytes || bytes.byteLength < HEADER_BYTES) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(0, true) !== GHOST_MAGIC) return null;
  const version = view.getUint8(2);
  if (version !== GHOST_VERSION) return null;

  const cargoRemaining = view.getUint8(3);
  const duration = view.getUint32(4, true) / 1000;
  const frameCount = view.getUint16(8, true);
  if (frameCount > GHOST_MAX_FRAMES || bytes.byteLength !== HEADER_BYTES + frameCount * FRAME_BYTES) {
    return null;
  }

  const frames: GhostSample[] = new Array(frameCount);
  let qx = 0;
  let qy = 0;
  let qp = 0;

  for (let i = 0; i < frameCount; i += 1) {
    const offset = HEADER_BYTES + i * FRAME_BYTES;
    qx += view.getInt16(offset, true);
    qy += view.getInt16(offset + 2, true);
    qp += view.getInt16(offset + 4, true);
    frames[i] = { x: qx / POS_SCALE, y: qy / POS_SCALE, pitch: qp / PITCH_SCALE };
  }

  return { version, sampleHz: GHOST_SAMPLE_HZ, duration, cargoRemaining, frames };
}

export function sampleGhostAtTime(recording: GhostRecording, elapsedSec: number): GhostSample | null {
  const frames = recording.frames;
  if (frames.length === 0) return null;
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return { ...frames[0] };

  const maxTime = (frames.length - 1) * GHOST_SAMPLE_INTERVAL;
  if (elapsedSec >= maxTime) return { ...frames[frames.length - 1] };

  const exactIdx = elapsedSec * GHOST_SAMPLE_HZ;
  const i0 = Math.floor(exactIdx);
  const i1 = Math.min(frames.length - 1, Math.ceil(exactIdx));
  if (i0 === i1) return { ...frames[i0] };

  const alpha = exactIdx - i0;
  const a = frames[i0];
  const b = frames[i1];
  return {
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    pitch: a.pitch + (b.pitch - a.pitch) * alpha,
  };
}

/** Records vehicle motion at 12.5Hz for delta-compressed binary ghost persistence. */
export class GhostRecorder {
  private frames: GhostSample[] = [];
  private active = false;
  private hasFirstFrame = false;
  private accumulator = 0;
  private elapsed = 0;

  start(): void {
    this.frames = [];
    this.accumulator = 0;
    this.elapsed = 0;
    this.hasFirstFrame = false;
    this.active = true;
  }

  record(dt: number, sample: GhostSample): void {
    if (!this.active || !Number.isFinite(dt) || dt < 0 || this.frames.length >= GHOST_MAX_FRAMES) return;

    if (!this.hasFirstFrame) {
      this.frames.push({ x: sample.x, y: sample.y, pitch: sample.pitch });
      this.hasFirstFrame = true;
      if (dt <= 0) return;
    }

    this.elapsed += dt;
    this.accumulator += dt;
    while (this.accumulator >= GHOST_SAMPLE_INTERVAL && this.frames.length < GHOST_MAX_FRAMES) {
      this.accumulator -= GHOST_SAMPLE_INTERVAL;
      this.frames.push({ x: sample.x, y: sample.y, pitch: sample.pitch });
    }
  }

  stop(finalTimeSec: number, cargoRemaining: number, finalSample?: GhostSample): GhostRecording {
    this.active = false;
    if (finalSample && this.frames.length < GHOST_MAX_FRAMES) {
      const last = this.frames[this.frames.length - 1];
      const changed = !last || Math.abs(finalSample.x - last.x) > 0.01 || Math.abs(finalSample.y - last.y) > 0.01;
      if (changed) this.frames.push({ x: finalSample.x, y: finalSample.y, pitch: finalSample.pitch });
    }
    const duration = Math.max(0, Number.isFinite(finalTimeSec) ? finalTimeSec : this.elapsed);
    return {
      version: GHOST_VERSION,
      sampleHz: GHOST_SAMPLE_HZ,
      duration,
      cargoRemaining: Math.max(0, Math.floor(cargoRemaining)),
      frames: this.frames.map((f) => ({ ...f })),
    };
  }

  reset(): void {
    this.active = false;
    this.hasFirstFrame = false;
    this.accumulator = 0;
    this.elapsed = 0;
    this.frames = [];
  }

  isRecording(): boolean { return this.active; }
  getFrameCount(): number { return this.frames.length; }
}
