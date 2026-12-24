const hex = (list) => list.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));

export const PALETTES = {
  pico8: hex('000000 1d2b53 7e2553 008751 ab5236 5f574f c2c3c7 fff1e8 ff004d ffa300 ffec27 00e436 29adff 83769c ff77a8 ffccaa'),
  gameboy: hex('0f380f 306230 8bac0f 9bbc0f'),
  nes: hex('000000 7c7c7c bcbcbc fcfcfc 0000bc 0078f8 3cbcfc a4e4fc 4428bc 6844fc 9878f8 d800cc f878f8 a80020 e40058 f85898 a81000 f83800 f87858 881400 e45c10 fca044 fce0a8 503000 ac7c00 f8b800 f8d878 007800 00b800 58d854 b8f8b8 004058 008888 00e8d8'),
};
