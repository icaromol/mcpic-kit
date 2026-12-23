export type RgbaImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

export function invert({ width, height, data }: RgbaImage): RgbaImage {
  if (data.length !== width * height * 4) {
    throw new Error("data length must be width * height * 4");
  }
  const inverted = data.map((value, i) => (i % 4 === 3 ? value : 255 - value));
  return { width, height, data: inverted };
}
