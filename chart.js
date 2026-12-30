(function(root){
  "use strict";
  const COLORS=["#2563eb","#e07a00","#0e9aa7","#a23bc4","#e0569b","#a87900"];
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const f=v=>Math.round(v*10)/10;

  function domain(values){
    const low=Math.min(...values),high=Math.max(...values);
    let lo=Math.max(0,Math.floor((low-3)/10)*10),hi=Math.min(100,Math.ceil((high+2)/10)*10);
    if(hi-lo<20)lo=Math.max(0,hi-20);
    return [lo,hi];
  }

  // 末端文字挨得太近就上下错开，再用细线连回线头
  function spread(items,gap,top,bottom){
    const sorted=[...items].sort((a,b)=>a.y-b.y);
    sorted.forEach((it,i)=>{it.at=Math.max(it.y,i?sorted[i-1].at+gap:top);});
    for(let i=sorted.length-1;i>=0;i--){
      const limit=i===sorted.length-1?bottom:sorted[i+1].at-gap;
      if(sorted[i].at>limit)sorted[i].at=limit;
    }
    return sorted;
  }

  // columns:[{label,note,floor,total}]  series:[{name,color,values,broken,end}]
  function lines({width,height,columns,series,floorWord="必达",label="",still=false,endNames=true}){
    const left=38,right=endNames?Math.min(168,Math.max(118,width*.17)):14,top=18,bottom=columns.some(c=>c.floor)?48:32;
    const plotW=width-left-right,plotH=height-top-bottom,band=plotW/columns.length;
    const [lo,hi]=domain([...series.flatMap(s=>s.values),...columns.filter(c=>c.floor).map(c=>c.floor)]);
    const x=i=>left+band*(i+.5),y=v=>top+plotH*(1-(v-lo)/(hi-lo));
    const step=hi-lo<=30?5:hi-lo<=60?10:20,out=[];
    out.push(`<svg class="chart-svg" width="${f(width)}" height="${f(height)}" viewBox="0 0 ${f(width)} ${f(height)}" ${still?'role="img"':'role="application" tabindex="0"'} aria-label="${esc(label)}">`);
    columns.forEach((c,i)=>{if(c.total)out.push(`<rect class="band-total" x="${f(left+band*i)}" y="${top-8}" width="${f(band)}" height="${f(plotH+8)}" rx="10"/>`);});
    for(let v=lo;v<=hi+.01;v+=step)out.push(`<line class="grid" x1="${left}" x2="${f(left+plotW)}" y1="${f(y(v))}" y2="${f(y(v))}"/><text class="tick" x="${left-9}" y="${f(y(v)+4)}" text-anchor="end">${v}</text>`);
    columns.forEach((c,i)=>{out.push(`<text class="col${c.total?" strong":""}" x="${f(x(i))}" y="${f(height-bottom+22)}" text-anchor="middle">${esc(c.label)}</text>`);
      if(c.floor)out.push(`<text class="floor-text" x="${f(x(i))}" y="${f(height-bottom+38)}" text-anchor="middle">${esc(floorWord)} ${c.floor}</text>`);});
    columns.forEach((c,i)=>{
      if(!c.floor)return;
      const a=left+band*i+6,b=left+band*(i+1)-6;
      out.push(`<line class="floor" x1="${f(a)}" x2="${f(b)}" y1="${f(y(c.floor))}" y2="${f(y(c.floor))}"/>`);
    });
    out.push(`<g class="cross" visibility="hidden"><line class="cross-v" y1="${top-8}" y2="${f(top+plotH)}"/><line class="cross-h" x1="${left}" x2="${f(left+plotW)}"/><g class="cross-tag"><rect x="2" width="32" height="18" y="-9" rx="5"/><text x="18" y="4" text-anchor="middle"></text></g></g>`);
    series.forEach(s=>{
      out.push(`<g class="line" data-name="${esc(s.name)}"><path d="${s.values.map((v,i)=>(i?"L":"M")+f(x(i))+" "+f(y(v))).join("")}" stroke="${s.color}"/>`);
      s.values.forEach((v,i)=>out.push(`<circle class="dot" data-col="${i}" cx="${f(x(i))}" cy="${f(y(v))}" r="4.5" fill="${s.color}"/>`+
        (s.broken&&s.broken[i]?`<circle class="ring" cx="${f(x(i))}" cy="${f(y(v))}" r="8.5"/>`:"")));
      out.push("</g>");
    });
    if(endNames){
      const last=columns.length-1,from=x(last)+7,to=left+plotW+4,room=right-14;
      spread(series.map(s=>({s,y:y(s.values[last])})),18,top+4,top+plotH-2).forEach(it=>{
        const chars=Math.max(4,Math.floor((room-42)/12.5)),name=[...it.s.name];
        const wide=name.reduce((w,c)=>w+(c.charCodeAt(0)>255?1:.56),0);
        let cut=it.s.name;
        if(wide>chars){let w=0,k=0;for(;k<name.length;k++){w+=name[k].charCodeAt(0)>255?1:.56;if(w>chars-1)break;}cut=name.slice(0,k).join("")+"…";}
        out.push(`<path class="leader" d="M${f(from)} ${f(it.y)}L${f(to-2)} ${f(it.at)}" stroke="${it.s.color}"/><text class="end" x="${f(to+3)}" y="${f(it.at+4)}"><tspan class="end-score">${it.s.values[last].toFixed(2)}</tspan><tspan dx="6">${esc(cut)}</tspan></text>`);
      });
    }
    out.push("</svg>");
    return {svg:out.join(""),x,y,left,right,top,plotW,plotH,band,lo,hi,columns,series,
      column:px=>Math.max(0,Math.min(columns.length-1,Math.floor((px-left)/band))),
      value:py=>Math.max(lo,Math.min(hi,lo+(hi-lo)*(1-(py-top)/plotH)))};
  }

  const api={COLORS,lines,esc,spread,domain};
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.SupplierChart=api;
})(globalThis);
