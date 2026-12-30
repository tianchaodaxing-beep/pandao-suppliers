(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Planning = api;
})(globalThis, function () {
  "use strict";
  const DAY = 86400000, MAX = Number.MAX_SAFE_INTEGER;
  function number(value, label, min = 0, max = MAX) {
    if (value === null || value === undefined || String(value).trim() === "") throw Error("请填写" + label);
    const text=String(value).trim();
    if(!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text))throw Error(label+"须为有效数字");
    const n = Number(text.replace(/,/g, ""));
    if (!Number.isFinite(n) || n < min || n > max) throw Error(label + "超出允许范围");
    return n;
  }
  function integer(value, label, min = 0, max = MAX) {
    const n = number(value, label, min, max);
    if (!Number.isSafeInteger(n)) throw Error(label + "须为整数");
    return n;
  }
  function checked(n) {
    if (!Number.isSafeInteger(n)) throw Error("合计数值超出可计算范围");
    return n;
  }
  function cents(value, label, min = 0) {
    const n=number(value,label,min,MAX/100),[mantissa,exponent="0"]=String(Math.abs(n)).split("e");
    return checked(Math.sign(n)*Math.round(Number(mantissa+"e"+(Number(exponent)+2))));
  }
  const money = n => n / 100;
  const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
  function date(value, label = "日期") {
    const s = String(value ?? "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error(label + "请填写为 YYYY-MM-DD");
    const n = Date.parse(s + "T00:00:00Z");
    if (!Number.isFinite(n) || new Date(n).toISOString().slice(0, 10) !== s || s < "1900-01-01" || s > "2100-12-31") throw Error(label + "须为1900至2100年内的有效日期");
    return n;
  }
  const iso = n => new Date(n).toISOString().slice(0, 10);
  function rows(input, max = 20000) {
    if (!Array.isArray(input) || !input.length) throw Error("请至少填写一行资料");
    if (input.length > max) throw Error("单次最多处理" + max + "行，请拆分资料");
  }
  function name(value, label) {
    const s = String(value ?? "").trim();
    if (!s) throw Error("请填写" + label);
    if (s.length > 200) throw Error(label + "最多200个字符");
    return s;
  }
  function unique(seen, key, label) {
    if (seen.has(key)) throw Error(label + "重复：" + key);
    seen.add(key);
  }
  function aging(input, asOf) {
    rows(input);
    const today = date(asOf, "统计日期"), seen = new Set(), customers = new Map();
    const labels = ["未逾期", "逾期1至30天", "逾期31至60天", "逾期61至90天", "逾期91至180天", "逾期超过180天"];
    const buckets = labels.map(label => ({ label, cents: 0, count: 0 }));
    let billed = 0, paid = 0, outstanding = 0, overdue = 0;
    const details = input.map((r, index) => {
      const invoice = name(r.invoice, "第" + (index + 1) + "行账单编号"), customer = name(r.customer, "客户");
      unique(seen, invoice, "账单编号");
      const due = date(r.due, invoice + "到期日期"), amount = cents(r.amount, invoice + "账单金额"), received = cents(r.paid, invoice + "已收金额");
      if (received > amount) throw Error(invoice + "已收金额不能大于账单金额");
      const balance = amount - received, days = Math.max(0, (today - due) / DAY);
      const bucket = days === 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : days <= 180 ? 4 : 5;
      billed = checked(billed + amount); paid = checked(paid + received); outstanding = checked(outstanding + balance);
      if (balance) { buckets[bucket].cents = checked(buckets[bucket].cents + balance); buckets[bucket].count++; }
      if (balance && days > 0) overdue = checked(overdue + balance);
      const group = customers.get(customer) || { customer, cents: 0, overdue: 0, count: 0 };
      group.cents = checked(group.cents + balance); group.overdue = checked(group.overdue + (days > 0 ? balance : 0)); group.count++;
      customers.set(customer, group);
      return { invoice, customer, due: iso(due), amount: money(amount), paid: money(received), balance: money(balance), days: balance ? days : 0, bucket: balance ? labels[bucket] : "已结清", status: balance === 0 ? "已结清" : due > today ? "未到期" : due === today ? "今天到期" : "已逾期" };
    });
    return { details, billed: money(billed), paid: money(paid), outstanding: money(outstanding), overdue: money(overdue), buckets: buckets.map(b => ({ label: b.label, amount: money(b.cents), count: b.count })), customers: [...customers.values()].sort((a,b) => b.cents-a.cents || a.customer.localeCompare(b.customer)).map(g => ({ customer: g.customer, balance: money(g.cents), overdue: money(g.overdue), count: g.count })) };
  }
  function month(value) {
    const s = String(value ?? "").trim();
    if (!/^\d{4}-\d{2}$/.test(s)) throw Error("月份请填写为 YYYY-MM");
    date(s + "-01", "月份");
    return Number(s.slice(0,4)) * 12 + Number(s.slice(5)) - 1;
  }
  const monthString = n => Math.floor(n / 12) + "-" + String(n % 12 + 1).padStart(2, "0");
  function cashflow(input, opening, reserve = 0) {
    rows(input);
    let balance = cents(opening, "期初余额", -MAX/100), totalIn = 0, totalOut = 0;
    const limit = cents(reserve, "最低预留金额"), groups = new Map();
    for (const r of input) {
      const key = month(r.month), inc = cents(r.income, "预计收入"), out = cents(r.expense, "预计支出");
      const group = groups.get(key) || { income: 0, expense: 0 };
      group.income = checked(group.income + inc); group.expense = checked(group.expense + out); groups.set(key, group);
    }
    const keys = [...groups.keys()], first = Math.min(...keys), last = Math.max(...keys);
    if (last - first >= 36) throw Error("预算跨度最多36个月，请缩小月份范围");
    const details = [];
    for (let n = first; n <= last; n++) {
      const g = groups.get(n) || { income: 0, expense: 0 }, start = balance;
      balance = checked(checked(balance + g.income) - g.expense); totalIn = checked(totalIn + g.income); totalOut = checked(totalOut + g.expense);
      details.push({ month: monthString(n), opening: money(start), income: money(g.income), expense: money(g.expense), net: money(g.income-g.expense), closing: money(balance), status: balance < 0 ? "资金缺口" : balance < limit ? "低于预留" : "充足" });
    }
    return { details, income: money(totalIn), expense: money(totalOut), closing: money(balance), lowest: Math.min(...details.map(r => r.closing)), firstShortfall: details.find(r => r.closing < money(limit))?.month || "", reserve: money(limit) };
  }
  const criteria = ["price", "quality", "delivery", "service"];
  function suppliers(input, weights) {
    rows(input);
    const values = criteria.map(k => number(weights[k], "评分权重", 0, 100));
    if (Math.abs(values.reduce((a,b)=>a+b,0) - 100) > 0.000001) throw Error("四项评分权重合计须为100%");
    const seen = new Set();
    const details = input.map(r => {
      const supplier = name(r.supplier, "供应商名称"); unique(seen, supplier, "供应商名称");
      const score = Object.fromEntries(criteria.map(k => [k,number(r[k], supplier + "评分", 0, 100)]));
      return { supplier, ...score, score: round(criteria.reduce((total,k,i)=>total+score[k]*values[i]/100,0)) };
    }).sort((a,b)=>b.score-a.score || a.supplier.localeCompare(b.supplier));
    let rank = 0;
    details.forEach((r,i)=>{if(i===0 || r.score!==details[i-1].score)rank=i+1;r.rank=rank;});
    return { details, best: details.filter(r=>r.rank===1).map(r=>r.supplier), average: round(details.reduce((a,r)=>a+r.score,0)/details.length) };
  }
  function schedule(input, start, excludeWeekends = true, holidays = []) {
    rows(input, 200);
    const startDate = date(start, "项目开始日期");
    if (!Array.isArray(holidays)) throw Error("休息日期请逐项填写");
    const off = new Set(holidays.filter(v=>String(v).trim()).map(v=>iso(date(v,"休息日期"))));
    const lookup = new Map();
    const tasks = input.map((r,index)=>{
      const id = name(r.id, "任务编号"), title = name(r.title, "任务名称"), duration = integer(r.duration,"工作天数",1,365);
      if (lookup.has(id)) throw Error("任务编号重复：" + id);
      const dependencies = String(r.dependencies ?? "").split(/[,，]/).map(v=>v.trim()).filter(Boolean);
      if (new Set(dependencies).size!==dependencies.length) throw Error(id + "的前置任务重复");
      const task = { id, title, duration, dependencies, index, children: [], remaining: dependencies.length };
      lookup.set(id,task); return task;
    });
    for (const task of tasks) for (const id of task.dependencies) {
      const parent=lookup.get(id); if(!parent)throw Error(task.id+"引用了不存在的前置任务："+id);
      parent.children.push(task.id);
    }
    const queue=tasks.filter(t=>!t.remaining), ordered=[];
    while(queue.length) {
      const task=queue.shift();
      task.begin=task.dependencies.length ? Math.max(...task.dependencies.map(id=>lookup.get(id).end+1)) : 0;
      task.end=task.begin+task.duration-1; ordered.push(task);
      for(const id of task.children){const child=lookup.get(id);child.remaining--;if(!child.remaining)queue.push(child);}
    }
    if(ordered.length!==tasks.length)throw Error("前置任务存在循环，请修改任务依赖");
    const duration=Math.max(...tasks.map(t=>t.end))+1;
    for(const task of [...ordered].reverse()) {
      task.latestEnd=task.children.length ? Math.min(...task.children.map(id=>lookup.get(id).latestStart))-1 : duration-1;
      task.latestStart=task.latestEnd-task.duration+1; task.slack=task.latestStart-task.begin;
    }
    const workdays=[];let cursor=startDate;
    while(workdays.length<duration) {
      if(cursor>date("2100-12-31"))throw Error("排程超出2100年，请缩短项目工期");
      const d=new Date(cursor), weekend=d.getUTCDay()===0||d.getUTCDay()===6;
      if((!excludeWeekends||!weekend)&&!off.has(iso(cursor)))workdays.push(iso(cursor));
      cursor+=DAY;
    }
    return { duration, start: workdays[0], finish: workdays.at(-1), details: tasks.map(t=>({id:t.id,title:t.title,duration:t.duration,dependencies:t.dependencies.join(","),start:workdays[t.begin],finish:workdays[t.end],offset:t.begin,slack:t.slack,critical:t.slack===0})) };
  }
  function timesheets(input) {
    rows(input);
    const daily=new Map(), people=new Map(), projects=new Map();let hours=0,billableHours=0,total=0;
    const details=input.map(r=>{
      const day=iso(date(r.date,"工时日期")),person=name(r.person,"人员"),project=name(r.project,"项目");
      const h=number(r.hours,"工时",0.000001,24),rate=cents(r.rate,"小时单价"),type=String(r.billable??"").trim();
      if(!["是","否"].includes(type))throw Error("是否计费请填写“是”或“否”");
      const key=JSON.stringify([day,person]),dayHours=(daily.get(key)||0)+h;
      if(dayHours>24+0.000000001)throw Error(person+"在"+day+"的合计工时超过24小时");daily.set(key,dayHours);
      const charge=type==="是"?checked(Math.round(h*rate)):0;
      hours+=h;if(type==="是")billableHours+=h;total=checked(total+charge);
      for(const [map,label] of [[people,person],[projects,project]]){const group=map.get(label)||{name:label,hours:0,amount:0};group.hours+=h;group.amount=checked(group.amount+charge);map.set(label,group);}
      return {date:day,person,project,hours:h,rate:money(rate),billable:type,amount:money(charge)};
    });
    const group=map=>[...map.values()].sort((a,b)=>b.amount-a.amount||a.name.localeCompare(b.name)).map(r=>({...r,hours:round(r.hours),amount:money(r.amount)}));
    return { details, hours:round(hours),billableHours:round(billableHours),amount:money(total),people:group(people),projects:group(projects) };
  }
  function funnel(input) {
    rows(input);const seen=new Set(),totals={leads:0,contacted:0,quoted:0,won:0,cents:0};
    const rate=(a,b)=>b===0?null:round(a/b*100);
    const details=input.map(r=>{
      const segment=name(r.segment,"统计分组");unique(seen,segment,"统计分组");
      const v=Object.fromEntries(["leads","contacted","quoted","won"].map(k=>[k,integer(r[k],"阶段人数",0,1000000000)]));
      if(v.contacted>v.leads||v.quoted>v.contacted||v.won>v.quoted)throw Error(segment+"的阶段人数须逐级不增");
      const amount=cents(r.amount,"成交金额");if(v.won===0&&amount!==0)throw Error(segment+"没有成交人数时，成交金额须为0");
      for(const key of ["leads","contacted","quoted","won"])totals[key]=checked(totals[key]+v[key]);totals.cents=checked(totals.cents+amount);
      return {segment,...v,amount:money(amount),contactRate:rate(v.contacted,v.leads),quoteRate:rate(v.quoted,v.contacted),winRate:rate(v.won,v.quoted),overallRate:rate(v.won,v.leads)};
    });
    return {details,totals:{leads:totals.leads,contacted:totals.contacted,quoted:totals.quoted,won:totals.won,amount:money(totals.cents),overallRate:rate(totals.won,totals.leads),averageOrder:totals.won===0?null:round(money(totals.cents)/totals.won)}};
  }
  const criteriaLabel={price:"价格",quality:"质量",delivery:"交期",service:"服务"};
  const criteriaLabelEn={price:"Price",quality:"Quality",delivery:"Delivery",service:"Service"};
  function fmt(value){
    const n=Number(value);
    if(!Number.isFinite(n))return "0.00";
    const parts=(Math.round((n+Number.EPSILON)*100)/100).toFixed(2).split(".");
    return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,",")+"."+parts[1];
  }
  function clonePreset(preset){return JSON.parse(JSON.stringify(preset));}
  function cashflowAnalysis(input,opening,reserve=0){
    const base=cashflow(input,opening,reserve),details=base.details,limit=base.reserve;
    const lowestRow=details.reduce((low,r)=>r.closing<low.closing?r:low,details[0]);
    const firstNegative=details.find(r=>r.closing<0);
    const firstBelow=details.find(r=>r.closing<limit);
    const statusCounts={healthy:0,thin:0,loss:0};
    for(const r of details){if(r.closing<0)statusCounts.loss++;else if(r.closing<limit)statusCounts.thin++;else statusCounts.healthy++;}
    const cashDeficit=Math.max(0,round(-lowestRow.closing));
    const reserveGap=Math.max(0,round(limit-lowestRow.closing));
    const openingValue=details.length?details[0].opening:0;
    return Object.assign({},base,{
      details,
      opening:openingValue,
      netChange:round(base.closing-openingValue),
      lowest:lowestRow.closing,
      lowestMonth:lowestRow.month,
      firstNegativeMonth:firstNegative?firstNegative.month:"",
      firstBelowReserveMonth:firstBelow?firstBelow.month:"",
      cashDeficit,
      reserveGap,
      statusCounts,
      reserveRatio:details.length?round(statusCounts.healthy/details.length*100):0,
      tone:cashDeficit>0?"loss":reserveGap>0?"thin":"healthy"
    });
  }
  function formatCashflowSummary(analysis,options={}){
    const lang=options.lang==="en"?"en":"zh";
    const currency=String(options.currency??"").trim()||(lang==="en"?"CNY":"人民币");
    const a=analysis||{};
    const details=Array.isArray(a.details)?a.details:[];
    const opening=details.length?details[0].opening:0;
    const lowestMonth=a.lowestMonth||"-";
    const firstNegative=a.firstNegativeMonth||(lang==="en"?"none":"无");
    const firstBelow=a.firstBelowReserveMonth||(lang==="en"?"none":"无");
    const status=lang==="en"?(a.tone==="loss"?"Cash deficit":a.tone==="thin"?"Below reserve":"Healthy"):(a.tone==="loss"?"资金缺口":a.tone==="thin"?"低于预留":"充足");
    const rows=lang==="en"?[
      "Cash flow budget summary",
      "Currency: "+currency,
      "Opening balance: "+fmt(opening),
      "Closing balance: "+fmt(a.closing),
      "Net change: "+fmt(a.netChange),
      "Lowest month-end balance: "+fmt(a.lowest)+" ("+lowestMonth+")",
      "Cash deficit to cover: "+fmt(a.cashDeficit),
      "Funding gap to reserve: "+fmt(a.reserveGap),
      "First negative month: "+firstNegative,
      "First month below reserve: "+firstBelow,
      "Status: "+status
    ]:[
      "现金流预算摘要",
      "币种："+currency,
      "期初余额："+fmt(opening),
      "期末余额："+fmt(a.closing),
      "净变动："+fmt(a.netChange),
      "最低月底余额："+fmt(a.lowest)+"（"+lowestMonth+"）",
      "需补足的现金缺口："+fmt(a.cashDeficit),
      "距最低预留的补足金额："+fmt(a.reserveGap),
      "首次资金缺口月份："+firstNegative,
      "首次低于预留月份："+firstBelow,
      "状态："+status
    ];
    return rows.join("\n");
  }
  function agingAnalysis(input,asOf,soonDays=7){
    const base=aging(input,asOf);
    const today=date(asOf,"统计日期");
    const window=number(soonDays,"预警天数",0,3650);
    let dueSoonCents=0,dueSoonCount=0,severeCents=0,severeCount=0;
    const dueSoonInvoices=[],groups=new Map();
    const details=base.details.map(r=>{
      const balance=cents(r.balance,r.invoice+"未收金额");
      const dueMs=date(r.due,r.invoice+"到期日期");
      const daysUntilDue=(dueMs-today)/DAY;
      const unpaid=balance>0,overdue=unpaid&&r.days>0;
      const dueSoon=unpaid&&daysUntilDue>=0&&daysUntilDue<=window;
      const severe=overdue&&r.days>60;
      if(dueSoon){
        dueSoonCents=checked(dueSoonCents+balance);dueSoonCount++;
        dueSoonInvoices.push({invoice:r.invoice,customer:r.customer,due:r.due,balance:r.balance,daysUntilDue:Math.round(daysUntilDue)});
      }
      if(severe){severeCents=checked(severeCents+balance);severeCount++;}
      const group=groups.get(r.customer)||{customer:r.customer,cents:0,overdueCents:0,count:0,unpaidCount:0,maxDays:0,overdueInvoices:[],dueSoonCents:0,dueSoonCount:0};
      group.cents=checked(group.cents+balance);group.count++;
      if(unpaid){
        group.unpaidCount++;
        if(overdue){
          group.overdueCents=checked(group.overdueCents+balance);
          if(r.days>group.maxDays)group.maxDays=r.days;
          group.overdueInvoices.push({invoice:r.invoice,due:r.due,balance:r.balance,days:r.days});
        }
        if(dueSoon){group.dueSoonCents=checked(group.dueSoonCents+balance);group.dueSoonCount++;}
      }
      groups.set(r.customer,group);
      return Object.assign({},r,{dueSoon,severe,daysUntilDue:unpaid?Math.round(daysUntilDue):null});
    });
    const customers=[...groups.values()].map(g=>({
      customer:g.customer,
      balance:money(g.cents),
      overdue:money(g.overdueCents),
      count:g.count,
      unpaidCount:g.unpaidCount,
      overdueCount:g.overdueInvoices.length,
      maxDays:g.maxDays,
      dueSoonAmount:money(g.dueSoonCents),
      dueSoonCount:g.dueSoonCount,
      overdueInvoices:g.overdueInvoices.slice().sort((a,b)=>b.days-a.days||a.invoice.localeCompare(b.invoice))
    })).sort((a,b)=>b.overdue-a.overdue||b.balance-a.balance||a.customer.localeCompare(b.customer));
    const b=base.buckets;
    const radar=[
      {key:"current",label:"未逾期",amount:b[0].amount,count:b[0].count},
      {key:"d30",label:"逾期1至30天",amount:b[1].amount,count:b[1].count},
      {key:"d60",label:"逾期31至60天",amount:b[2].amount,count:b[2].count},
      {key:"d61",label:"逾期61天以上",amount:round(b[3].amount+b[4].amount+b[5].amount),count:b[3].count+b[4].count+b[5].count}
    ];
    const overdueRate=base.outstanding===0?0:round(base.overdue/base.outstanding*100);
    const tone=base.outstanding===0?"healthy":(severeCents>0||overdueRate>=30)?"loss":base.overdue>0?"thin":"healthy";
    return Object.assign({},base,{
      details,
      customers,
      asOf:iso(today),
      soonDays:window,
      dueSoonAmount:money(dueSoonCents),
      dueSoonCount,
      dueSoonInvoices:dueSoonInvoices.sort((a,b)=>a.daysUntilDue-b.daysUntilDue||a.invoice.localeCompare(b.invoice)),
      severeOverdue:money(severeCents),
      severeCount,
      overdueRate,
      radar,
      tone
    });
  }
  function formatReminder(analysis,customer,options={}){
    const target=String(customer??"").trim();
    if(!target)throw Error("请填写客户名称");
    const lang=options.lang==="en"?"en":options.lang==="ko"?"ko":"zh";
    const style=options.style==="firm"?"firm":"gentle";
    const currency=String(options.currency??"").trim();
    const list=Array.isArray(analysis&&analysis.details)?analysis.details:[];
    const unpaid=list.filter(r=>r.customer===target&&Number(r.balance)>0);
    const picked=style==="firm"?unpaid.filter(r=>Number(r.days)>0):unpaid;
    if(!picked.length)throw Error(style==="firm"?"该客户没有逾期账单":"该客户没有未收账单");
    const sorted=picked.slice().sort((a,b)=>Number(b.days)-Number(a.days)||String(a.due).localeCompare(String(b.due)));
    const total=round(sorted.reduce((sum,r)=>sum+Number(r.balance),0));
    const suffix=currency?" "+currency:"";
    const lines=sorted.map(r=>{
      const days=Number(r.days)||0;
      const tail=days>0?(lang==="en"?" · overdue "+days+"d":lang==="ko"?" · 연체 "+days+"일":" · 逾期 "+days+" 天"):"";
      return "· "+r.invoice+" · "+r.due+" · "+fmt(r.balance)+suffix+tail;
    });
    const head=lang==="en"
      ?(style==="firm"?"Hello "+target+":":"Hello "+target+":")
      :lang==="ko"?(style==="firm"?target+" 님, 안녕하세요.":target+" 님, 안녕하세요."):"您好，"+target+"：";
    const intro=lang==="en"
      ?(style==="firm"?"The following invoices are past their due date. Please arrange payment at your earliest convenience.":"The following invoices are still open. Could you please confirm and arrange payment?")
      :lang==="ko"
        ?(style==="firm"?"아래 청구서는 지급 기한이 지났습니다. 조속히 지급을 부탁드립니다.":"아래 청구서의 입금이 아직 확인되지 않았습니다. 확인 후 지급을 부탁드립니다.")
        :(style==="firm"?"以下账单已超过约定付款日期，烦请尽快安排付款。":"以下账单尚未收到款项，烦请协助核对并安排付款。");
    const totalLine=lang==="en"?"Total outstanding: "+fmt(total)+suffix:lang==="ko"?"미수 합계: "+fmt(total)+suffix:"未收合计："+fmt(total)+suffix;
    const closing=lang==="en"
      ?(style==="firm"?"Please reply with your payment plan within 3 business days so we can keep the account in good standing.":"If payment has already been sent, please disregard this note and let us know the payment date.")
      :lang==="ko"
        ?(style==="firm"?"원활한 거래 유지를 위해 3영업일 이내에 지급 일정을 회신해 주시기 바랍니다.":"이미 지급하셨다면 본 메시지는 무시하시고 지급 일자를 알려 주세요.")
        :(style==="firm"?"为保持双方合作顺畅，烦请于 3 个工作日内回复付款计划。":"如已付款请忽略本条信息，并回复告知付款日期。");
    const method=lang==="en"?"Payment method: as agreed in the original contract.":lang==="ko"?"지급 방법: 기존 계약에 따릅니다.":"付款方式：请按原合同约定执行。";
    const thanks=lang==="en"?"Thank you.":lang==="ko"?"감사합니다.":"谢谢！";
    return [head,intro,"",...lines,"",totalLine,"",closing,method,thanks].join("\n");
  }
  function formatAgingSummary(analysis,options={}){
    const lang=options.lang==="en"?"en":"zh";
    const currency=String(options.currency??"").trim()||(lang==="en"?"CNY":"人民币");
    const a=analysis||{};
    const soon=Number(a.soonDays??7);
    const rate=fmt(a.overdueRate??0).replace(/\.00$/,"");
    const status=lang==="en"?(a.tone==="loss"?"High risk":a.tone==="thin"?"Watch":"Healthy"):(a.tone==="loss"?"风险偏高":a.tone==="thin"?"需要跟进":"健康");
    const rows=lang==="en"?[
      "Receivables aging summary",
      "As of: "+(a.asOf||"-"),
      "Currency: "+currency,
      "Total outstanding: "+fmt(a.outstanding),
      "Overdue: "+fmt(a.overdue)+" ("+rate+"%)",
      "Due within "+soon+" days: "+fmt(a.dueSoonAmount)+" ("+(a.dueSoonCount||0)+" invoices)",
      "Overdue over 60 days: "+fmt(a.severeOverdue),
      "Status: "+status
    ]:[
      "应收账款账龄摘要",
      "统计日期："+(a.asOf||"-"),
      "币种："+currency,
      "未收总余额："+fmt(a.outstanding),
      "逾期未收："+fmt(a.overdue)+"（"+rate+"%）",
      soon+"天内到期："+fmt(a.dueSoonAmount)+"（"+(a.dueSoonCount||0)+" 张）",
      "逾期超过60天："+fmt(a.severeOverdue),
      "状态："+status
    ];
    return rows.join("\n");
  }
  function weightSum(weights){    const values=criteria.map(k=>number(weights&&weights[k],"评分权重",0,100));
    const total=values.reduce((a,b)=>a+b,0);
    return {values,total:round(total),ok:Math.abs(total-100)<=0.000001};
  }
  function normalizeWeights(weights){
    const values=criteria.map(k=>number(weights&&weights[k],"评分权重",0,100));
    const total=values.reduce((a,b)=>a+b,0);
    if(total===0)throw Error("四项评分权重不能全为0，无法自动配平");
    const SCALE=10000;
    const raw=values.map(v=>Math.floor(v*SCALE/total));
    const remainder=SCALE-raw.reduce((a,b)=>a+b,0);
    const order=values.map((v,i)=>({i,frac:v*SCALE/total-raw[i]})).sort((a,b)=>b.frac-a.frac||a.i-b.i);
    for(let n=0;n<remainder;n++)raw[order[n%order.length].i]++;
    const scaled=raw.map(v=>v/100);
    return Object.fromEntries(criteria.map((k,i)=>[k,scaled[i]]));
  }
  function supplierAnalysis(input,weights,minScore=60,criticalScore=50){
    const base=suppliers(input,weights);
    const floor=number(minScore,"单项及格线",0,100);
    const critical=number(criticalScore,"单项红警线",0,100);
    let flaggedCount=0,criticalCount=0;
    const details=base.details.map(r=>{
      const weakestKey=criteria.reduce((low,k)=>r[k]<r[low]?k:low,criteria[0]);
      const weakestScore=r[weakestKey];
      const flags=criteria.filter(k=>r[k]<floor);
      const criticalFlags=criteria.filter(k=>r[k]<=critical);
      const belowFloor=flags.length>0,isCritical=criticalFlags.length>0;
      if(belowFloor)flaggedCount++;
      if(isCritical)criticalCount++;
      return Object.assign({},r,{belowFloor,weakestKey,weakestScore,flags,isCritical,criticalFlags});
    });
    const lead=details[0],second=details[1];
    const leadMargin=second?round(lead.score-second.score):0;
    const tie=Boolean(second)&&lead.score===second.score;
    const winner=lead;
    return Object.assign({},base,{
      details,
      minScore:floor,
      criticalScore:critical,
      flaggedCount,
      criticalCount,
      leadMargin,
      tie,
      winner:winner.supplier,
      winnerScore:winner.score,
      winnerBelowFloor:winner.belowFloor,
      tone:(winner.belowFloor||tie)?"thin":"healthy"
    });
  }
  function formatSupplierSummary(analysis,options={}){
    const lang=options.lang==="en"?"en":"zh";
    const a=analysis||{};
    const details=Array.isArray(a.details)?a.details:[];
    const weights=options.weights||{};
    const labels=lang==="en"?criteriaLabelEn:criteriaLabel;
    const weightText=criteria.map(k=>labels[k]+" "+fmt(weights[k]??0).replace(/\.00$/,"")+"%").join(lang==="en"?" · ":" · ");
    const winner=a.winner||(details[0]?details[0].supplier:"-");
    const winnerScore=details.length?fmt(details[0].score):"0.00";
    const flagged=details.filter(r=>r.belowFloor);
    const warning=flagged.length
      ?(lang==="en"
        ?"Low-score warning: "+flagged.length+" supplier(s) below the floor — "+flagged.map(r=>r.supplier+" ("+criteriaLabelEn[r.weakestKey]+" "+r.weakestScore+")").join("; ")
        :"单项预警："+flagged.length+" 家低于及格线 —— "+flagged.map(r=>r.supplier+"（"+criteriaLabel[r.weakestKey]+" "+r.weakestScore+" 分）").join("；"))
      :(lang==="en"?"Low-score warning: none":"单项预警：无");
    const margin=a.tie
      ?(lang==="en"?"Lead margin: 0.00 (tie)":"领先第二名：0.00（并列）")
      :(lang==="en"?"Lead margin: "+fmt(a.leadMargin):"领先第二名："+fmt(a.leadMargin));
    const rows=lang==="en"?[
      "Supplier selection memo",
      "Weights: "+weightText,
      "Top pick: "+winner+" ("+winnerScore+" pts)",
      margin,
      warning
    ]:[
      "供应商评估结论",
      "权重："+weightText,
      "首选："+winner+"（"+winnerScore+" 分）",
      margin,
      warning
    ];
    return rows.join("\n");
  }
  const presets={
    cashflow:[
      {key:"cross-border-peak",label:"跨境旺季备货",labelEn:"Cross-border peak season",market:"USD",
       params:{opening:18000,reserve:12000,currency:"USD"},
       rows:[
         {month:"2026-10",income:42000,expense:51000},
         {month:"2026-11",income:38000,expense:62000},
         {month:"2026-12",income:96000,expense:58000},
         {month:"2027-01",income:52000,expense:44000},
         {month:"2027-02",income:45000,expense:40000},
         {month:"2027-03",income:48000,expense:42000}
       ]},
      {key:"korea-settlement",label:"韩国平台结算周期",labelEn:"Korea payout cycle",market:"KRW",
       params:{opening:12000000,reserve:5000000,currency:"KRW"},
       rows:[
         {month:"2026-10",income:28000000,expense:34000000},
         {month:"2026-11",income:22000000,expense:26000000},
         {month:"2026-12",income:52000000,expense:33000000},
         {month:"2027-01",income:26000000,expense:30000000},
         {month:"2027-02",income:41000000,expense:29000000},
         {month:"2027-03",income:33000000,expense:30000000}
       ]},
      {key:"small-team-cny",label:"小团队固定开销",labelEn:"Small team overhead",market:"CNY",
       params:{opening:60000,reserve:30000,currency:"CNY"},
       rows:[
         {month:"2026-10",income:85000,expense:78000},
         {month:"2026-11",income:72000,expense:81000},
         {month:"2026-12",income:96000,expense:88000},
         {month:"2027-01",income:64000,expense:79000},
         {month:"2027-02",income:58000,expense:74000},
         {month:"2027-03",income:80000,expense:76000}
       ]}
    ],
    receivables:[
      {key:"b2b-export",label:"B2B 出口账期",labelEn:"B2B export terms",market:"USD",
       params:{asof:"2026-12-30",currency:"USD"},
       rows:[
         {invoice:"EX-2401",customer:"Northwind Trading",due:"2026-11-15",amount:18500,paid:0},
         {invoice:"EX-2402",customer:"Northwind Trading",due:"2026-12-05",amount:9200,paid:3200},
         {invoice:"EX-2403",customer:"Kestrel Home",due:"2027-01-04",amount:12800,paid:0},
         {invoice:"EX-2404",customer:"Kestrel Home",due:"2026-10-20",amount:7600,paid:0},
         {invoice:"EX-2405",customer:"Harbor & Co",due:"2026-12-30",amount:4300,paid:4300},
         {invoice:"EX-2406",customer:"Harbor & Co",due:"2027-01-20",amount:6400,paid:0}
       ]},
      {key:"korea-wholesale",label:"韩国批发经销商",labelEn:"Korea wholesale dealers",market:"KRW",
       params:{asof:"2026-12-30",currency:"KRW"},
       rows:[
         {invoice:"KR-8801",customer:"한빛상사",due:"2026-11-28",amount:6400000,paid:0},
         {invoice:"KR-8802",customer:"한빛상사",due:"2026-12-28",amount:3100000,paid:1000000},
         {invoice:"KR-8803",customer:"대성유통",due:"2027-01-02",amount:2750000,paid:0},
         {invoice:"KR-8804",customer:"대성유통",due:"2026-09-30",amount:4200000,paid:0},
         {invoice:"KR-8805",customer:"세진무역",due:"2026-12-30",amount:1500000,paid:1500000}
       ]},
      {key:"agency-milestone",label:"服务里程碑发票",labelEn:"Agency milestone invoices",market:"CNY",
       params:{asof:"2026-12-30",currency:"CNY"},
       rows:[
         {invoice:"AG-2026-11",customer:"星海品牌",due:"2026-12-20",amount:36000,paid:24000},
         {invoice:"AG-2026-12",customer:"星海品牌",due:"2027-01-05",amount:28000,paid:0},
         {invoice:"AG-2026-13",customer:"云途电商",due:"2027-01-15",amount:45000,paid:0},
         {invoice:"AG-2026-14",customer:"云途电商",due:"2026-12-28",amount:22000,paid:12000},
         {invoice:"AG-2026-15",customer:"青禾食品",due:"2026-12-01",amount:15000,paid:15000}
       ]}
    ],
    suppliers:[
      {key:"cross-border-factory",label:"跨境工厂比价",labelEn:"Cross-border factories",market:"CNY",
       params:{price:30,quality:35,delivery:20,service:15},
       rows:[
         {supplier:"深圳华越工厂",price:88,quality:92,delivery:74,service:80},
         {supplier:"义乌捷达实业",price:95,quality:48,delivery:88,service:70},
         {supplier:"越南海防制造",price:82,quality:85,delivery:66,service:72},
         {supplier:"东莞长虹五金",price:76,quality:58,delivery:92,service:66}
       ]},
      {key:"logistics-carrier",label:"3PL 与物流承运商",labelEn:"3PL and freight carriers",market:"CNY",
       params:{price:25,quality:30,delivery:30,service:15},
       rows:[
         {supplier:"顺捷国际物流",price:78,quality:86,delivery:90,service:82},
         {supplier:"蓝海货代",price:92,quality:70,delivery:74,service:76},
         {supplier:"环球速运",price:70,quality:55,delivery:62,service:68},
         {supplier:"极速专线",price:84,quality:45,delivery:95,service:60}
       ]},
      {key:"packaging-vendor",label:"包装与耗材供应商",labelEn:"Packaging vendors",market:"CNY",
       params:{price:35,quality:30,delivery:20,service:15},
       rows:[
         {supplier:"雅昌彩印包装",price:80,quality:94,delivery:78,service:86},
         {supplier:"恒丰纸业",price:92,quality:76,delivery:84,service:72},
         {supplier:"绿源环保包材",price:74,quality:88,delivery:64,service:70}
       ]}
    ]
  };
  const weightStrategies=[
    {key:"quality",label:"质量优先",labelEn:"Quality first",weights:{price:20,quality:45,delivery:20,service:15}},
    {key:"cost",label:"成本优先",labelEn:"Cost first",weights:{price:45,quality:25,delivery:20,service:10}},
    {key:"delivery",label:"交期优先",labelEn:"Delivery first",weights:{price:20,quality:25,delivery:40,service:15}}
  ];
  return {aging,cashflow,suppliers,schedule,timesheets,funnel,date,month,cashflowAnalysis,formatCashflowSummary,agingAnalysis,formatReminder,formatAgingSummary,supplierAnalysis,normalizeWeights,weightSum,formatSupplierSummary,clonePreset,presets,weightStrategies,fmt};
});
