const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const C=require("../compare.js");
const G=require("../chart.js");
const XLSX=require("../vendor/xlsx.full.min.js");
const root=path.join(__dirname,"..");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const by=(result,name)=>result.rows.find(r=>r.supplier===name);
const run=s=>C.compare(C.usable(s.rows).rows,s.weightsA,s.weightsB,s.floors);
const near=(a,b,gap=.011)=>assert.ok(Math.abs(a-b)<=gap,`${a} 和 ${b} 相差太多`);

test("v2 两套权重：同一批供应商同时排出两套名次",()=>{
  const result=run(C.starter());
  // 手算：青禾 95×45%+88×20%+62×25%+75×10%=83.35；云杉 66×20%+82×20%+95×45%+90×15%=85.85
  assert.deepEqual(result.byA.map(r=>[r.supplier,r.scoreA,r.rankA]),
    [["青禾供应",83.35,1],["松塔工厂",83,2],["石榴工坊",80,3],["云杉制造",78.85,4],["海螺供应",78.8,5]]);
  assert.deepEqual(result.byB.map(r=>[r.supplier,r.scoreB,r.rankB]),
    [["云杉制造",85.85,1],["松塔工厂",84.7,2],["石榴工坊",81.8,3],["青禾供应",75.75,4],["海螺供应",75.5,5]]);
  assert.equal(result.headGap,2.5);
  assert.equal(result.swapped.length,2);
});

test("v2 两套权重：改 B 不影响 A，两套一样时没有换位",()=>{
  const s=C.starter(),before=run(s);
  s.weightsB=C.clone(C.PRESETS.find(p=>p.id==="delivery").weights);
  const after=run(s);
  assert.deepEqual(after.byA.map(r=>r.scoreA),before.byA.map(r=>r.scoreA));
  assert.notDeepEqual(after.byB.map(r=>r.scoreB),before.byB.map(r=>r.scoreB));
  s.weightsB=C.clone(s.weightsA);
  const same=run(s);
  assert.equal(same.swapped.length,0);
  assert.equal(same.headGap,0);
  assert.ok(same.rows.every(r=>r.reason===null));
});

test("v2 换位原因：主因、方向和影响分对得上",()=>{
  const result=run(C.starter()),up=by(result,"云杉制造").reason,down=by(result,"青禾供应").reason;
  assert.deepEqual([up.from,up.to,up.up],[4,1,true]);
  assert.deepEqual([...up.rivals].sort(),["松塔工厂","石榴工坊","青禾供应"].sort());
  // (20−45)×(66−(95+80+74)/3)÷100 = 4.25
  assert.deepEqual([up.main.key,up.main.effect],["price",4.25]);
  assert.deepEqual([down.from,down.to,down.up],[1,4,false]);
  assert.deepEqual([down.main.key,down.main.effect],["price",-5.42]);
  assert.match(C.reasonText(up),/价格权重 45% → 20%.*劣势少扣 4\.25 分/);
  assert.match(C.reasonText(down),/优势少了 5\.42 分/);
  assert.equal(C.reasonTag(up),"价格拖分变少 +4.25");
});

test("v2 换位原因：随机 600 组，每次换位都找得到主因，影响分合计等于相对差距变化",()=>{
  let seed=20261230;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n;};
  let moved=0;
  for(let i=0;i<600;i++){
    const rows=Array.from({length:2+rnd(7)},(_,j)=>({supplier:"样品"+j,price:rnd(101),delivery:rnd(101),quality:rnd(101),service:rnd(101)}));
    const w=()=>{const v=C.DIMS.map(()=>1+rnd(60));return Object.fromEntries(C.DIMS.map((k,j)=>[k,v[j]]));};
    const result=C.compare(rows,w(),w(),{});
    assert.equal(result.rows.filter(r=>r.move!==0).length,result.swapped.length);
    for(const r of result.swapped){
      moved++;
      assert.ok(r.reason.rivals.length>0);
      assert.equal(r.reason.up,r.rankB<r.rankA);
      const own=result.rows.filter(o=>r.reason.rivals.includes(o.supplier)),avg=k=>own.reduce((a,o)=>a+o[k],0)/own.length;
      near(r.reason.total,(r.scoreB-avg("scoreB"))-(r.scoreA-avg("scoreA")),.05);
      const dir=r.reason.up?1:-1;
      assert.ok(dir*r.reason.main.effect>=0,"主因要和换位方向一致");
      assert.ok(r.reason.parts.every(p=>dir*p.effect<=dir*r.reason.main.effect));
    }
  }
  assert.ok(moved>300);
});

test("v2 必达线：单项没过线就示警，总分第一也不当首选",()=>{
  const result=run(C.starter()),first=result.byA[0];
  assert.equal(first.supplier,"青禾供应");
  assert.deepEqual(first.breaches,[{key:"quality",score:62,floor:70,gap:8}]);
  assert.equal(C.advice(first,result),"总分第一也不建议直接选为首选");
  assert.deepEqual(result.blocked.map(r=>r.supplier),["青禾供应","海螺供应"]);
  assert.equal(result.steady.supplier,"松塔工厂");
  assert.equal(C.breachText(first),"质量 62 分，低于必达 70 分");
});

test("v2 必达线：刚好达到算过线，0 等于不设，全都没过线就没有首选",()=>{
  const s=C.starter();
  s.floors={price:0,delivery:66,quality:62,service:70};
  assert.equal(run(s).blocked.length,0);
  s.floors.quality=62.01;
  assert.deepEqual(run(s).blocked.map(r=>r.supplier),["青禾供应"]);
  s.floors={price:100,delivery:0,quality:0,service:0};
  const none=run(s);
  assert.equal(none.blocked.length,5);
  assert.equal(none.steady,null);
  assert.throws(()=>C.compare(s.rows,s.weightsA,s.weightsB,{quality:101}),/必达线请填0到100/);
});

test("v2 存档还原：方案存成 JSON 再读回来，内容和排名完全一样",()=>{
  const s=C.starter("logistics");
  s.project="样品采购";s.weightsA={price:33,delivery:27,quality:22,service:18};s.floors={price:60,delivery:70,quality:0,service:75};
  const back=C.restore(C.serialize(s));
  assert.deepEqual(back,s);
  assert.deepEqual(run(back),run(s));
  const mixed={...s,weightsA:{quality:22,service:18,price:33,delivery:27}};
  assert.equal(C.serialize(mixed),C.serialize(C.restore(C.serialize(mixed))));
});

test("v2 存档还原：坏文件直接拒收",()=>{
  const good=JSON.parse(C.serialize(C.starter())),bad=edit=>{const x=C.clone(good);edit(x);return JSON.stringify(x);};
  assert.throws(()=>C.restore("{"));
  assert.throws(()=>C.restore("null"));
  assert.throws(()=>C.restore(bad(x=>{x.kind="other";})));
  assert.throws(()=>C.restore(bad(x=>{x.version=99;})));
  assert.throws(()=>C.restore(bad(x=>{x.rows="x";})));
  assert.throws(()=>C.restore(bad(x=>{x.weightsB.price=-1;})));
  assert.throws(()=>C.restore(bad(x=>{x.weightsA={price:0,delivery:0,quality:0,service:0};})));
  assert.throws(()=>C.restore(bad(x=>{x.floors.quality=120;})));
});

test("v2 导出：排名、换位原因、权重三张表能写进 Excel 再读回来，公式开头的名称变成文字",()=>{
  const s=C.starter();s.rows[0].supplier='=1+1,"甲"';
  const x=C.exportTables(run(s)),book=XLSX.utils.book_new();
  assert.deepEqual([x.ranking.length,x.weights.length,x.causes.length],[6,5,9]);
  Object.entries(x).forEach(([name,table])=>XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(table.map(r=>r.map(C.safeCell))),name));
  const again=XLSX.read(XLSX.write(book,{type:"buffer",bookType:"xlsx"}),{type:"buffer"});
  const table=XLSX.utils.sheet_to_json(again.Sheets.ranking,{header:1,defval:""});
  assert.equal(table[1][0],"'=1+1,\"甲\"");
  assert.deepEqual(table[1].slice(5,9),[83.35,1,75.75,4]);
  assert.equal(table[1][10],"价格拉分变少 −5.42");
  assert.equal(table[1][13],"总分第一也不建议直接选为首选");
  assert.ok(Object.values(again.Sheets).every(sheet=>Object.values(sheet).every(c=>!c||!c.f)));
  const csv=C.toCsv(x.ranking);
  assert.ok(csv.startsWith("\uFEFF供应商,"));
  assert.ok(csv.includes('"\'=1+1,""甲"""'));
  const rows=XLSX.utils.sheet_to_json(XLSX.read(csv,{type:"string",raw:true}).Sheets.Sheet1,{header:1,defval:""});
  assert.equal(rows.length,6);
  assert.equal(rows[1][5],"83.35");
});

test("v2 导入：没填完和重名的行不参加排名，并说明是哪一行",()=>{
  const rows=[...C.starter().rows,{supplier:"青禾供应",price:1,delivery:1,quality:1,service:1},{supplier:"样品",price:"",delivery:1,quality:1,service:1},{supplier:"",price:5,delivery:1,quality:1,service:1},{supplier:"",price:"",delivery:"",quality:"",service:""}];
  const ready=C.usable(rows);
  assert.equal(ready.rows.length,5);
  assert.deepEqual(ready.skipped.map(s=>[s.index,s.why]),[[5,"duplicate"],[6,"score"],[7,"name"]]);
  const table=[["供应商","价格评分","交期评分","质量评分","服务评分"],["样品甲",80,70,60,50]];
  assert.deepEqual(C.fromTable(table).map(r=>[r.supplier,Number(r.price),Number(r.delivery),Number(r.quality),Number(r.service)]),[["样品甲",80,70,60,50]]);
});

test("v2 折线图：每家一条线，必达线画虚线，没过线的点画红圈，名称不会变成代码",()=>{
  const columns=[{label:"价格",floor:0},{label:"质量",floor:70},{label:"综合分",total:true}];
  const chart=G.lines({width:800,height:300,columns,series:[
    {name:"<img src=x onerror=alert(1)>",color:G.COLORS[0],values:[95,62,83],broken:[false,true,false]},
    {name:"乙",color:G.COLORS[1],values:[80,88,83],broken:[false,false,false]}]});
  const count=re=>(chart.svg.match(re)||[]).length;
  assert.equal(count(/<g class="line"/g),2);
  assert.equal(count(/class="floor"/g),1);
  assert.equal(count(/class="ring"/g),1);
  assert.ok(!chart.svg.includes("<img"));
  assert.ok(!/NaN|undefined|Infinity/.test(chart.svg));
  assert.ok(chart.y(95)<chart.y(62));
  assert.equal(chart.column(chart.x(1)),1);
});

test("v2 页面：不引用任何外部脚本、样式、字体和接口",()=>{
  for(const name of ["index.html","board.css","board.js","chart.js","compare.js"]){
    const text=read(name);
    assert.ok(!/<(?:script|link|img|iframe)[^>]+(?:src|href)=["'](?:https?:)?\/\//i.test(text),name);
    assert.ok(!/@import|url\(\s*["']?(?:https?:)?\/\//i.test(text),name);
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts/.test(text),name);
    assert.ok(!/cdn|googleapis|unpkg|jsdelivr/i.test(text),name);
  }
  const page=read("index.html");
  assert.match(page,/connect-src 'none'/);
  const files=[...page.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(files.length>=6);
  files.forEach(f=>assert.ok(fs.existsSync(path.join(root,f)),f));
});

test("v2 页面：没有多余备注，没有深绿色",()=>{
  assert.doesNotMatch(read("app.js"),/演示/);
  assert.doesNotMatch(read("editor.js"),/恢复演示/);
  assert.match(read("classic.html"),/href="classic\.css"/);
  for(const name of ["index.html","classic.css","board.css","board.js","chart.js","compare.js"]){
    const text=read(name);
    assert.ok(!/演示数据|示例数据|模拟数据|假设示例|仅供参考|AI ?生成|仔细甄别|不是真实|demo data|sample data/i.test(text),name);
    for(const [,hex] of text.matchAll(/#([0-9a-f]{6})(?![0-9a-f])/gi)){
      const [r,g,b]=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
      assert.ok(!(g>r*1.25&&g>b*1.25&&g<190),`${name} #${hex}`);
    }
  }
});
