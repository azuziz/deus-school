/* A small QR code maker for the «Get the app» page: one address in, the squares of its code out - drawn here, so no
   other service ever sees the page being opened. Bytes only, error correction M, versions 1-6 (106 characters).
   ISO/IEC 18004; the names of the steps are the standard's. */
window.DEUS_QR = (() => {
  "use strict";

  // version: [data bytes per block, blocks, correction bytes per block]
  const SIZES = [null, [16, 1, 10], [28, 1, 16], [44, 1, 26], [32, 2, 18], [43, 2, 24], [27, 4, 16]];

  // the field GF(256) the correction bytes are counted in
  const EXP = [], LOG = [];
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
  const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

  function correction(data, count) {
    let maker = [1];
    for (let i = 0; i < count; i++) maker = [...maker, 0].map((value, k) => value ^ times(maker[k - 1] || 0, EXP[i]));
    const rest = [...data, ...Array(count).fill(0)];
    for (let i = 0; i < data.length; i++) { const lead = rest[i]; maker.forEach((value, k) => { rest[i + k] ^= times(value, lead); }); }
    return rest.slice(data.length);
  }

  /** The bytes in the order they are drawn: length, text, filling, cut into blocks, each with its correction bytes. */
  function stream(text, version) {
    const [per, blocks, extra] = SIZES[version], room = per * blocks;
    let bits = `0100${text.length.toString(2).padStart(8, "0")}${text.map((byte) => byte.toString(2).padStart(8, "0")).join("")}0000`;
    bits = bits.slice(0, room * 8);
    bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, "0");
    const data = bits.match(/.{8}/g).map((byte) => parseInt(byte, 2));
    for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236);
    const parts = Array.from({ length: blocks }, (none, i) => data.slice(i * per, (i + 1) * per));
    const checks = parts.map((part) => correction(part, extra));
    const mixed = (lists, length) => Array.from({ length }, (none, i) => lists.map((list) => list[i])).flat();
    return [...mixed(parts, per), ...mixed(checks, extra)];
  }

  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2,
    (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

  function draw(bytes, version, mask) {
    const size = 17 + version * 4;
    const grid = Array.from({ length: size }, () => Array(size).fill(null));   // null: free, for the data
    const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) grid[y][x] = on ? 1 : 0; };
    const finder = (cx, cy) => { for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const ring = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, ring !== 2 && ring !== 4); } };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    if (version > 1) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(size - 7 + x, size - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
    // the format: correction M is 00, then the mask, with 10 bits that let a reader repair it
    let rest = mask;
    for (let i = 0; i < 10; i++) rest = rest << 1 ^ (rest >> 9) * 0x537;
    const format = (mask << 10 | rest) ^ 0x5412;
    const bit = (i) => format >> i & 1;
    for (let i = 0; i < 6; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, 1);
    // the data: two columns at a time, up and down, from the right
    const bits = bytes.map((byte) => byte.toString(2).padStart(8, "0")).join("");
    let at = 0, up = true;
    for (let right = size - 1; right > 0; right -= 2) {
      if (right === 6) right = 5;
      for (let k = 0; k < size; k++) {
        const y = up ? size - 1 - k : k;
        for (const x of [right, right - 1]) if (grid[y][x] === null) grid[y][x] = Number(bits[at++] || 0) ^ (MASKS[mask](x, y) ? 0 : 1);
      }
      up = !up;
    }
    return grid;
  }

  /** How hard a code is to read (the standard's four rules): the mask with the lowest number wins. */
  function trouble(grid) {
    const size = grid.length, lines = [...grid, ...grid.map((none, x) => grid.map((row) => row[x]))];
    let points = 0, dark = 0;
    for (const line of lines) {
      const text = line.join("");
      for (const run of text.match(/0{5,}|1{5,}/g) || []) points += run.length - 2;
      points += 40 * (text.match(/(?=10111010000|00001011101)/g) || []).length;
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      dark += grid[y][x];
      if (x && y && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) points += 3;
    }
    return points + 10 * Math.floor(Math.abs(dark * 20 / (size * size) - 10));
  }

  /** The rows of the code, 1 = dark. Null when the address is too long for it. */
  return (address) => {
    const text = [...new TextEncoder().encode(address)];
    const version = SIZES.findIndex((size) => size && size[0] * size[1] >= text.length + 2);
    if (version < 1) return null;
    const bytes = stream(text, version);
    return MASKS.map((none, mask) => draw(bytes, version, mask)).map((grid) => [trouble(grid), grid]).sort((a, b) => a[0] - b[0])[0][1];
  };
})();
