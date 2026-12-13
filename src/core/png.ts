// Minimal PNG writer for clearly labelled synthetic start images.
import { deflateSync } from 'node:zlib';

function crc32(buf: Uint8Array): number {
  let c: number;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ (buf[n] as number)) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, Buffer.from(data), crc]);
}

/** Draws a tilted rectangle ("box") on a plain background. `tiltDeg` positive = leans right. */
export function syntheticBoxPng(width: number, height: number, tiltDeg: number, seedShade = 0, heightToWidth = 2): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  const cx = width / 2, base = height * 0.8, bw = width * 0.12, bh = bw * heightToWidth;
  const a = (tiltDeg * Math.PI) / 180;
  // pivot = lower right corner for a right lean
  const px = cx + bw / 2, py = base;
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      let r = 235 - seedShade, g = 235 - seedShade, b = 230 - seedShade;
      if (y > base) { r = 150; g = 110; b = 70; }
      // inverse-rotate the point about the pivot into box coordinates
      const dx = x - px, dy = y - py;
      const ux = dx * ca + dy * sa;
      const uy = -dx * sa + dy * ca;
      if (ux >= -bw && ux <= 0 && uy >= -bh && uy <= 0) { r = 190; g = 150; b = 100; }
      const o = y * (width * 3 + 1) + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}
