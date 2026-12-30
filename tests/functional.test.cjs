const test=require('node:test');const assert=require('node:assert/strict');const P=require('../planning.js');
const weights={price:25,quality:35,delivery:25,service:15};const row={supplier:'甲',price:80,quality:90,delivery:75,service:85};
test("四项评分加权核对",()=>{assert.equal(P.suppliers([row],weights).details[0].score,83);});
test("并列排名与下一名跳号",()=>{const r=P.suppliers([row,{...row,supplier:'乙'},{...row,supplier:'丙',price:0}],weights);assert.deepEqual(r.details.map(x=>x.rank),[1,1,3]);assert.equal(r.best.length,2);});
test("改变权重影响排序",()=>{const r=P.suppliers([row,{...row,supplier:'乙',price:100,quality:0}],{price:100,quality:0,delivery:0,service:0});assert.equal(r.best[0],'乙');});
test("零分供应商可比较",()=>{assert.equal(P.suppliers([{...row,price:0,quality:0,delivery:0,service:0}],weights).average,0);});
test("百分之百分数不溢出",()=>{assert.equal(P.suppliers([{...row,price:100,quality:100,delivery:100,service:100}],weights).details[0].score,100);});
test("权重不足百分之百被拒绝",()=>{assert.throws(()=>P.suppliers([row],{...weights,price:20}),/100%/);});
test("负权重被拒绝",()=>{assert.throws(()=>P.suppliers([row],{...weights,price:-1}));});
test("评分超过100被拒绝",()=>{assert.throws(()=>P.suppliers([{...row,quality:101}],weights));});
test("非十进制评分被拒绝",()=>{assert.throws(()=>P.suppliers([{...row,quality:'0x64'}],weights),/有效数字/);});
test("缺失评分不能当零分",()=>{assert.throws(()=>P.suppliers([{...row,quality:''}],weights),/请填写/);});
test("重复供应商被拒绝",()=>{assert.throws(()=>P.suppliers([row,row],weights),/重复/);});
test("未填写名称被拒绝",()=>{assert.throws(()=>P.suppliers([{...row,supplier:' '}],weights),/名称/);});
test("没有修改原始输入",()=>{const copy=JSON.stringify(row);P.suppliers([row],weights);assert.equal(JSON.stringify(row),copy);});

test("v1.1.0 单项低分穿透不被高分掩盖",()=>{
  const s=P.supplierAnalysis([row,{...row,supplier:'乙',quality:40}],weights);
  const bad=s.details.find(r=>r.supplier==='乙');
  assert.equal(bad.belowFloor,true);
  assert.equal(bad.weakestKey,'quality');
  assert.equal(bad.weakestScore,40);
  assert.equal(bad.isCritical,true);
  assert.deepEqual(bad.flags,['quality']);
  assert.equal(s.flaggedCount,1);
  assert.equal(s.criticalCount,1);
  const good=s.details.find(r=>r.supplier==='甲');
  assert.equal(good.belowFloor,false);
  assert.equal(good.isCritical,false);
  assert.equal(s.minScore,60);
  assert.equal(s.criticalScore,50);
  assert.equal(s.winner,'甲');
  assert.equal(s.winnerBelowFloor,false);
});
test("v1.1.0 红警线与及格线分开",()=>{
  const s=P.supplierAnalysis([{...row,supplier:'乙',quality:55}],weights);
  const bad=s.details[0];
  assert.equal(bad.belowFloor,true);
  assert.equal(bad.isCritical,false);
  assert.equal(s.flaggedCount,1);
  assert.equal(s.criticalCount,0);
});
test("v1.1.0 领先分差与并列提示",()=>{
  const second={supplier:'丙',price:80,quality:90,delivery:77,service:30};
  const s=P.supplierAnalysis([row,second],weights);
  assert.deepEqual(s.details.map(r=>r.score),[83,75.25]);
  assert.equal(s.leadMargin,7.75);
  assert.equal(s.tie,false);
  assert.equal(s.tone,'healthy');
  const t=P.supplierAnalysis([row,{supplier:'乙',price:85,quality:80,delivery:90,service:75}],weights);
  assert.equal(t.leadMargin,0);
  assert.equal(t.tie,true);
  assert.equal(t.tone,'thin');
  const single=P.supplierAnalysis([row],weights);
  assert.equal(single.leadMargin,0);
  assert.equal(single.tie,false);
});
test("v1.1.0 权重自动配平到 100",()=>{
  const w=P.normalizeWeights({price:30,quality:30,delivery:20,service:10});
  const total=Object.values(w).reduce((a,b)=>a+b,0);
  assert.equal(Math.round(total*100),10000);
  assert.ok(Math.abs(total-100)<1e-9);
  assert.doesNotThrow(()=>P.suppliers([row],w));
  const even=P.normalizeWeights({price:1,quality:1,delivery:1,service:1});
  assert.equal(Math.round(Object.values(even).reduce((a,b)=>a+b,0)*100),10000);
  assert.throws(()=>P.normalizeWeights({price:0,quality:0,delivery:0,service:0}),/不能全为0/);
  assert.throws(()=>P.normalizeWeights({price:-1,quality:1,delivery:1,service:1}));
  assert.throws(()=>P.normalizeWeights({price:'',quality:1,delivery:1,service:1}),/请填写/);
});
test("v1.1.0 权重合计核对",()=>{
  assert.equal(P.weightSum({price:30,quality:30,delivery:20,service:10}).ok,false);
  assert.equal(P.weightSum({price:30,quality:30,delivery:20,service:10}).total,90);
  assert.equal(P.weightSum(weights).ok,true);
  assert.equal(P.weightSum(weights).total,100);
});
test("v1.1.0 评估结论含首选、权重与低分预警",()=>{
  const s=P.supplierAnalysis([row,{...row,supplier:'乙',quality:40}],weights);
  const zh=P.formatSupplierSummary(s,{weights,lang:'zh'});
  const en=P.formatSupplierSummary(s,{weights,lang:'en'});
  assert.match(zh,/首选：甲/);
  assert.match(zh,/价格 25%/);
  assert.match(zh,/质量 35%/);
  assert.match(zh,/单项预警/);
  assert.match(zh,/乙/);
  assert.match(en,/Top pick: 甲/);
  assert.match(en,/Price 25%/);
  assert.match(en,/Low-score warning/);
  for(const text of [zh,en])assert.equal(/undefined|NaN/.test(text),false);
});
test("v1.1.0 三套行业预设与三套权重策略",()=>{
  assert.equal(P.presets.suppliers.length,3);
  for(const p of P.presets.suppliers){
    const s=P.supplierAnalysis(p.rows,p.params);
    assert.ok(s.details.length>=3);
    assert.equal(P.weightSum(p.params).ok,true);
    assert.ok(['loss','thin','healthy'].includes(s.tone));
  }
  assert.equal(P.weightStrategies.length,3);
  for(const st of P.weightStrategies)assert.equal(P.weightSum(st.weights).ok,true);
  const before=JSON.stringify(P.presets.suppliers[0]);
  const clone=P.clonePreset(P.presets.suppliers[0]);
  clone.rows[0].quality=1;
  clone.params.price=1;
  assert.equal(JSON.stringify(P.presets.suppliers[0]),before);
});
