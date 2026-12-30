(function(){
  "use strict";
  const U=Pandao,E=ToolEditor,P=Planning;
  const lang=()=>(typeof PandaoLang!=="undefined"&&PandaoLang.language==="en"?"en":"zh");
  function toneOf(v){
    if(v.criticalCount>0)return "loss";
    if(v.tie||v.winnerBelowFloor||v.flaggedCount>0)return "thin";
    return "healthy";
  }
  function statusText(v){
    if(v.criticalCount>0)return "有单项红警";
    if(v.tie)return "前两名并列";
    if(v.winnerBelowFloor)return "首选有低分项";
    if(v.flaggedCount>0)return "有低分供应商";
    return "首选稳定";
  }
  function scoreTable(v){
    const head=U.h("thead",{},U.h("tr",{},["排名","供应商","价格","质量","交期","服务","综合评分","预警"].map(t=>U.h("th",{text:t}))));
    const body=U.h("tbody",{},v.details.map(r=>U.h("tr",{},[
      U.h("td",{class:"numeric",text:String(r.rank)}),
      U.h("td",{raw:true,text:r.supplier}),
      ...["price","quality","delivery","service"].map(k=>U.h("td",{class:"numeric"+(r[k]<=v.criticalScore?" tone-loss":r[k]<v.minScore?" tone-thin":""),text:String(r[k])})),
      U.h("td",{class:"numeric",text:r.score.toFixed(2)}),
      U.h("td",{},r.belowFloor?U.h("span",{class:"score-flag",text:"低分预警"}):U.h("span",{text:"—"}))
    ])));
    return U.h("div",{class:"table-wrap"},U.h("table",{},[head,body]));
  }
  E.workbench({
    key:"suppliers",
    title:"供应商评分比较器",
    icon:"◇",
    category:"采购决策",
    description:"设置价格、质量、交期和服务权重，比较供应商评分。",
    repo:"https://github.com/tianchaodaxing-beep/pandao-suppliers",
    inputTitle:"供应商评分",
    outputTitle:"评分结果",
    presetsKey:"suppliers",
    columns:[
      {label:"供应商",key:"supplier"},
      ...[["价格评分","price"],["质量评分","quality"],["交期评分","delivery"],["服务评分","service"]].map(([label,key])=>({label,key,type:"number",default:0}))
    ],
    examples:[
      {supplier:"演示供应商甲",price:80,quality:90,delivery:75,service:85},
      {supplier:"演示供应商乙",price:85,quality:80,delivery:90,service:75},
      {supplier:"演示供应商丙",price:70,quality:95,delivery:80,service:90}
    ],
    parameters:[["价格权重（%）","price",25,"number"],["质量权重（%）","quality",35,"number"],["交期权重（%）","delivery",25,"number"],["服务权重（%）","service",15,"number"]],
    calculateLabel:"比较供应商",
    exportLabel:"导出评分结果",
    copyLabel:"复制评估结论",
    badge:p=>{const s=P.weightSum(p);return {label:"权重合计",value:s.total+"%",tone:s.ok?"ok":"bad"};},
    inputTools:[
      {label:"自动配平到 100%",primary:true,run:ctx=>{const w=P.normalizeWeights(ctx.params);ctx.snapshot("normalize");ctx.setParams(w);ctx.markEdited();ctx.recalc();}},
      ...P.weightStrategies.map(s=>({label:s.label,run:ctx=>{ctx.snapshot("strategy:"+s.key);ctx.setParams(s.weights);ctx.markEdited();ctx.recalc();}}))
    ],
    compute:(rows,p)=>P.supplierAnalysis(rows,p),
    export:(v,p)=>v.details.map(r=>({排名:r.rank,供应商:r.supplier,价格评分:r.price,质量评分:r.quality,交期评分:r.delivery,服务评分:r.service,综合评分:r.score,单项预警:r.belowFloor?"是":"否",最低单项分:r.weakestScore,"价格权重（%）":Number(p.price),"质量权重（%）":Number(p.quality),"交期权重（%）":Number(p.delivery),"服务权重（%）":Number(p.service)})),
    summary:(v,p)=>P.formatSupplierSummary(v,{weights:p,lang:lang()}),
    hero:(v,p)=>({
      eyebrow:"PANDAO // AI 选商雷达",
      kpi:{label:"第一名综合分",value:v.details[0].score.toFixed(2),unit:"分",tone:toneOf(v)},
      aux:[["首选供应商",v.winner,""],["领先第二名",v.tie?"并列":v.leadMargin.toFixed(2),"分"],["单项预警家数",String(v.flaggedCount),"家"]],
      status:{text:statusText(v),tone:toneOf(v)}
    }),
    view:(v,p)=>[
      E.card("当前权重结构",[
        E.stackedBar([
          {label:"价格",value:Number(p.price),tone:"thin"},
          {label:"质量",value:Number(p.quality),tone:"healthy"},
          {label:"交期",value:Number(p.delivery),tone:"info"},
          {label:"服务",value:Number(p.service),tone:"neutral"}
        ],{format:n=>n+"%"})
      ]),
      E.card("供应商评分对比",[
        E.bars(v.details.map(r=>({label:r.supplier,value:r.score,tone:r.isCritical?"loss":r.belowFloor?"thin":"healthy"})),n=>n.toFixed(2)+" 分")
      ]),
      E.card("评分明细",[scoreTable(v)])
    ]
  });
})();
