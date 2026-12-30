(function(root){
  "use strict";
  const U=root.Pandao,SVGNS="http://www.w3.org/2000/svg";
  function svg(tag,attrs,children){
    const node=document.createElementNS(SVGNS,tag);
    for(const [k,v] of Object.entries(attrs||{})) if(v!==false&&v!==null&&v!==undefined)node.setAttribute(k,String(v));
    for(const child of [].concat(children||[])) if(child!==null&&child!==undefined)node.append(child);
    return node;
  }
  function compact(n){
    const v=Number(n)||0,a=Math.abs(v);
    if(a>=1e9)return (v/1e9).toFixed(1)+"B";
    if(a>=1e6)return (v/1e6).toFixed(1)+"M";
    if(a>=1e3)return (v/1e3).toFixed(1)+"K";
    return v.toFixed(0);
  }
  function card(title,children,cls){
    return U.h("section",{class:"card"+(cls?" "+cls:"")},[title?U.h("h3",{text:title}):null].concat([].concat(children||[])));
  }
  function heading(text){return U.h("h3",{text});}
  function bars(items,format){
    const money=format||U.money;
    const max=Math.max(0,...items.map(r=>Math.max(0,r.value)));
    const chart=U.h("div",{class:"business-bars"},items.slice(0,500).map(r=>U.h("div",{class:"business-bar"},[
      U.h("div",{class:"bar-label"},[U.h("span",{raw:true,text:r.label}),U.h("strong",{text:money(r.value)})]),
      U.h("div",{class:"bar-track"},U.h("div",{class:"bar-fill"+(r.alert?" alert":"")+(r.tone?" tone-"+r.tone:""),style:"width:"+(max?Math.max(0,r.value)/max*100:0)+"%"}))
    ])));
    if(items.length>500)chart.prepend(U.h("p",{text:"图表预览前500项；导出包含全部结果。"}));
    return chart;
  }
  function table(columns,rows){
    const t=U.table(columns,rows.slice(0,500));
    if(rows.length>500)return U.h("div",{},[U.h("p",{text:"表格预览前500行；导出包含全部结果。"}),t]);
    return t;
  }
  function stackedBar(segments,options){
    const list=(segments||[]).map(s=>({label:s.label,value:Math.max(0,Number(s.value)||0),tone:s.tone||"neutral"}));
    const total=list.reduce((sum,s)=>sum+s.value,0);
    const format=(options&&options.format)||U.money;
    return U.h("div",{class:"stacked-bar"},[
      U.h("div",{class:"stacked-track"},list.map(s=>U.h("div",{class:"stacked-seg tone-"+s.tone,style:"width:"+(total?s.value/total*100:0)+"%",title:s.label+" "+format(s.value)}))),
      U.h("div",{class:"stacked-legend"},list.map(s=>U.h("div",{class:"legend-item"},[
        U.h("span",{class:"legend-dot tone-"+s.tone}),
        U.h("span",{class:"legend-label",text:s.label}),
        U.h("strong",{class:"legend-value",text:format(s.value)}),
        U.h("span",{class:"legend-pct",text:total?(s.value/total*100).toFixed(1)+"%":"0.0%"})
      ])))
    ]);
  }
  function legendItem(cls,label){
    return U.h("span",{class:"legend-item"},[U.h("span",{class:"legend-swatch "+cls}),U.h("span",{text:label})]);
  }
  function cashChart(details,options){
    const opts=options||{};
    const rows=(details||[]).slice(0,72);
    const W=720,H=290,padL=62,padR=20,padT=22,padB=52;
    const reserve=Number(opts.reserve)||0;
    const closings=rows.map(r=>Number(r.closing)||0);
    const nets=rows.map(r=>Number(r.net)||0);
    const maxV=Math.max(reserve,0,...closings,...nets),minV=Math.min(0,...closings,...nets);
    const span=(maxV-minV)||1,plotW=W-padL-padR,plotH=H-padT-padB;
    const x=i=>rows.length<=1?padL+plotW/2:padL+(i*plotW)/(rows.length-1);
    const y=v=>padT+((maxV-v)/span)*plotH;
    const zeroY=y(0);
    const barW=Math.max(3,Math.min(24,(plotW/Math.max(1,rows.length))*0.38));
    const root=svg("svg",{viewBox:"0 0 "+W+" "+H,class:"cash-chart",role:"img","aria-label":opts.label||"净现金流与期末余额"});
    root.append(svg("rect",{x:padL,y:padT,width:plotW,height:plotH,class:"chart-plot"}));
    for(const v of [maxV,(maxV+minV)/2,minV])root.append(svg("line",{x1:padL,x2:W-padR,y1:y(v),y2:y(v),class:"chart-grid"}));
    root.append(svg("line",{x1:padL,x2:W-padR,y1:zeroY,y2:zeroY,class:"chart-zero"}));
    if(reserve>minV&&reserve<maxV)root.append(svg("line",{x1:padL,x2:W-padR,y1:y(reserve),y2:y(reserve),class:"chart-reserve"}));
    rows.forEach((r,i)=>{
      const v=nets[i],top=v>=0?y(v):zeroY,height=Math.max(1,Math.abs(y(v)-zeroY));
      root.append(svg("rect",{x:x(i)-barW/2,y:top,width:barW,height:height,class:"chart-net "+(v<0?"is-neg":"is-pos")}));
    });
    if(rows.length){
      root.append(svg("polyline",{points:rows.map((r,i)=>x(i)+","+y(closings[i])).join(" "),class:"chart-line"}));
      rows.forEach((r,i)=>{
        const c=closings[i],tone=c<0?"loss":c<reserve?"thin":"healthy";
        root.append(svg("circle",{cx:x(i),cy:y(c),r:c<0?5.5:4,class:"chart-dot tone-"+tone}));
      });
    }
    for(const v of [maxV,0,minV]){
      const t=svg("text",{x:padL-8,y:y(v)+4,class:"chart-axis","text-anchor":"end"});
      t.textContent=compact(v);
      root.append(t);
    }
    if(reserve>minV&&reserve<maxV){
      const t=svg("text",{x:W-padR,y:y(reserve)-6,class:"chart-axis is-reserve","text-anchor":"end"});
      t.textContent=compact(reserve);
      root.append(t);
    }
    const step=Math.max(1,Math.ceil(rows.length/8));
    rows.forEach((r,i)=>{
      if(i%step!==0&&i!==rows.length-1)return;
      const t=svg("text",{x:x(i),y:H-padB+20,class:"chart-axis","text-anchor":"middle"});
      t.textContent=String(r.month||"");
      root.append(t);
    });
    return U.h("div",{class:"chart-wrap"},[root,U.h("div",{class:"chart-legend"},[
      legendItem("chart-line","期末余额"),
      legendItem("chart-net is-pos","当月净流入"),
      legendItem("chart-net is-neg","当月净流出"),
      legendItem("chart-reserve","最低预留"),
      legendItem("chart-dot tone-loss","资金缺口红警")
    ])]);
  }
  function panda(){
    const src=root.PandaoPanda&&root.PandaoPanda.dataUri;
    if(!src)return null;
    return U.h("img",{class:"hero-panda",src:src,alt:"",role:"presentation"});
  }
  function heroCard(hero){
    if(!hero)return null;
    const kpi=hero.kpi||{},tone=kpi.tone||"healthy";
    const status=hero.status||{text:"",tone:tone};
    return U.h("section",{class:"card hero-card tone-"+tone},[
      U.h("div",{class:"hero-main"},[
        U.h("p",{class:"eyebrow",text:hero.eyebrow||""}),
        U.h("div",{class:"kpi"},[
          U.h("span",{class:"kpi-label",text:kpi.label||""}),
          U.h("span",{class:"kpi-value",text:kpi.value||""}),
          U.h("span",{class:"kpi-unit",text:kpi.unit||""})
        ]),
        U.h("div",{class:"hero-aux"},(hero.aux||[]).map(a=>U.h("div",{class:"aux"},[
          U.h("span",{class:"aux-label",text:a[0]}),
          U.h("strong",{class:"aux-value",raw:true,text:a[1]}),
          a[2]?U.h("span",{class:"aux-unit",text:a[2]}):null
        ]))),
        U.h("div",{class:"status-pill tone-"+status.tone,text:status.text||""})
      ]),
      panda()
    ]);
  }
  function workbench(config){
    document.body.classList.add("planning-tool");
    if(config.key==="schedule")document.body.classList.add("schedule-tool");
    const app=U.mount(Object.assign({},config,{nav:[
      {label:config.inputTitle,href:"#sec-input",active:true},
      {label:config.outputTitle,href:"#sec-output"},
      {label:"导入与模板",href:"#sec-import"}
    ]}));
    const input=U.panel(config.inputTitle),output=app.output,tools=app.tools;
    input.id="sec-input";output.id="sec-output";
    const form=U.h("form"),grid=U.h("div",{class:"grid"});
    for(const [label,key,value,type,choices] of config.parameters||[])grid.append(U.field(label,key,value,type||"text",choices).wrap);
    form.append(grid);input.append(form);
    const badgeEl=config.badge?U.h("span",{class:"weight-sum"}):null;
    if(badgeEl){const title=input.querySelector("h2");if(title)title.append(badgeEl);}
    function updateBadge(){
      if(!badgeEl||!config.badge)return;
      try{
        const b=config.badge(U.values(form))||{};
        U.clear(badgeEl);
        if(b.label)badgeEl.append(U.h("span",{text:b.label}),U.h("strong",{text:b.value||""}));
        badgeEl.className="weight-sum"+(b.tone==="ok"?" is-ok":b.tone==="bad"?" is-bad":"");
      }catch(e){U.clear(badgeEl);badgeEl.className="weight-sum";}
    }
    const toolCtx=()=>({records,params:params(),setParams,setParam:(k,v)=>setParams({[k]:v}),snapshot,markEdited,recalc,applyPreset});
    if(config.inputTools&&config.inputTools.length){
      input.append(U.actions(...config.inputTools.map(t=>{
        const b=U.button(t.label,()=>t.run(toolCtx()));
        b.className="btn"+(t.primary?" primary":"");
        return b;
      })));
    }
    let records=config.examples.map(r=>({...r})),page=0,lastValue=null,filterKey="",timer=null,undo=null,undoTag=null,calcError=false,activePreset="",pills=null;
    const size=10,sourceState={text:"示例资料",isDemo:true};
    let committed={records:records.map(r=>({...r})),params:U.values(form),source:{text:"示例资料",isDemo:true}};
    const edit=U.h("div"),pages=U.h("div",{class:"actions"});
    const undoButton=U.button("撤销上一步",()=>undoLast());
    undoButton.disabled=true;
    function setSource(text,isDemo){sourceState.text=text;sourceState.isDemo=isDemo;U.source(text,{isDemo});}
    function markPreset(key){activePreset=key||"";if(pills)for(const b of pills.children)b.classList.toggle("is-active",b.dataset.preset===activePreset);}
    function params(){const p=U.values(form);if('currency' in p&&!String(p.currency).trim())throw Error("请填写币种");return p;}
    function setParams(obj){for(const [k,v] of Object.entries(obj||{})){const f=form.elements[k];if(f)f.value=v;}}
    function commit(){committed={records:records.map(r=>({...r})),params:U.values(form),source:{...sourceState}};}
    function snapshot(tag){
      if(tag&&undoTag===tag)return;
      undo={records:committed.records.map(r=>({...r})),params:{...committed.params},source:{...committed.source}};
      undoTag=tag||null;
      undoButton.disabled=false;
    }
    function markEdited(){setSource("手动资料",false);markPreset("");}
    function undoLast(){
      if(!undo)return;
      records=undo.records.map(r=>({...r}));
      setParams(undo.params);
      setSource(undo.source.text,undo.source.isDemo);
      markPreset("");
      undo=null;undoTag=null;undoButton.disabled=true;
      page=Math.min(page,Math.max(0,Math.ceil(records.length/size)-1));
      render();recalc();
      U.notice("已撤销上一步");
    }
    function mapped(data){
      const missing=config.columns.filter(c=>!data.headers.includes(c.label));
      if(missing.length)throw Error("表格缺少列："+missing.map(c=>c.label).join("、")+"。请使用输入模板。");
      return data.rows.map(row=>Object.fromEntries(config.columns.map(c=>[c.key,c.key==="billable"&&/^(yes|no)$/i.test(String(row[c.label]))?(String(row[c.label]).toLowerCase()==="yes"?"是":"否"):row[c.label]])));
    }
    function render(){
      page=Math.min(page,Math.max(0,Math.ceil(records.length/size)-1));
      const head=U.h("thead",{},U.h("tr",{},[...config.columns.map(c=>U.h("th",{text:c.label})),U.h("th",{text:"操作"})]));
      const body=U.h("tbody",{},records.slice(page*size,(page+1)*size).map((r,i)=>{
        const index=page*size+i;
        return U.h("tr",{},[...config.columns.map(c=>{
          const f=U.field(c.label,"row-"+index+"-"+c.key,r[c.key]??"",c.type||"text",c.choices);
          f.input.setAttribute("aria-label","第"+(index+1)+"行"+c.label);
          const tag="cell:"+index+":"+c.key;
          const onEdit=()=>{snapshot(tag);r[c.key]=f.input.value;markEdited();schedule();};
          f.input.addEventListener("input",onEdit);
          f.input.addEventListener("change",onEdit);
          return U.h("td",{},f.input);
        }),U.h("td",{},U.button("移除",()=>{snapshot("remove:"+index);records.splice(index,1);markEdited();render();recalc();}))]);
      }));
      U.clear(edit).append(U.h("div",{class:"table-wrap editor-table"},U.h("table",{},[head,body])));
      U.clear(pages).append(
        U.button("上一页",()=>{if(page>0){page--;render();}}),
        U.h("span",{class:"page-state",text:"第"+(page+1)+" / "+Math.max(1,Math.ceil(records.length/size))+"页 · 共"+records.length+"行"}),
        U.button("下一页",()=>{if((page+1)*size<records.length){page++;render();}})
      );
    }
    function schedule(){
      if(timer){clearTimeout(timer);timer=null;}
      if(records.length>500){timer=setTimeout(()=>{timer=null;recalc();},150);return;}
      recalc();
    }
    function renderOutput(value){
      const p=params();
      const ctx={records,params:p,filter:filterKey,setParams,setParam:(k,v)=>setParams({[k]:v}),snapshot,markEdited,recalc,applyPreset};
      const nodes=[heroCard(config.hero?config.hero(value,p):null)];
      if(config.filters&&config.filters.length){
        nodes.push(U.h("div",{class:"filter-pills",role:"group","aria-label":"筛选"},config.filters.map(f=>{
          const b=U.button(f.label,()=>{filterKey=f.key;if(lastValue)renderOutput(lastValue);else recalc();});
          if(f.key===filterKey)b.className="btn pill is-active";
          else b.className="btn pill";
          return b;
        })));
      }
      for(const node of config.view(value,p,ctx)||[])if(node)nodes.push(node);
      U.clear(output).append(...nodes);
    }
    function recalc(){
      updateBadge();
      let value;
      try{value=config.compute(records,params());}
      catch(e){
        calcError=true;
        output.classList.add("is-stale");
        U.notice(e.message,true);
        return false;
      }
      lastValue=value;
      if(calcError){calcError=false;const n=document.querySelector("#notice");if(n)n.className="notice";}
      output.classList.remove("is-stale");
      renderOutput(value);
      commit();
      return true;
    }
    function applyPreset(preset){
      snapshot("preset:"+preset.key);
      records=preset.rows.map(r=>({...r}));
      setParams(preset.params);
      page=0;filterKey="";
      render();
      setSource("预设："+preset.label,true);
      markPreset(preset.key);
      recalc();
    }
    form.addEventListener("input",e=>{snapshot("form:"+((e.target&&e.target.name)||""));markEdited();schedule();});
    form.addEventListener("change",e=>{snapshot("form:"+((e.target&&e.target.name)||""));markEdited();schedule();});
    input.append(edit,pages,U.actions(
      U.button("添加一行",()=>{if(records.length>=20000)throw Error("单次最多20,000行");snapshot("add");records.push(Object.fromEntries(config.columns.map(c=>[c.key,c.default??""])));page=Math.floor((records.length-1)/size);markEdited();render();recalc();}),
      U.button("恢复演示",()=>{
        snapshot("demo");
        records=config.examples.map(r=>({...r}));
        setParams(Object.fromEntries((config.parameters||[]).map(p=>[p[1],p[2]])));
        page=0;filterKey="";
        render();setSource("示例资料",true);markPreset("");recalc();
      }),
      undoButton,
      U.button(config.calculateLabel,()=>recalc(),true)
    ));
    const files=U.panel("导入与模板");
    files.id="sec-import";
    files.append(U.fileInput("选择表格",async file=>{
      const data=await U.readRows(file,config.columns.filter(c=>c.type==="date").map(c=>c.label),config.columns.map(c=>c.label));
      const candidate=mapped(data),value=config.compute(candidate,params());
      snapshot("import");
      records=candidate;page=0;filterKey="";
      render();lastValue=value;renderOutput(value);
      setSource("文件："+file.name,false);
      markPreset("");
      commit();
      U.notice("已读取 "+records.length+" 行");
    }),U.actions(U.button("下载输入模板",()=>U.exportRows("输入模板.xlsx",config.examples.map(r=>Object.fromEntries(config.columns.map(c=>[c.label,r[c.key]??""])))))));
    const presetList=U.presets(config.presetsKey||config.key);
    pills=U.h("div",{class:"preset-pills",role:"group","aria-label":"预设"},presetList.map(p=>{
      const b=U.button(p.label,()=>applyPreset(p));
      b.className="btn pill";
      b.dataset.preset=p.key;
      return b;
    }));
    const toolButtons=U.h("div",{class:"tool-buttons"},[
      U.button(config.copyLabel||"复制摘要",()=>{
        const v=config.compute(records,params());
        return U.copyText(config.summary(v,params())).then(()=>U.notice("已复制摘要"));
      }),
      U.button(config.exportLabel,()=>{const v=config.compute(records,params());U.exportRows(config.title+".xlsx",config.export(v,params()));}),
      U.button("打印",()=>{window.print();})
    ]);
    tools.append(pills,toolButtons);
    if(config.tools&&config.tools.length){
      tools.append(U.h("div",{class:"tool-buttons extra"},config.tools.map(t=>{
        const b=U.button(t.label,()=>t.run({records,params:params(),setParams,setParam:(k,v)=>setParams({[k]:v}),snapshot,markEdited,recalc,applyPreset}));
        b.className="btn"+(t.primary?" primary":"");
        return b;
      })));
    }
    const moveLang=()=>{const b=document.getElementById("pandao-language");if(b&&b.parentElement!==tools)tools.append(b);};
    moveLang();
    document.addEventListener("DOMContentLoaded",moveLang);
    app.input.append(input,files);
    render();setSource("示例资料",true);recalc();
    return {app,output,records:()=>records,recalc};
  }
  root.ToolEditor={workbench,bars,table,heading,card,stackedBar,cashChart,heroCard};
})(globalThis);
