// node build.js <app 폴더> <출력 파일>         오프라인용 한 파일
// node build.js <app 폴더> <출력 폴더> --pack   Mac 앱이 내려받는 꾸러미(index.html, fonts.js). 글꼴과 샘플 책의 그림은 거의 바뀌지 않으므로 fonts.js에 함께 담아 따로 둔다
const fs = require('fs'), path = require('path'), [dir, out, pack] = process.argv.slice(2);
const rd = f => fs.readFileSync(path.join(dir, f), 'utf8'), safe = s => s.replace(/<\/script/gi, '<\\/script');
const h = rd('index.html').replace(/<script src="([^"]+)"><\/script>/g, (_, f) => {
  if (pack && f === 'vendor/fonts.js') return '<script src="fonts.js"></script>';
  if (pack && f === 'vendor/art.js') return '';
  const worker = f === 'app.js' ? `<script type="text/plain" id="pdf-worker">${safe(rd('vendor/pdf.worker.min.js'))}</script>\n` : '';
  return `${worker}<script>${safe(rd(f))}</script>`;
});
if (pack) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'index.html'), h); fs.writeFileSync(path.join(out, 'fonts.js'), rd('vendor/fonts.js') + '\n' + rd('vendor/art.js')); }
else fs.writeFileSync(out, h);
