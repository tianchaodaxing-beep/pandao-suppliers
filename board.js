(function(){
  "use strict";
  const C=SupplierCompare,G=SupplierChart,esc=G.esc,$=id=>document.getElementById(id);
  const KEEP="pandao.suppliers.plan",LANG="pandao.language",MAX_LINES=G.COLORS.length;
  let lang="zh";
  try{if(localStorage.getItem(LANG)==="en")lang="en";}catch{}
  const t=(zh,en)=>lang==="en"?en:zh,L=k=>C.LABEL[k][lang];
  const planName=p=>t("方案 "+p,"Plan "+p),place=n=>t("第 "+n,"#"+n);

  let state=C.starter(),view="board",plan="A",mode="dims",focus=null;
  let result=null,skipped=[],undoList=[],lastEdit={key:"",at:0},lines=null,colors=new Map(),hiddenLines=new Set();
  try{const saved=localStorage.getItem(KEEP);if(saved)state=C.restore(saved);}catch{}

  /* ---------- 状态 ---------- */
  function remember(key){
    const now=Date.now();
    if(key&&key===lastEdit.key&&now-lastEdit.at<900){lastEdit.at=now;return;}
    lastEdit={key,at:now};
    undoList.push(C.clone(state));
    if(undoList.length>60)undoList.shift();
  }
  function change(key,edit,rebuild=true){
    remember(key);edit();refresh(rebuild);
  }
  function undo(){
    const back=undoList.pop();
    if(!back)return;
    state=back;lastEdit={key:"",at:0};refresh(true);say(t("已撤销上一步","Undone"));
  }
  let sayTimer=0;
  function say(text,bad=false,stay=false){
    const box=$("notice");clearTimeout(sayTimer);
    box.textContent=text;box.hidden=!text;box.classList.toggle("bad",bad);
    if(text&&!stay)sayTimer=setTimeout(()=>{box.hidden=true;showSkipped();},4200);
  }
  function showSkipped(){
    if(!skipped.length)return;
    const s=skipped[0],row=s.index+1;
    const why=s.why==="name"?t("没填名称","has no name"):s.why==="duplicate"?t("和前面重名","repeats a name"):t(L(s.key)+"评分没填对","needs a valid "+L(s.key).toLowerCase()+" score");
    say(t(`第 ${row} 行${why}`,`Row ${row} ${why}`)+(skipped.length>1?t(`，共 ${skipped.length} 行没参加排名`,`, ${skipped.length} rows left out`):t("，没参加排名",", left out of the ranking")),true,true);
  }
  const attempt=fn=>async(...args)=>{try{await fn(...args);}catch(e){say(t(e.message,e.en||e.message),true);}};

  function refresh(rebuild=true){
    const ready=C.usable(state.rows);skipped=ready.skipped;
    let trouble="";
    try{result=C.compare(ready.rows,state.weightsA,state.weightsB,state.floors);}
    catch(e){trouble=t(e.message,e.en||e.message);if(!ready.rows.length)result=null;}
    try{localStorage.setItem(KEEP,C.serialize(state));}catch{}
    if(trouble)say(trouble,true,true);else if(skipped.length)showSkipped();else if($("notice").classList.contains("bad"))$("notice").hidden=true;
    assignColors();
    if(rebuild){buildWeights();buildEdit();}
    syncWeights();markEdit();
    $("undo").disabled=!undoList.length;
    ["csv","xlsx","print"].forEach(id=>{$(id).disabled=!result;});
    renderKpis();renderChart();renderRank();renderCompare();renderSheet();
  }

  // 颜色跟着供应商走，名次变了颜色不变
  function assignColors(){
    if(!result){colors.clear();return;}
    const names=new Set(result.rows.map(r=>r.supplier));
    [...colors.keys()].forEach(n=>{if(!names.has(n))colors.delete(n);});
    hiddenLines.forEach(n=>{if(!names.has(n))hiddenLines.delete(n);});
    if(colors.size>=MAX_LINES)return;
    const want=new Set(result.byA.filter(r=>!colors.has(r.supplier)).slice(0,MAX_LINES-colors.size).map(r=>r.supplier));
    result.rows.forEach(r=>{if(want.has(r.supplier))giveColor(r.supplier);});
  }
  function giveColor(name){
    const used=new Set(colors.values());
    const free=G.COLORS.find(c=>!used.has(c));
    if(free)colors.set(name,free);
    return !!free;
  }
  const colorOf=name=>colors.get(name)||"#94a3b8";
  const dot=name=>`<i class="dotc" style="background:${colorOf(name)}"></i>`;
  const moveTag=r=>r.move===0?`<span class="move same">${t("不变","Same")}</span>`:`<span class="move ${r.move>0?"up":"down"}">${r.move>0?"↑":"↓"} ${Math.abs(r.move)}</span>`;

  /* ---------- 四枚 KPI ---------- */
  function renderKpis(){
    const box=$("kpis");
    if(!result){box.innerHTML="";return;}
    const s=result.steady,sw=result.swapped,bl=result.blocked,a=result.topA,b=result.topB,total=result.rows.length;
    const names=list=>list[0].supplier+(list.length>1?t(` 等 ${list.length} 家并列`,` +${list.length-1} tied`):"");
    const card=(tone,label,value,note,extra="")=>`<article class="card kpi ${tone}"><p class="kpi-label">${label}</p><p class="kpi-value">${value}</p><p class="kpi-note">${note}</p>${extra}</article>`;
    const unit=n=>`${n}<small>${t(" / "+total+" 家"," of "+total)}</small>`;
    box.innerHTML=
      card("steady",t("稳健首选供应商","Steady first choice"),s?`<span class="user">${esc(s.supplier)}</span>`:t("没有合格的","None"),
        s?`<b class="pill ok">${t("四项都过线","All floors met")}</b> A ${place(s.rankA)} · B ${place(s.rankB)}`:`<b class="pill bad">${t("每家都有单项没过线","Every supplier misses a floor")}</b>`,
        `<img class="kpi-panda" src="${PandaoPanda.dataUri}" alt="">`)+
      card("swap",t("跨权重换位家数","Suppliers that changed place"),unit(sw.length),
        sw.length?sw.slice(0,2).map(r=>`<span class="user">${esc(r.supplier)}</span> ${r.rankA}→${r.rankB}`).join(" · "):t("两套权重排出来的名次一样","Both plans rank them the same"))+
      card(bl.length?"alert":"swap",t("触发必达红线家数","Suppliers below a floor"),unit(bl.length),
        bl.length?bl.slice(0,2).map(r=>`<span class="user">${esc(r.supplier)}</span> ${r.breaches.map(x=>L(x.key)+" "+C.round(x.score)).join(t("、",", "))}`).join(" · "):t("各家各项都过线","Every score meets its floor"))+
      card("swap",t("方案A与B头名分差","Gap between the two winners"),`${result.headGap.toFixed(2)}<small>${t(" 分"," pts")}</small>`,
        `A <span class="user">${esc(names(a))}</span> ${a[0].scoreA.toFixed(2)} · B <span class="user">${esc(names(b))}</span> ${b[0].scoreB.toFixed(2)}`);
  }

  /* ---------- 折线图 ---------- */
  function chartData(which=plan,how=mode,limit=true){
    const shown=result.rows.filter(r=>colors.has(r.supplier)&&(!limit||!hiddenLines.has(r.supplier)));
    if(how==="dims"){
      const scoreKey="score"+which,columns=[...C.DIMS.map(k=>({key:k,label:L(k),floor:result.floors[k]})),{key:"total",label:t("综合分","Total")+" "+which,total:true}];
      return {columns,series:shown.map(r=>({name:r.supplier,color:colorOf(r.supplier),
        values:[...C.DIMS.map(k=>r[k]),r[scoreKey]],broken:[...C.DIMS.map(k=>result.floors[k]>0&&r[k]<result.floors[k]),false]}))};
    }
    const sets=C.acrossWeights(result.rows,[...C.PRESETS.map(p=>({id:p.id,label:p[lang],weights:p.weights})),
      {id:"A",label:planName("A"),weights:result.weightsA,total:true},{id:"B",label:planName("B"),weights:result.weightsB,total:true}]);
    return {columns:sets.map(s=>({key:s.id,label:s.label,total:s.total,set:s})),
      series:shown.map(r=>({name:r.supplier,color:colorOf(r.supplier),values:sets.map(s=>s.scores[r.supplier].score)}))};
  }
  function renderChart(){
    const host=$("plot-svg"),box=$("plot");hideTip();
    $("chart-title").textContent=mode==="dims"?t("各家各项得分","Scores by criterion"):t("换一套权重，综合分怎么变","Total score under each weight set");
    document.querySelectorAll("#mode button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.mode===mode));
    document.querySelectorAll("#plan button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.plan===plan));
    const active=C.presetOf(state["weights"+plan]);
    $("presets").innerHTML=C.PRESETS.map(p=>`<button type="button" class="chip" data-preset="${p.id}" aria-pressed="${p.id===active}">${p[lang]}</button>`).join("");
    if(!result){host.innerHTML="";$("legend").innerHTML="";lines=null;return;}
    const names=result.rows.map(r=>r.supplier);
    $("legend").innerHTML=names.filter(n=>colors.has(n)).map(n=>`<button type="button" class="key" data-line="${esc(n)}" aria-pressed="${!hiddenLines.has(n)}">${dot(n)}<span class="user">${esc(n)}</span></button>`).join("")+
      (names.length>colors.size?`<select id="swap-line" aria-label="${t("换一家看","Show another")}"><option value="">${t("换一家看","Show another")}</option>${names.filter(n=>!colors.has(n)).map(n=>`<option>${esc(n)}</option>`).join("")}</select>`:"")+
      (mode==="dims"&&C.DIMS.some(k=>result.floors[k]>0)?`<span class="key-floor">${t("必达线","Floor")}</span>`:"");
    const width=box.clientWidth,height=box.clientHeight;
    if(!width||!height)return;
    const data=chartData();
    if(!data.series.length){host.innerHTML="";lines=null;return;}
    lines=G.lines({width,height,...data,floorWord:t("必达","Floor"),endNames:width>=600,label:$("chart-title").textContent});
    host.innerHTML=lines.svg;
  }
  function hideTip(){
    $("tip").hidden=true;
    const cross=document.querySelector("#plot-svg .cross");
    if(cross)cross.setAttribute("visibility","hidden");
    document.querySelectorAll("#plot-svg .dot.on").forEach(d=>d.classList.remove("on"));
  }
  function showTip(col,py){
    if(!lines||!result)return;
    const c=lines.columns[col],i=col,byName=new Map(result.rows.map(r=>[r.supplier,r]));
    const setOf=c.set||null,all=setOf?setOf.scores:null;
    const rank=(r,v)=>all?all[r.supplier].rank:c.total?r["rank"+plan]:1+result.rows.filter(o=>o[c.key]>v).length;
    const items=lines.series.map(s=>({s,r:byName.get(s.name),v:s.values[i]})).sort((a,b)=>b.v-a.v);
    const other=plan==="A"?"B":"A";
    const lastHead=setOf?t("比"+planName(plan),"vs "+planName(plan)):"A → B";
    const last=(r,rk)=>{
      if(!setOf)return `${r.rankA} → ${r.rankB} ${r.move?`<b class="${r.move>0?"up":"down"}">${r.move>0?"↑":"↓"}${Math.abs(r.move)}</b>`:""}`;
      const d=r["rank"+plan]-rk;return d?`<b class="${d>0?"up":"down"}">${d>0?"↑":"↓"}${Math.abs(d)}</b>`:t("不变","Same");
    };
    const title=setOf||c.total?c.label:`${c.label}${c.floor?` · ${t("必达","floor")} ${c.floor}`:""}`;
    const tip=$("tip");
    tip.innerHTML=`<p class="tip-title">${esc(title)}</p><table><thead><tr><th></th><th>${t("得分","Score")}</th><th>${t("名次","Rank")}</th><th>${setOf?lastHead:t("综合 ","Total ")+lastHead}</th></tr></thead><tbody>`+
      items.map(({s,r,v})=>{const low=c.floor&&v<c.floor,rk=rank(r,v);
        return `<tr${low?' class="low"':""}><td>${dot(s.name)}<span class="user">${esc(s.name)}</span></td><td>${setOf||c.total?v.toFixed(2):C.round(v)}${low?` <em>${t("没过线","below")}</em>`:""}</td><td>${rk}</td><td>${last(r,rk)}</td></tr>`;}).join("")+"</tbody></table>";
    tip.hidden=false;
    const box=$("plot"),x=lines.x(col),w=tip.offsetWidth,h=tip.offsetHeight,room=box.clientWidth;
    let at=x+16;if(at+w>room-4)at=x-w-16;if(at<4)at=Math.max(4,Math.min(room-w-4,x-w/2));
    tip.style.left=at+"px";
    tip.style.top=Math.max(2,Math.min(box.clientHeight-h-2,py-h/2))+"px";
    const cross=document.querySelector("#plot-svg .cross"),yy=Math.max(lines.top,Math.min(lines.top+lines.plotH,py));
    cross.setAttribute("visibility","visible");
    const v=cross.querySelector(".cross-v"),hl=cross.querySelector(".cross-h"),tag=cross.querySelector(".cross-tag");
    v.setAttribute("x1",x);v.setAttribute("x2",x);hl.setAttribute("y1",yy);hl.setAttribute("y2",yy);
    tag.setAttribute("transform",`translate(0 ${yy})`);tag.querySelector("text").textContent=lines.value(yy).toFixed(0);
    document.querySelectorAll("#plot-svg .dot").forEach(d=>d.classList.toggle("on",Number(d.dataset.col)===col));
  }

  /* ---------- 两套排名 ---------- */
  function renderRank(){
    const box=$("rank");
    if(!result){box.innerHTML="";return;}
    const key="rank"+plan,rows=plan==="A"?result.byA:result.byB;
    box.innerHTML=`<thead><tr><th>${t("供应商","Supplier")}</th><th class="n">${planName("A")}</th><th class="n">${planName("B")}</th><th class="n">${t("名次变化","Change")}</th><th>${t("换位主因","Why it moved")}</th><th>${t("必达线","Floors")}</th></tr></thead><tbody>`+
      rows.map(r=>{
        const steady=result.steady&&result.steady.supplier===r.supplier;
        return `<tr data-pick="${esc(r.supplier)}" class="${r.blocked?"blocked":""}"><td class="who">${dot(r.supplier)}<span class="user">${esc(r.supplier)}</span>${steady?`<b class="pill ok">${t("稳健首选","Steady")}</b>`:""}</td>
        <td class="n" data-label="${planName("A")}"><b>${place(r.rankA)}</b><span>${r.scoreA.toFixed(2)}</span></td><td class="n" data-label="${planName("B")}"><b>${place(r.rankB)}</b><span>${r.scoreB.toFixed(2)}</span></td>
        <td class="n" data-label="${t("变化","Change")}">${moveTag(r)}</td><td class="cause">${r.reason?esc(C.reasonTag(r.reason,lang)):"—"}</td>
        <td class="state">${r.blocked?`<b class="pill bad">${esc(r.breaches.map(b=>L(b.key)+" "+C.round(b.score)+" < "+C.round(b.floor)).join(t("、",", ")))}</b><span class="warn">${t("不建议选为首选","Not advised as first choice")}</span>`:`<span class="pass">${t("都过线","All met")}</span>`}</td></tr>`;}).join("")+"</tbody>";
  }

  function renderCompare(){
    if(!result){$("slope").innerHTML="";$("why").innerHTML="";$("swaps").innerHTML="";return;}
    if(!focus||!result.rows.some(r=>r.supplier===focus))focus=(result.swapped[0]||result.byA[0]).supplier;
    const n=result.rows.length,H=n<=5?120:n<=7?84:50,roomy=H>=80;
    const minis=r=>roomy?`<span class="minis">${C.DIMS.map(k=>`<i class="${result.floors[k]&&r[k]<result.floors[k]?"low":""}"><small>${L(k)}</small>${C.round(r[k])}</i>`).join("")}</span>`:"";
    $("slope").style.setProperty("--row",H+"px");$("slope").classList.toggle("roomy",roomy);
    const side=(list,p)=>`<ol class="side-list ${p.toLowerCase()}">${list.map(r=>`<li><button type="button" data-pick="${esc(r.supplier)}" aria-pressed="${r.supplier===focus}" class="${r.blocked?"blocked":""}"><b class="no">${r["rank"+p]}</b><span class="nm"><span class="user">${esc(r.supplier)}</span>${r.blocked?`<em>${esc(r.breaches.map(b=>L(b.key)).join(t("、",", ")))} ${t("没过线","low")}</em>`:""}</span><span class="sc">${r["score"+p].toFixed(2)}</span>${minis(r)}</button></li>`).join("")}</ol>`;
    const at=new Map(result.byB.map((r,i)=>[r.supplier,i]));
    const curves=result.byA.map((r,i)=>{const y1=i*H+H/2,y2=at.get(r.supplier)*H+H/2;
      return `<path d="M0 ${y1}C42 ${y1} 58 ${y2} 100 ${y2}" stroke="${r.swapped?colorOf(r.supplier):"#cbd5e1"}" class="${r.supplier===focus?"on":""}" vector-effect="non-scaling-stroke"/>`;}).join("");
    $("slope").innerHTML=`${side(result.byA,"A")}<svg class="slope-svg" viewBox="0 0 100 ${n*H}" preserveAspectRatio="none" style="height:${n*H}px" aria-hidden="true">${curves}</svg>${side(result.byB,"B")}`;
    renderWhy();
    $("swaps").innerHTML=result.swapped.length?`<thead><tr><th>${t("供应商","Supplier")}</th><th class="n">A → B</th><th>${t("和谁换位","Traded places with")}</th><th>${t("换位主因","Main cause")}</th><th>${t("说明","Explanation")}</th></tr></thead><tbody>`+
      result.swapped.map(r=>`<tr data-pick="${esc(r.supplier)}"><td class="who">${dot(r.supplier)}<span class="user">${esc(r.supplier)}</span></td><td class="n" data-label="A → B">${r.rankA} → ${r.rankB} ${moveTag(r)}</td><td class="user cause">${esc(r.reason.rivals.slice(0,3).join(t("、",", "))+(r.reason.rivals.length>3?t(` 等 ${r.reason.rivals.length} 家`,` +${r.reason.rivals.length-3}`):""))}</td><td class="cause"><b class="pill ${r.reason.up?"lift":"drag"}">${esc(C.reasonTag(r.reason,lang))}</b></td><td class="long">${esc(C.reasonText(r.reason,lang))}</td></tr>`).join("")+"</tbody>"
      :`<tbody><tr><td class="empty">${t("两套权重排出来的名次一样，没有换位","Both plans give the same order")}</td></tr></tbody>`;
  }
  function renderWhy(){
    const r=result.rows.find(x=>x.supplier===focus),why=r.reason,box=$("why");
    const head=`<div class="card-head"><h2>${dot(r.supplier)}<span class="user">${esc(r.supplier)}</span></h2><span class="big-move">${place(r.rankA)} → ${place(r.rankB)}</span></div>`;
    const warn=r.blocked?`<p class="why-warn"><b>${esc(C.breachText(r,lang))}</b>${esc(C.advice(r,result,lang))}</p>`:"";
    const own=`<dl class="own">${C.DIMS.map(k=>`<div class="${result.floors[k]&&r[k]<result.floors[k]?"low":""}"><dt>${L(k)}</dt><dd>${C.round(r[k])}</dd><dd class="need">${result.floors[k]?t("必达 ","Floor ")+C.round(result.floors[k]):t("不设线","No floor")}</dd><dd class="gauge" aria-hidden="true"><i style="width:${r[k]}%"></i>${result.floors[k]?`<s style="left:${result.floors[k]}%"></s>`:""}</dd></div>`).join("")}</dl>`;
    if(!why){box.innerHTML=head+warn+`<p class="why-line">${t("两套权重下名次一样","Same place under both plans")}</p>${own}`;return;}
    const most=Math.max(...why.parts.map(p=>Math.abs(p.effect)),.01);
    box.innerHTML=head+warn+`<p class="why-line">${esc(C.reasonText(why,lang))}</p>
      <table class="parts"><thead><tr><th>${t("评分项","Criterion")}</th><th>${t("权重 A→B","Weight A→B")}</th><th>${t("它 / 对方","Its / theirs")}</th><th>${t("影响分","Effect")}</th></tr></thead><tbody>${why.parts.map(p=>{
        const w=Math.abs(p.effect)/most*50;
        return `<tr class="${p.key===why.main.key?"lead":""}"><td>${L(p.key)}</td><td>${C.round(p.weightA)}→${C.round(p.weightB)}</td><td>${C.round(p.score)} / ${C.round(p.rival)}</td><td class="fx"><span class="axis"><i class="${p.effect<0?"neg":"pos"}" style="width:${w}%;${p.effect<0?"right":"left"}:50%"></i></span><b>${p.effect>0?"+":p.effect<0?"−":""}${Math.abs(p.effect).toFixed(2)}</b></td></tr>`;}).join("")}</tbody></table>
      <p class="why-sum">${t("相对差距合计变化","Net change in the gap")} <b>${why.total>0?"+":"−"}${Math.abs(why.total).toFixed(2)}</b></p>${own}`;
  }

  /* ---------- 两套权重 + 必达线 ---------- */
  function buildWeights(){
    const cell=(p,k)=>`<div class="wcell"><label><input type="number" min="0" max="100" step="1" inputmode="decimal" data-w="${p}" data-k="${k}" aria-label="${planName(p)} ${L(k)}"><i>%</i></label><input type="range" min="0" max="100" step="1" data-w="${p}" data-k="${k}" aria-label="${planName(p)} ${L(k)}" tabindex="-1"></div>`;
    const pick=p=>`<select data-set="${p}" aria-label="${planName(p)}">${C.PRESETS.map(x=>`<option value="${x.id}">${x[lang]}</option>`).join("")}<option value="" disabled>${t("自己调的","Custom")}</option></select>`;
    $("weights").innerHTML=`<div class="card-head"><h2>${t("两套权重和必达线","Weights and floors")}</h2><div class="wacts"><button type="button" class="link" id="flip">${t("A B 对调","Swap")}</button><button type="button" class="link" id="restart">${t("恢复初始","Reset")}</button></div></div>
      <div class="wgrid"><span></span><div class="whead a"><b>${planName("A")}</b>${pick("A")}</div><div class="whead b"><b>${planName("B")}</b>${pick("B")}</div><div class="whead f"><b>${t("必达线","Floor")}</b><small>${t("最低分","Minimum")}</small></div>
      ${C.DIMS.map(k=>`<span class="wname">${L(k)}</span>${cell("A",k)}${cell("B",k)}<div class="wcell floor-cell"><label><input type="number" min="0" max="100" step="1" inputmode="decimal" data-floor="${k}" placeholder="${t("不设","None")}" aria-label="${L(k)} ${t("必达线","floor")}"></label></div>`).join("")}
      <span class="wname">${t("合计","Total")}</span><div class="wsum" data-sum="A"></div><div class="wsum" data-sum="B"></div><span></span></div>
      <div class="walert" id="walert"></div>`;
  }
  function syncWeights(){
    const active=document.activeElement;
    document.querySelectorAll("#weights input[data-w]").forEach(i=>{const v=state["weights"+i.dataset.w][i.dataset.k];if(i!==active)i.value=v;if(i.type==="range")i.style.setProperty("--at",v+"%");});
    document.querySelectorAll("#weights input[data-floor]").forEach(i=>{if(i!==active)i.value=state.floors[i.dataset.floor]||"";});
    document.querySelectorAll("#weights select[data-set]").forEach(s=>{s.value=C.presetOf(state["weights"+s.dataset.set])||"";});
    document.querySelectorAll("#weights .wsum").forEach(box=>{
      const p=box.dataset.sum,sum=C.round(C.DIMS.reduce((a,k)=>a+state["weights"+p][k],0));
      box.innerHTML=sum===100?"<b>100%</b>":`<b class="off">${sum}%</b><button type="button" class="link" data-fill="${p}">${t("配到 100","Fit to 100")}</button>`;
    });
    const list=result?result.blocked:[];
    $("walert").innerHTML=list.length?list.slice(0,3).map(r=>`<p><b class="user">${esc(r.supplier)}</b>${esc(C.breachText(r,lang))}${r.rankA===1||r.rankB===1?`<em>${t("总分第一也不建议直接选为首选","Not advised as first choice, even with the top total")}</em>`:""}</p>`).join("")+(list.length>3?`<p>${t(`另有 ${list.length-3} 家没过线`,`${list.length-3} more below a floor`)}</p>`:""):`<p class="fine">${t("各家各项都过线","Every score meets its floor")}</p>`;
  }

  /* ---------- 打分表 ---------- */
  function buildEdit(){
    $("samples").innerHTML=C.SAMPLES.map(s=>`<button type="button" data-sample="${s.id}">${s[lang]}</button>`).join("");
    $("edit").innerHTML=`<thead><tr><th class="idx"></th><th>${t("供应商","Supplier")}</th>${C.DIMS.map(k=>`<th>${L(k)}</th>`).join("")}<th></th></tr></thead><tbody>${state.rows.map((r,i)=>`<tr data-row="${i}"><td class="idx">${i+1}</td><td><input type="text" maxlength="200" data-key="supplier" value="${esc(r.supplier)}" aria-label="${t("供应商","Supplier")} ${i+1}"></td>${C.DIMS.map(k=>`<td data-label="${L(k)}"><input type="text" inputmode="decimal" maxlength="20" data-key="${k}" value="${esc(r[k])}" aria-label="${L(k)} ${i+1}"></td>`).join("")}<td><button type="button" class="del" data-del="${i}" aria-label="${t("删掉这家","Remove")} ${i+1}">×</button></td></tr>`).join("")}</tbody>`;
  }
  function markEdit(){
    const bad=new Map(skipped.map(s=>[s.index,s]));
    document.querySelectorAll("#edit tbody tr").forEach(tr=>{
      const i=Number(tr.dataset.row),row=state.rows[i],s=bad.get(i);
      tr.querySelectorAll("input").forEach(input=>{
        const k=input.dataset.key,v=k==="supplier"?null:C.score(row[k]);
        const wrong=s&&(k==="supplier"?s.why!=="score":v===null);
        input.classList.toggle("wrong",!!wrong);
        input.classList.toggle("low",v!==null&&state.floors[k]>0&&v<state.floors[k]);
      });
    });
  }

  /* ---------- A4 评估单 ---------- */
  function renderSheet(){
    const box=$("sheet"),input=$("project");
    if(input!==document.activeElement)input.value=state.project;
    if(!result){box.innerHTML="";return;}
    const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
    const s=result.steady,data=chartData("A","dims",false);
    const chart=G.lines({width:innerWidth<=760?400:690,height:236,...data,floorWord:t("必达","Floor"),still:true,label:t("各项得分","Scores")});
    const rule=s?t(`四项都过必达线，方案 A 第 ${s.rankA}（${s.scoreA.toFixed(2)} 分），方案 B 第 ${s.rankB}（${s.scoreB.toFixed(2)} 分）。`,`Meets every floor. Plan A #${s.rankA} (${s.scoreA.toFixed(2)}), plan B #${s.rankB} (${s.scoreB.toFixed(2)}).`):t("每家都有单项低于必达线，暂时没有可以直接选的。","Every supplier misses at least one floor.");
    box.innerHTML=`<header><div><h1>${t("供应商选型评估单","Supplier Evaluation Sheet")}</h1><p>${t("采购项目","Project")}：<b class="user">${esc(state.project)||"________________"}</b></p></div><p>${t("日期","Date")} ${date}</p></header>
      <section class="verdict"><p>${t("建议首选","Recommended")}</p><strong class="user">${s?esc(s.supplier):t("没有合格的","None")}</strong><span>${rule}</span></section>
      <h2>${t("各项得分","Scores")}</h2>${chart.svg}
      <h2>${t("两套权重和必达线","Weights and floors")}</h2>
      <table class="tight"><thead><tr><th></th>${C.DIMS.map(k=>`<th>${L(k)}</th>`).join("")}</tr></thead><tbody>${["A","B"].map(p=>`<tr><th>${planName(p)}</th>${C.DIMS.map(k=>`<td>${C.round(result["weights"+p][k])}%</td>`).join("")}</tr>`).join("")}<tr><th>${t("必达线","Floor")}</th>${C.DIMS.map(k=>`<td>${result.floors[k]||t("不设","None")}</td>`).join("")}</tr></tbody></table>
      <h2>${t("两套排名","Two rankings")}</h2>
      <table><thead><tr><th>${t("供应商","Supplier")}</th>${C.DIMS.map(k=>`<th>${L(k)}</th>`).join("")}<th>${planName("A")}</th><th>${planName("B")}</th><th>${t("选用建议","Advice")}</th></tr></thead><tbody>${result.byA.map(r=>`<tr><th class="user">${esc(r.supplier)}</th>${C.DIMS.map(k=>`<td class="${result.floors[k]&&r[k]<result.floors[k]?"low":""}">${C.round(r[k])}</td>`).join("")}<td>${place(r.rankA)}<small>${r.scoreA.toFixed(2)}</small></td><td>${place(r.rankB)}<small>${r.scoreB.toFixed(2)}</small></td><td class="${r.blocked?"low text":"text"}">${esc(C.advice(r,result,lang))}</td></tr>`).join("")}</tbody></table>
      ${result.swapped.length?`<h2>${t("换位原因","Why places changed")}</h2><ul>${result.swapped.map(r=>`<li><b class="user">${esc(r.supplier)}</b> ${place(r.rankA)} → ${place(r.rankB)}${t("：",": ")}${esc(C.reasonText(r.reason,lang))}</li>`).join("")}</ul>`:""}
      <footer><span>${t("评估人","Evaluated by")}</span><span>${t("复核人","Checked by")}</span><span>${t("日期","Date")}</span></footer>`;
  }

  /* ---------- 文件 ---------- */
  const stamp=()=>{const d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,"0")).join("");};
  function give(name,data,type){
    const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function giveBook(name,sheets){
    const book=XLSX.utils.book_new();
    sheets.forEach(([title,table])=>{
      const sheet=XLSX.utils.aoa_to_sheet(table.map(row=>row.map(C.safeCell)));
      sheet["!cols"]=table[0].map((_,i)=>({wch:Math.min(46,Math.max(8,...table.slice(0,60).map(r=>[...String(r[i]??"")].reduce((w,c)=>w+(c.charCodeAt(0)>255?2:1),1))))}));
      XLSX.utils.book_append_sheet(book,sheet,title);
    });
    XLSX.writeFile(book,name);
  }
  async function readSheet(file){
    if(file.size>10*1024*1024)throw Object.assign(Error("请选择小于 10 MB 的表格"),{en:"Choose a file under 10 MB"});
    let book;
    if(/\.(csv|tsv)$/i.test(file.name)){
      const bytes=await file.arrayBuffer();let text=new TextDecoder("utf-8").decode(bytes);
      if(text.includes("\uFFFD"))text=new TextDecoder("gb18030").decode(bytes);
      book=XLSX.read(text,{type:"string",raw:true});
    }else book=XLSX.read(await file.arrayBuffer(),{type:"array"});
    return C.fromTable(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1,defval:"",blankrows:false}));
  }

  /* ---------- 页面 ---------- */
  function show(next){
    view=next;
    document.querySelectorAll(".view").forEach(v=>{v.hidden=v.id!=="view-"+view;});
    document.querySelectorAll("#nav button").forEach(b=>b.setAttribute("aria-current",b.dataset.view===view?"page":"false"));
    const slot=document.querySelector(`.slot[data-slot="${view}"]`);
    if(slot)slot.append($("weights"));
    if(view==="board")renderChart();
  }
  function setLang(next){
    lang=next;
    try{localStorage.setItem(LANG,lang);}catch{}
    document.documentElement.lang=lang==="en"?"en":"zh-CN";
    document.title=t("供应商评分比较器 · PANDAO","Supplier Score Comparison · PANDAO");
    document.querySelectorAll("[data-en]").forEach(n=>{n.dataset.zh??=n.textContent;n.textContent=lang==="en"?n.dataset.en:n.dataset.zh;});
    const back=t("撤销上一步","Undo");$("undo").title=back;$("undo").setAttribute("aria-label",back);
    document.querySelectorAll("#lang button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===lang));
    refresh(true);
  }
  function replaceRows(rows){colors.clear();hiddenLines.clear();focus=null;state.rows=rows;}

  document.addEventListener("click",e=>{
    const hit=(sel)=>e.target.closest(sel);let n;
    if(n=hit("#nav [data-view]"))show(n.dataset.view);
    else if(n=hit("[data-go]"))show(n.dataset.go);
    else if(n=hit("#lang [data-lang]"))setLang(n.dataset.lang);
    else if(n=hit("#mode [data-mode]")){mode=n.dataset.mode;renderChart();}
    else if(n=hit("#plan [data-plan]")){plan=n.dataset.plan;renderChart();renderRank();}
    else if(n=hit("[data-preset]")){const p=C.PRESETS.find(x=>x.id===n.dataset.preset);change("",()=>{state["weights"+plan]=C.clone(p.weights);},false);}
    else if(n=hit("[data-line]")){const name=n.dataset.line;hiddenLines.has(name)?hiddenLines.delete(name):hiddenLines.add(name);renderChart();}
    else if(n=hit("[data-pick]")){focus=n.dataset.pick;if(view!=="compare")show("compare");renderCompare();}
    else if(n=hit("[data-fill]")){const p=n.dataset.fill;change("",()=>{state["weights"+p]=Planning.normalizeWeights(state["weights"+p]);},false);}
    else if(hit("#flip"))change("",()=>{[state.weightsA,state.weightsB]=[state.weightsB,state.weightsA];},false);
    else if(hit("#restart"))change("",()=>{const fresh=C.starter();state.weightsA=fresh.weightsA;state.weightsB=fresh.weightsB;state.floors=fresh.floors;},false);
    else if(n=hit("[data-sample]"))change("",()=>replaceRows(C.starter(n.dataset.sample).rows));
    else if(n=hit("[data-del]"))change("",()=>{state.rows.splice(Number(n.dataset.del),1);if(!state.rows.length)state.rows.push({supplier:"",price:"",delivery:"",quality:"",service:""});});
    else if(hit("#add")){
      if(state.rows.length>=C.MAX_ROWS)return say(t("一次最多比较500家供应商","Up to 500 suppliers at a time"),true);
      change("",()=>state.rows.push({supplier:"",price:"",delivery:"",quality:"",service:""}));
      document.querySelector("#edit tbody tr:last-child input").focus();
    }
    else if(hit("#undo"))undo();
  });
  document.addEventListener("input",e=>{
    const i=e.target;
    if(i.dataset.w){
      const v=C.score(i.value);if(v===null)return;
      change("w"+i.dataset.w+i.dataset.k,()=>{state["weights"+i.dataset.w][i.dataset.k]=v;},false);
    }else if(i.dataset.floor){
      const v=i.value.trim()===""?0:C.score(i.value);if(v===null)return;
      change("f"+i.dataset.floor,()=>{state.floors[i.dataset.floor]=v;},false);
    }else if(i.dataset.key){
      const row=Number(i.closest("tr").dataset.row),k=i.dataset.key;
      change("r"+row+k,()=>{state.rows[row][k]=k==="supplier"?i.value:C.score(i.value)??i.value;},false);
    }else if(i.id==="project")change("project",()=>{state.project=i.value;},false);
  });
  document.addEventListener("change",attempt(async e=>{
    const i=e.target;
    if(i.dataset.set){const p=C.PRESETS.find(x=>x.id===i.value);if(p)change("",()=>{state["weights"+i.dataset.set]=C.clone(p.weights);},false);}
    else if(i.dataset.w||i.dataset.floor)syncWeights();
    else if(i.id==="swap-line"&&i.value){const last=[...colors.keys()].pop();colors.delete(last);hiddenLines.delete(last);giveColor(i.value);renderChart();renderRank();renderCompare();}
    else if(i.type==="file"&&i.files.length){
      const file=i.files[0];
      try{
        if(i.id==="load-file"){const next=C.restore(await file.text());change("",()=>{replaceRows(next.rows);state=next;});say(t("方案已读取","Plan opened"));}
        else{const rows=await readSheet(file);change("",()=>replaceRows(rows));say(t(`已导入 ${rows.length} 家`,`${rows.length} suppliers imported`));}
      }finally{i.value="";}
    }
  }));
  $("load").addEventListener("click",()=>$("load-file").click());
  $("import").addEventListener("click",()=>$("import-file").click());
  $("save").addEventListener("click",attempt(()=>{Planning.normalizeWeights(state.weightsA);Planning.normalizeWeights(state.weightsB);give(t("供应商方案_","supplier-plan-")+stamp()+".json",C.serialize(state),"application/json");}));
  $("csv").addEventListener("click",attempt(()=>give(t("供应商两套排名_","supplier-rankings-")+stamp()+".csv",C.toCsv(C.exportTables(result,lang).ranking),"text/csv;charset=utf-8")));
  $("xlsx").addEventListener("click",attempt(()=>{const x=C.exportTables(result,lang);giveBook(t("供应商两套排名_","supplier-rankings-")+stamp()+".xlsx",[[t("两套排名","Rankings"),x.ranking],[t("换位原因","Causes"),x.causes],[t("权重和必达线","Weights"),x.weights]]);}));
  $("template").addEventListener("click",attempt(()=>giveBook(t("供应商打分模板.xlsx","supplier-template.xlsx"),[[t("供应商打分","Scores"),[[t("供应商","Supplier"),...C.DIMS.map(k=>lang==="en"?L(k)+" score":L(k)+"评分")],...C.starter().rows.slice(0,2).map(r=>[r.supplier,...C.DIMS.map(k=>r[k])])]]])));
  $("print").addEventListener("click",()=>{renderSheet();window.print();});

  const plot=$("plot");
  const track=e=>{
    if(!lines)return;
    const box=plot.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    if(x<lines.left||x>lines.left+lines.plotW||y<lines.top-10||y>lines.top+lines.plotH+30)return hideTip();
    showTip(lines.column(x),y);
  };
  plot.addEventListener("pointermove",track);plot.addEventListener("pointerdown",track);
  plot.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse")hideTip();});
  let keyCol=0;
  plot.addEventListener("keydown",e=>{
    if(!lines)return;
    const step=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;
    if(e.key==="Escape")return hideTip();
    if(!step)return;
    e.preventDefault();keyCol=$("tip").hidden?0:Math.max(0,Math.min(lines.columns.length-1,keyCol+step));
    showTip(keyCol,lines.top+lines.plotH/2);
  });
  document.addEventListener("keydown",e=>{
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==="z"&&!/^(text|number)$/.test(e.target.type||"")){e.preventDefault();undo();}
  });
  let frame=0;
  new ResizeObserver(()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(view==="board")renderChart();});}).observe(plot);

  setLang(lang);show("board");
})();
