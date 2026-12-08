// 画像の明るさを測る：node team/tools/lum.js <png> <y0割合> <y1割合>
// 指定した縦の範囲（0〜1）の平均輝度 (0.2126R+0.7152G+0.0722B)/255 を出す
const { chromium } = require('playwright'); const fs = require('fs');
const [, , PNG, Y0 = '0', Y1 = '1'] = process.argv;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const url = 'data:image/png;base64,' + fs.readFileSync(PNG).toString('base64');
  const v = await p.evaluate(async ([url, y0, y1]) => {
    const im = new Image(); im.src = url; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const a = Math.floor(c.height * y0), h = Math.max(1, Math.floor(c.height * y1) - a);
    const d = g.getImageData(0, a, c.width, h).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return s / (d.length / 4) / 255;
  }, [url, +Y0, +Y1]);
  console.log(v.toFixed(3)); await b.close();
})();
