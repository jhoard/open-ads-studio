import sharp from "sharp";

/** An existing cutout has substantial clear background and a usable opaque subject. */
export async function hasProductAlpha(png: Buffer): Promise<boolean> {
  if (!(await sharp(png).metadata()).hasAlpha) return false;
  const { data: alpha, info } = await sharp(png).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  let clear = 0, opaque = 0, clearBorder = 0, border = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const value = alpha[y * info.width + x];
    if (value < 16) clear++;
    if (value >= 128) opaque++;
    if (x === 0 || y === 0 || x === info.width - 1 || y === info.height - 1) { border++; if (value < 16) clearBorder++; }
  }
  return clear >= alpha.length * .01 && opaque >= alpha.length * .01 && clearBorder >= border * .1;
}

/** Segmentation may remove pixels, but must never make hidden upload RGB visible. */
export async function respectSourceAlpha(cutout: Buffer, photo: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(cutout).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const original = await sharp(photo).ensureAlpha().resize(info.width, info.height, { fit: "fill" }).extractChannel(3).raw().toBuffer();
  for (let i = 0; i < original.length; i++) data[i * 4 + 3] = Math.min(data[i * 4 + 3], original[i]);
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}
