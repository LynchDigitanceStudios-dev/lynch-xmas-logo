const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const PNG = require('png-js');

const SRC = process.argv[2] || path.join(__dirname, 'variant-half-cover-source.png');
const OUT = __dirname;

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function decode(file) {
  return new Promise((res) => {
    const png = PNG.load(file);
    png.decode((data) => res({ width: png.width, height: png.height, data }));
  });
}

async function main() {
  const img = await decode(SRC);
  const { width: W, height: H, data } = img;

  const out = Buffer.from(data);
  const visited = new Uint8Array(W * H);
  const stack = [];
  const isBg = (i) => {
    const o = i * 4;
    return Math.max(out[o], out[o + 1], out[o + 2]) <= 26;
  };
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const i = stack.pop();
    if (visited[i]) continue;
    visited[i] = 1;
    if (!isBg(i)) continue;
    out[i * 4 + 3] = 0;
    const x = i % W, y = (i / W) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
  let cleared = 0;
  for (let i = 0; i < W * H; i++) if (out[i * 4 + 3] === 0) cleared++;
  console.log('keyed', cleared, `(${(cleared / (W * H) * 100).toFixed(1)}%)`);

  function resize(src, sw, sh, tw, th) {
    const dst = Buffer.alloc(tw * th * 4);
    const sx = sw / tw, sy = sh / th;
    const acc = new Float64Array(tw * th * 4);
    for (let y = 0; y < sh; y++) {
      const ty0 = y / sy, ty1 = (y + 1) / sy;
      for (let x = 0; x < sw; x++) {
        const tx0 = x / sx, tx1 = (x + 1) / sx;
        const o = (y * sw + x) * 4;
        const a = src[o + 3] / 255;
        const r = src[o] * a, g = src[o + 1] * a, b = src[o + 2] * a;
        for (let ty = Math.floor(ty0); ty < Math.ceil(ty1); ty++) {
          const wy = Math.min(ty + 1, ty1) - Math.max(ty, ty0);
          if (wy <= 0) continue;
          for (let tx = Math.floor(tx0); tx < Math.ceil(tx1); tx++) {
            const wx = Math.min(tx + 1, tx1) - Math.max(tx, tx0);
            if (wx <= 0) continue;
            const wgt = wx * wy;
            const d = (ty * tw + tx) * 4;
            acc[d] += r * wgt; acc[d + 1] += g * wgt; acc[d + 2] += b * wgt; acc[d + 3] += src[o + 3] * wgt;
          }
        }
      }
    }
    for (let i = 0; i < tw * th; i++) {
      const d = i * 4;
      const a = acc[d + 3];
      if (a > 0) {
        dst[d] = Math.min(255, Math.round(acc[d] / (a / 255)));
        dst[d + 1] = Math.min(255, Math.round(acc[d + 1] / (a / 255)));
        dst[d + 2] = Math.min(255, Math.round(acc[d + 2] / (a / 255)));
        dst[d + 3] = Math.round(a);
      }
    }
    return dst;
  }

  fs.mkdirSync(OUT, { recursive: true });
  fs.copyFileSync(SRC, path.join(OUT, 'logo-xmas-full-1024.png'));
  fs.writeFileSync(path.join(OUT, 'logo-xmas-transparent-1024.png'), encodePNG(W, H, out));

  for (const s of [512, 256, 64]) {
    fs.writeFileSync(path.join(OUT, `logo-xmas-${s}.png`), encodePNG(s, s, resize(out, W, H, s, s)));
  }

  const iconSizes = [16, 32, 48];
  const pngs = iconSizes.map((s) => encodePNG(s, s, resize(out, W, H, s, s)));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(iconSizes.length, 4);
  const entries = [];
  let offset = 6 + 16 * iconSizes.length;
  iconSizes.forEach((s, i) => {
    const e = Buffer.alloc(16);
    e[0] = s; e[1] = s; e[2] = 0; e[3] = 0;
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(pngs[i].length, 8);
    e.writeUInt32LE(offset, 12);
    offset += pngs[i].length;
    entries.push(e);
  });
  fs.writeFileSync(path.join(OUT, 'favicon.ico'), Buffer.concat([header, ...entries, ...pngs]));

  console.log('done');
  for (const f of fs.readdirSync(OUT)) console.log(f, fs.statSync(path.join(OUT, f)).size);
}

main().catch((e) => { console.error(e); process.exit(1); });
