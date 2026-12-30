const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const packageJson=JSON.parse(read('package.json'));
const panda=require('../panda.js');
const OFFICIAL_SHA='fd8d593e7527d7b0e12e492ad7e389a3257b41caca16b1ee7453a062fd3971b2';

test('版本号与许可页脚',()=>{
  assert.equal(packageJson.version,'1.1.0');
  assert.equal(packageJson.name,'pandao-suppliers');
  const html=read('index.html');
  assert.match(html,/供应商评分比较器/);
  assert.match(read('ui.js'),/个人与非商用免费/);
  assert.match(read('ui.js'),/tianchaodaxing@gmail\.com/);
  assert.match(read('ui.js'),/Free for personal and non-commercial use/);
});

test('3D 熊猫原图 SHA-256 一致',()=>{
  const b64=panda.dataUri.replace(/^data:image\/png;base64,/,'');
  const bytes=Buffer.from(b64,'base64');
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),OFFICIAL_SHA);
  assert.equal(panda.sha256,OFFICIAL_SHA);
  assert.match(read('editor.js'),/PandaoPanda/);
});

test('零外部请求：没有远程脚本、样式或字体',()=>{
  const files=['index.html','style.css','extended.css','ui.js','editor.js','app.js','planning.js','core.js','i18n.js'];
  for(const f of files){
    const text=read(f);
    assert.equal(/<script[^>]+src=["']https?:/i.test(text),false,f+' 引用了远程脚本');
    assert.equal(/<link[^>]+href=["']https?:/i.test(text),false,f+' 引用了远程样式');
    assert.equal(/@import\s+url\(/i.test(text),false,f+' 引用了远程样式表');
    assert.equal(/fonts\.googleapis|cdn\.|unpkg\.|jsdelivr/i.test(text),false,f+' 引用了公共 CDN');
  }
  assert.match(read('index.html'),/href="data:,"/);
});

test('打印样式为白底 A4',()=>{
  const css=read('style.css');
  assert.match(css,/@media print/);
  assert.match(css,/@page/);
  assert.match(css,/size: A4/);
  const printBlock=css.slice(css.indexOf('@media print'));
  assert.match(printBlock,/background: #fff !important/);
  assert.match(printBlock,/color: #111 !important/);
  assert.match(printBlock,/\.sidebar/);
  assert.match(printBlock,/\.input-col/);
  assert.match(printBlock,/display: none !important/);
});

test('方案 B 明净白瓷配色',()=>{
  const css=read('style.css');
  assert.match(css,/--canvas: #f6f7f9/i);
  assert.match(css,/--card: #ffffff/i);
  assert.match(css,/--royal: #2563eb/i);
  assert.match(css,/backdrop-filter: blur/);
  assert.match(css,/\.sidebar/);
});

test('实时重算、预设、撤销与界面无演示数据徽标',()=>{
  const editor=read('editor.js');
  assert.match(editor,/function schedule\(/);
  assert.match(editor,/records\.length>500/);
  assert.match(editor,/150/);
  assert.match(editor,/function snapshot\(/);
  assert.match(editor,/function undoLast\(/);
  assert.match(editor,/撤销上一步/);
  assert.match(editor,/markEdited/);
  assert.match(editor,/U\.presets\(/);
  assert.equal(/invalidate\(\)/.test(editor),false);
  const ui=read('ui.js');
  assert.doesNotMatch(ui,/demo-badge/);
  assert.doesNotMatch(ui,/演示数据|示例资料/);
  assert.match(ui,/isDemo/);
  assert.match(ui,/copyText/);
});
