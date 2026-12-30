(function(root){
  "use strict";
  const P=typeof module==="object"&&module.exports?require("./planning.js"):root.Planning;

  const DIMS=["price","delivery","quality","service"];
  const LABEL={
    price:{zh:"价格",en:"Price"},
    delivery:{zh:"交期",en:"Delivery"},
    quality:{zh:"质量",en:"Quality"},
    service:{zh:"服务",en:"Service"}
  };
  const PRESETS=[
    {id:"balanced",zh:"均衡型",en:"Balanced",weights:{price:25,delivery:25,quality:25,service:25}},
    {id:"cost",zh:"成本优先",en:"Cost first",weights:{price:45,delivery:20,quality:25,service:10}},
    {id:"delivery",zh:"交期优先",en:"Delivery first",weights:{price:20,delivery:40,quality:25,service:15}},
    {id:"quality",zh:"质量严控",en:"Strict quality",weights:{price:20,delivery:20,quality:45,service:15}}
  ];
  const SAMPLES=[
    {id:"factory",zh:"工厂选型",en:"Factories",rows:[
      ["青禾供应",95,88,62,75],["松塔工厂",80,84,88,82],["云杉制造",66,82,95,90],
      ["海螺供应",88,66,76,70],["石榴工坊",74,92,82,78]]},
    {id:"logistics",zh:"物流服务",en:"Logistics",rows:[
      ["白鹭快运",92,64,78,72],["远帆物流",70,95,84,86],["小麦仓配",84,82,80,74],["北斗星货运",78,88,72,90]]},
    {id:"packaging",zh:"包装材料",en:"Packaging",rows:[
      ["纸鹤包装",90,80,68,84],["方糖纸箱",82,86,85,76],["云朵印刷",68,74,96,88],
      ["蓝鲸包材",86,90,74,66],["橘子彩盒",76,78,88,92]]}
  ].map(s=>({...s,rows:s.rows.map(([supplier,price,delivery,quality,service])=>({supplier,price,delivery,quality,service}))}));

  const MAX_ROWS=500;
  const round=v=>Math.round((v+Number.EPSILON)*100)/100;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const fail=(zh,en)=>{const e=Error(zh);e.en=en;throw e;};

  function score(value){
    if(typeof value==="number")return Number.isFinite(value)&&value>=0&&value<=100?value:null;
    const text=String(value??"").trim();
    if(!/^\d+(\.\d+)?$/.test(text))return null;
    const n=Number(text);
    return n<=100?n:null;
  }

  // 只让填完整的行参加排名，没填完的行说明缺在哪里
  function usable(rows){
    const good=[],skipped=[],seen=new Set();
    (rows||[]).forEach((row,index)=>{
      const supplier=String(row.supplier??"").trim();
      const values=DIMS.map(k=>score(row[k]));
      const blank=!supplier&&DIMS.every(k=>String(row[k]??"").trim()==="");
      if(blank)return;
      if(!supplier){skipped.push({index,why:"name"});return;}
      if(seen.has(supplier)){skipped.push({index,supplier,why:"duplicate"});return;}
      const bad=values.findIndex(v=>v===null);
      if(bad>=0){skipped.push({index,supplier,why:"score",key:DIMS[bad]});return;}
      seen.add(supplier);
      good.push({supplier,...Object.fromEntries(DIMS.map((k,i)=>[k,values[i]]))});
    });
    return {rows:good,skipped};
  }

  function cleanFloors(floors){
    return Object.fromEntries(DIMS.map(k=>{
      const raw=floors&&floors[k];
      const v=raw===""||raw===undefined||raw===null?0:score(raw);
      if(v===null)fail(LABEL[k].zh+"必达线请填0到100",LABEL[k].en+" floor must be 0 to 100");
      return [k,v];
    }));
  }

  function breaches(row,floors){
    return DIMS.filter(k=>floors[k]>0&&row[k]<floors[k])
      .map(k=>({key:k,score:row[k],floor:floors[k],gap:round(floors[k]-row[k])}));
  }

  function rankMap(rows,weights){
    return new Map(P.suppliers(rows,weights).details.map(r=>[r.supplier,{score:r.score,rank:r.rank}]));
  }

  // 换位主因：拿它和“被它超过的、或超过它的”那几家比，
  // 每个评分项的影响 =（B 权重 − A 权重）×（它的分 − 对方平均分）÷ 100
  function explain(row,all,weightsA,weightsB){
    const dir=Math.sign(row.rankA-row.rankB);
    if(!dir)return null;
    const rivals=all.filter(o=>{
      if(o.supplier===row.supplier)return false;
      const before=Math.sign(round(row.scoreA-o.scoreA)),after=Math.sign(round(row.scoreB-o.scoreB));
      return dir*(after-before)>0;
    });
    const parts=DIMS.map(k=>{
      const rival=rivals.reduce((sum,o)=>sum+o[k],0)/rivals.length;
      return {key:k,weightA:weightsA[k],weightB:weightsB[k],score:row[k],rival:round(rival),
        diff:round(row[k]-rival),effect:round((weightsB[k]-weightsA[k])*(row[k]-rival)/100)};
    });
    const main=parts.reduce((best,p)=>dir*p.effect>dir*best.effect?p:best,parts[0]);
    return {supplier:row.supplier,from:row.rankA,to:row.rankB,up:dir>0,
      rivals:rivals.map(o=>o.supplier),parts,main,total:round(parts.reduce((s,p)=>s+p.effect,0))};
  }

  function compare(input,rawA,rawB,rawFloors){
    if(!input.length)fail("还没有填完整的供应商","No complete supplier yet");
    const weightsA=P.normalizeWeights(rawA),weightsB=P.normalizeWeights(rawB),floors=cleanFloors(rawFloors);
    const mapA=rankMap(input,weightsA),mapB=rankMap(input,weightsB);
    const rows=input.map(r=>{
      const a=mapA.get(r.supplier),b=mapB.get(r.supplier),broken=breaches(r,floors);
      return {...r,scoreA:a.score,rankA:a.rank,scoreB:b.score,rankB:b.rank,move:a.rank-b.rank,
        swapped:a.rank!==b.rank,breaches:broken,blocked:broken.length>0};
    });
    rows.forEach(r=>{r.reason=r.swapped?explain(r,rows,weightsA,weightsB):null;});
    const byA=[...rows].sort((x,y)=>x.rankA-y.rankA||x.supplier.localeCompare(y.supplier));
    const byB=[...rows].sort((x,y)=>x.rankB-y.rankB||x.supplier.localeCompare(y.supplier));
    const open=rows.filter(r=>!r.blocked);
    const place=(r,key)=>1+open.filter(o=>o[key]>r[key]).length;
    const steady=open.map(r=>({row:r,worst:Math.max(place(r,"scoreA"),place(r,"scoreB")),mean:round((r.scoreA+r.scoreB)/2)}))
      .sort((x,y)=>x.worst-y.worst||y.mean-x.mean||x.row.supplier.localeCompare(y.row.supplier))[0]||null;
    const topA=byA[0],topB=byB[0];
    return {
      weightsA,weightsB,floors,rows,byA,byB,
      topA:byA.filter(r=>r.rankA===1),topB:byB.filter(r=>r.rankB===1),
      headGap:round(Math.abs(topB.scoreB-topA.scoreA)),
      swapped:rows.filter(r=>r.swapped).sort((x,y)=>Math.abs(y.move)-Math.abs(x.move)||x.rankB-y.rankB),
      blocked:byA.filter(r=>r.blocked),
      steady:steady?steady.row:null
    };
  }

  function presetOf(weights){
    const hit=PRESETS.find(p=>DIMS.every(k=>Number(weights[k])===p.weights[k]));
    return hit?hit.id:null;
  }

  // 同一批供应商放进几套权重里各排一次
  function acrossWeights(input,sets){
    return sets.map(set=>{
      const map=rankMap(input,P.normalizeWeights(set.weights));
      return {...set,scores:Object.fromEntries([...map].map(([name,v])=>[name,v]))};
    });
  }

  const n=v=>String(round(v));
  function reasonText(reason,lang="zh"){
    if(!reason)return lang==="en"?"Same place in both":"两套名次一样";
    const m=reason.main,L=LABEL[m.key][lang],w=n(m.weightA)+"% → "+n(m.weightB)+"%";
    const rise=m.weightB>m.weightA,ahead=m.diff>0,gap=n(Math.abs(m.diff)),pts=n(Math.abs(m.effect));
    const one=reason.rivals.length===1;
    if(lang==="en"){
      const who=one?reason.rivals[0]:"the "+reason.rivals.length+" it traded places with";
      const side=`${gap} points ${ahead?"above":"below"} ${who}`;
      return `${L} weight ${w}, its ${L.toLowerCase()} score is ${side}, `+(reason.up?`gains ${pts}`:`loses ${pts}`)+" points";
    }
    const who=one?reason.rivals[0]:"换位的 "+reason.rivals.length+" 家平均";
    const head=`${L}权重 ${w}，它的${L}分比${who}${ahead?"高":"低"} ${gap} 分`;
    if(reason.up)return head+(rise?`，这项优势多出 ${pts} 分`:`，这项劣势少扣 ${pts} 分`);
    return head+(rise?`，这项劣势多扣 ${pts} 分`:`，这项优势少了 ${pts} 分`);
  }
  function reasonTag(reason,lang="zh"){
    if(!reason)return "";
    const m=reason.main,L=LABEL[m.key][lang],v=(m.effect>0?"+":"−")+Math.abs(m.effect).toFixed(2);
    const rise=m.weightB>m.weightA;
    if(lang==="en")return L+" "+(reason.up?(rise?"lift":"drag eased"):(rise?"drag":"lift lost"))+" "+v;
    return L+(reason.up?(rise?"拉分":"拖分变少"):(rise?"拖分":"拉分变少"))+" "+v;
  }
  function breachText(row,lang="zh"){
    return row.breaches.map(b=>lang==="en"
      ?`${LABEL[b.key].en} ${n(b.score)}, below ${n(b.floor)}`
      :`${LABEL[b.key].zh} ${n(b.score)} 分，低于必达 ${n(b.floor)} 分`).join(lang==="en"?"; ":"；");
  }
  function advice(row,result,lang="zh"){
    const en=lang==="en",first=row.rankA===1||row.rankB===1;
    if(row.blocked)return first
      ?(en?"Top total, but below a floor: not advised as first choice":"总分第一也不建议直接选为首选")
      :(en?"Below a floor: not advised as first choice":"有单项没过线，不建议选为首选");
    if(result.steady&&result.steady.supplier===row.supplier)return en?"Steady first choice":"稳健首选";
    return en?"All floors met":"各项都过线";
  }

  function exportTables(result,lang="zh"){
    const en=lang==="en",pick=(zh,e)=>en?e:zh,L=k=>LABEL[k][lang];
    const move=r=>r.move===0?pick("不变","No change"):r.move>0?pick("升 ","Up ")+r.move:pick("降 ","Down ")+(-r.move);
    const ranking=[[pick("供应商","Supplier"),...DIMS.map(k=>en?L(k)+" score":L(k)+"评分"),
      pick("方案A得分","Plan A score"),pick("方案A名次","Plan A rank"),pick("方案B得分","Plan B score"),pick("方案B名次","Plan B rank"),
      pick("名次变化","Rank change"),pick("换位主因","Main cause"),pick("换位说明","Explanation"),
      pick("低于必达线","Below floor"),pick("选用建议","Advice")],
      ...result.byA.map(r=>[r.supplier,...DIMS.map(k=>r[k]),r.scoreA,r.rankA,r.scoreB,r.rankB,move(r),
        reasonTag(r.reason,lang),r.reason?reasonText(r.reason,lang):"",breachText(r,lang),advice(r,result,lang)])];
    const weights=[[pick("评分项","Criterion"),pick("方案A权重%","Plan A weight %"),pick("方案B权重%","Plan B weight %"),pick("必达线","Floor")],
      ...DIMS.map(k=>[L(k),result.weightsA[k],result.weightsB[k],result.floors[k]||pick("不设","None")])];
    const causes=[[pick("供应商","Supplier"),pick("方案A名次","Plan A rank"),pick("方案B名次","Plan B rank"),pick("换位对象","Traded places with"),
      pick("评分项","Criterion"),pick("方案A权重%","Plan A weight %"),pick("方案B权重%","Plan B weight %"),
      pick("它的分","Its score"),pick("对方平均分","Their average"),pick("影响分","Effect")],
      ...result.swapped.flatMap(r=>r.reason.parts.map(p=>[r.supplier,r.rankA,r.rankB,r.reason.rivals.join(en?", ":"、"),
        L(p.key),p.weightA,p.weightB,p.score,p.rival,p.effect]))];
    return {ranking,weights,causes};
  }

  const safeCell=v=>typeof v==="string"&&/^\s*[=+@-]/.test(v)?"'"+v:v;
  function toCsv(table){
    return "\uFEFF"+table.map(row=>row.map(v=>{
      const text=String(safeCell(v)??"");
      return /[",\r\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
    }).join(",")).join("\r\n")+"\r\n";
  }

  const HEADS={
    supplier:["供应商","供应商名称","supplier","suppliername"],
    price:["价格评分","价格","pricescore","price"],
    delivery:["交期评分","交期","deliveryscore","delivery"],
    quality:["质量评分","质量","qualityscore","quality"],
    service:["服务评分","服务","servicescore","service"]
  };
  function fromTable(table){
    const filled=table.filter(r=>r.some(v=>String(v??"").trim()!==""));
    if(filled.length<2)fail("表格里没有数据行","The sheet has no data rows");
    const heads=filled[0].map(v=>String(v??"").replace(/^\uFEFF/,"").replace(/\s+/g,"").toLowerCase());
    const at=Object.fromEntries(Object.entries(HEADS).map(([k,names])=>[k,heads.findIndex(h=>names.includes(h))]));
    const missing=Object.keys(at).filter(k=>at[k]<0);
    if(missing.length)fail("表格缺少这些列："+missing.map(k=>HEADS[k][0]).join("、"),"Missing columns: "+missing.join(", "));
    if(filled.length-1>MAX_ROWS)fail("一次最多比较500家供应商","Up to 500 suppliers at a time");
    return filled.slice(1).map(r=>Object.fromEntries(Object.keys(at).map(k=>{
      const v=r[at[k]]??"";
      return [k,k==="supplier"?String(v).trim().replace(/^'(?=\s*[=+@-])/,"").slice(0,200):score(v)??String(v).trim().slice(0,20)];
    })));
  }

  const KIND="pandao-suppliers-plan",VERSION=2;
  function pack(state){
    // 字段顺序固定，同一个方案存几次都是同一份文件
    const inOrder=o=>Object.fromEntries(DIMS.map(k=>[k,o[k]]));
    return {kind:KIND,version:VERSION,project:state.project,rows:state.rows.map(r=>({supplier:r.supplier,...inOrder(r)})),
      weightsA:inOrder(state.weightsA),weightsB:inOrder(state.weightsB),floors:inOrder(state.floors)};
  }
  function serialize(state){return JSON.stringify(pack(state),null,2);}
  function restore(text){
    const bad=()=>fail("这个文件不是供应商方案存档","This file is not a saved supplier plan");
    let data;
    try{data=typeof text==="string"?JSON.parse(text.replace(/^\uFEFF/,"")):text;}catch{bad();}
    if(!data||typeof data!=="object"||data.kind!==KIND||data.version!==VERSION||!Array.isArray(data.rows))bad();
    if(!data.rows.length||data.rows.length>MAX_ROWS)fail("存档里的供应商须为1到500家","A plan holds 1 to 500 suppliers");
    const cell=v=>typeof v==="number"&&Number.isFinite(v)||typeof v==="string"&&v.length<=200;
    const rows=data.rows.map(r=>{
      if(!r||typeof r!=="object"||typeof r.supplier!=="string"||r.supplier.length>200||!DIMS.every(k=>cell(r[k])))bad();
      return {supplier:r.supplier,...Object.fromEntries(DIMS.map(k=>[k,r[k]]))};
    });
    const weights=w=>{
      if(!w||typeof w!=="object")bad();
      const out=Object.fromEntries(DIMS.map(k=>[k,typeof w[k]==="number"?score(w[k]):null]));
      if(DIMS.some(k=>out[k]===null)||DIMS.every(k=>out[k]===0))fail("存档里的权重不对，没有载入","The weights in this file are invalid");
      return out;
    };
    const floors=data.floors;
    if(!floors||typeof floors!=="object"||DIMS.some(k=>typeof floors[k]!=="number"||score(floors[k])===null))
      fail("存档里的必达线不对，没有载入","The floors in this file are invalid");
    return {project:typeof data.project==="string"?data.project.slice(0,80):"",rows,
      weightsA:weights(data.weightsA),weightsB:weights(data.weightsB),
      floors:Object.fromEntries(DIMS.map(k=>[k,floors[k]]))};
  }

  function starter(sampleId="factory"){
    const sample=SAMPLES.find(s=>s.id===sampleId)||SAMPLES[0];
    return {project:"",rows:clone(sample.rows),weightsA:clone(PRESETS[1].weights),weightsB:clone(PRESETS[3].weights),
      floors:{price:0,delivery:70,quality:70,service:60}};
  }

  const api={DIMS,LABEL,PRESETS,SAMPLES,MAX_ROWS,score,usable,compare,explain,presetOf,acrossWeights,
    reasonText,reasonTag,breachText,advice,exportTables,toCsv,safeCell,fromTable,serialize,restore,starter,round,clone};
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.SupplierCompare=api;
})(globalThis);
