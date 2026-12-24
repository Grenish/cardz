/** Code 39, the barcode on tickets and staff passes. Nine bars and spaces a letter, `1` for wide. */
const SET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. *";
const BARS = [
  "000110100", "100100001", "001100001", "101100000", "000110001", "100110000", "001110000", "000100101", "100100100", "001100100",
  "100001001", "001001001", "101001000", "000011001", "100011000", "001011000", "000001101", "100001100", "001001100", "000011100",
  "100000011", "001000011", "101000010", "000010011", "100010010", "001010010", "000000111", "100000110", "001000110", "000010110",
  "110000001", "011000001", "111000000", "010010001", "110010000", "011010000", "010000101", "110000100", "011000100", "010010100",
];

/** Bars as [start, width] in units of the narrowest one, and the total. Letters the code can't hold are left out. */
export function code39(text: string): { bars: [number, number][]; total: number } {
  const clean = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^0-9A-Z\-. ]+/g, "").trim();
  const bars: [number, number][] = [];
  let at = 0;
  for (const ch of `*${clean}*`) {
    [...BARS[SET.indexOf(ch)]].forEach((wide, i) => {
      const w = wide === "1" ? 2.6 : 1;
      if (i % 2 === 0) bars.push([at, w]);
      at += w;
    });
    at += 1;
  }
  return { bars, total: at - 1 };
}
