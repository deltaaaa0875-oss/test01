/* QR Model 2, version 5-L, byte mode, mask 0. Supports up to 106 UTF-8 bytes. */
function drawQR(canvas, value) {
  const bytes = new TextEncoder().encode(value);
  if (bytes.length > 106) return false;

  const size = 37;
  const data = [];
  const append = (number, count) => {
    for (let bit = count - 1; bit >= 0; bit--) data.push((number >>> bit) & 1);
  };
  append(4, 4);
  append(bytes.length, 8);
  for (const byte of bytes) append(byte, 8);
  append(0, 4);
  while (data.length % 8) data.push(0);
  for (let pad = 0; data.length < 864; pad++) append(pad % 2 ? 17 : 236, 8);

  const words = [];
  for (let i = 0; i < data.length; i += 8) {
    words.push(data.slice(i, i + 8).reduce((word, bit) => (word << 1) | bit, 0));
  }
  const multiply = (left, right) => {
    let result = 0;
    while (right) {
      if (right & 1) result ^= left;
      right >>>= 1;
      left <<= 1;
      if (left & 256) left ^= 285;
    }
    return result;
  };
  let generator = [1];
  for (let i = 0, root = 1; i < 26; i++, root = multiply(root, 2)) {
    const next = Array(generator.length + 1).fill(0);
    generator.forEach((coefficient, j) => {
      next[j] ^= coefficient;
      next[j + 1] ^= multiply(coefficient, root);
    });
    generator = next;
  }
  const remainder = [...words, ...Array(26).fill(0)];
  for (let i = 0; i < words.length; i++) {
    const factor = remainder[i];
    generator.forEach((coefficient, j) => { remainder[i + j] ^= multiply(coefficient, factor); });
  }
  for (const word of remainder.slice(words.length)) append(word, 8);

  const modules = Array.from({ length: size }, () => Array(size).fill(null));
  const set = (x, y, dark) => { modules[y][x] = Number(dark); };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      if (modules[cy + y]?.[cx + x] === undefined) continue;
      const distance = Math.max(Math.abs(x), Math.abs(y));
      set(cx + x, cy + y, distance !== 2 && distance !== 4);
    }
  }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
    set(30 + x, 30 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }
  const format = i => (0x77c4 >>> i) & 1;
  for (let i = 0; i < 6; i++) set(8, i, format(i));
  set(8, 7, format(6));
  set(8, 8, format(7));
  set(7, 8, format(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, format(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, format(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, format(i));
  set(8, size - 8, true);

  let index = 0;
  let upwards = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right--;
    for (let offset = 0; offset < size; offset++) {
      const y = upwards ? size - 1 - offset : offset;
      for (let x = right; x > right - 2; x--) {
        if (modules[y][x] === null) set(x, y, (data[index++] ?? 0) ^ Number((x + y) % 2 === 0));
      }
    }
    upwards = !upwards;
  }

  const scale = 5;
  canvas.width = canvas.height = (size + 8) * scale;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#161912";
  modules.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) context.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
  }));
  return true;
}
