// 운영 KPI·병목 대시보드 + 포트폴리오용 데모 모드 (읽기 전용, data.json 변경 없음)
let kpiTab='kpi',kpiRange='year',kpiClient='',kpiDemo=false;
let kpiWarnCache={ver:-1,list:[]},kpiM=null;
const kpiChg=v=>v==null||!isFinite(v)?'—':(v>=0?'+':'')+v.toFixed(1)+'%';
const kpiDl=dd=>dd==null?'-':dd===0?'D-day':dd>0?'D-'+dd:'D+'+(-dd);
const KPI_RANGES=[['month','이번 달'],['3m','최근 3개월'],['year','올해'],['all','전체']];

function kpiDays(a,b){
 if(!a||!b)return null;
 const pa=String(a).slice(0,10).split('-').map(Number),pb=String(b).slice(0,10).split('-').map(Number);
 if(pa.length!==3||pb.length!==3||pa.some(isNaN)||pb.some(isNaN))return null;
 return Math.round((Date.UTC(pb[0],pb[1]-1,pb[2])-Date.UTC(pa[0],pa[1]-1,pa[2]))/864e5);
}
function kpiShiftDate(base,days){return ymd(new Date(base.getFullYear(),base.getMonth(),base.getDate()+days));}
function kpiShiftYm(base,months){return dbYm(new Date(base.getFullYear(),base.getMonth()+months,1));}
function kpiWon(n){return Math.round(+n||0).toLocaleString('ko-KR')+'원';}
function kpiShortWon(n){
 const v=+n||0,a=Math.abs(v),s=v<0?'-':'';
 if(a>=1e8)return s+(a/1e8).toFixed(a>=1e9?0:1)+'억';
 if(a>=1e4)return s+Math.round(a/1e4).toLocaleString('ko-KR')+'만';
 return s+Math.round(a).toLocaleString('ko-KR');
}
function kpiNum(n){return Math.round(+n||0).toLocaleString('ko-KR');}
function kpiPctStr(n){return n==null||!isFinite(n)?'—':n.toFixed(1)+'%';}
function kpiAttr(s){return esc(s).replace(/'/g,'&#39;');}

function kpiRangeBounds(range,now){
 const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
 if(range==='month'){
  return {s:ymd(new Date(y,m,1)),e:ymd(new Date(y,m+1,0)),ps:ymd(new Date(y,m-1,1)),pe:ymd(new Date(y,m,0)),cmpLabel:'전월 대비'};
 }
 if(range==='3m'){
  return {s:ymd(new Date(y,m-2,1)),e:ymd(new Date(y,m+1,0)),ps:ymd(new Date(y,m-5,1)),pe:ymd(new Date(y,m-2,0)),cmpLabel:'이전 3개월 대비'};
 }
 if(range==='year'){
  return {s:y+'-01-01',e:y+'-12-31',ps:(y-1)+'-01-01',pe:ymd(new Date(y-1,m,d)),cmpLabel:'전년 동기 대비'};
 }
 return {s:'',e:'',ps:'',pe:'',cmpLabel:''};
}
function kpiInRange(dt,s,e){
 if(!s&&!e)return true;
 const v=String(dt||'').slice(0,10);
 if(!v)return false;
 return (!s||v>=s)&&(!e||v<=e);
}

// ===== 포트폴리오·시연용 100% 가상 (예시) 데이터 =====
function kpiDemoData(now){
 const C=['(예시) 한빛섬유','(예시) 다온어패럴','(예시) 서진물산','(예시) 청솔아웃도어','(예시) 미래워크웨어','(예시) 새롬텍스'];
 const V=['(예시) 푸른염색','(예시) 동서코팅','(예시) 대한방수','(예시) 중앙직물'];
 const L=['(예시) 가나시험원','(예시) 나다시험원','(예시) 다라시험원'];
 const IT=['방수 나일론 210D','립스톱 3L 쉘','난연 아라미드 평직','고밀도 폴리에스터','통기성 메쉬 안감','우레탄 코팅 원단'];
 const sales=[];
 const baseAmt=[3400,3850,4120,3980,4550,4900,4420,4680,5210,5480,5100,5650,4890,5320,6150];
 const shares=[0.29,0.23,0.18,0.14,0.10,0.06];
 for(let i=14;i>=0;i--){
  const dt=new Date(now.getFullYear(),now.getMonth()-i,15);
  const ym=dbYm(dt),yr=dt.getFullYear();
  const monthTot=baseAmt[14-i]*10000;
  C.forEach((client,ci)=>{
   const w=shares[ci]*(((i+ci)%3===0)?1.08:((i+ci)%3===1?0.94:1.0));
   const tot=Math.round(monthTot*w/10000)*10000;
   const day=String(Math.min(25,4+ci*4)).padStart(2,'0');
   sales.push({id:'ds_'+i+'_'+ci,date:ym+'-'+day,year:yr,client,item:IT[(i+ci)%IT.length],total:tot,supply:Math.round(tot/1.1),sample:false});
  });
 }
 for(let m=0;m<12;m++){
  const ym=(now.getFullYear()-1)+'-'+String(m+1).padStart(2,'0');
  if(sales.some(s=>s.date.startsWith(ym)))continue;
  const monthTot=(3200+m*140)*10000;
  C.forEach((client,ci)=>{
   const tot=Math.round(monthTot*shares[ci]/10000)*10000;
   sales.push({id:'dsp_'+m+'_'+ci,date:ym+'-'+String(5+ci*3).padStart(2,'0'),year:now.getFullYear()-1,client,item:IT[(m+ci)%IT.length],total:tot,supply:Math.round(tot/1.1),sample:false});
  });
 }
 const mkP=(name,vendor,shipQty)=>({id:'dp_'+name,name,vendor,ships:shipQty>0?[{id:'ds1',date:kpiShiftDate(now,-3),qty:shipQty}]:[]});
 const orders=[
  {id:'do1',no:'EX-2612-01',client:C[0],item:IT[0],qty:3200,unit:'YD',date:kpiShiftDate(now,-24),due:kpiShiftDate(now,-4),delivered:false,procs:[mkP('생지',V[3],3200),mkP('염색',V[0],3200),mkP('코팅',V[1],1400)],dlv:[]},
  {id:'do2',no:'EX-2612-04',client:C[1],item:IT[1],qty:2400,unit:'YD',date:kpiShiftDate(now,-21),due:kpiShiftDate(now,-2),delivered:false,procs:[mkP('생지',V[3],2400),mkP('방수',V[2],900)],dlv:[]},
  {id:'do3',no:'EX-2612-07',client:C[2],item:IT[2],qty:1800,unit:'YD',date:kpiShiftDate(now,-15),due:kpiShiftDate(now,2),delivered:false,procs:[mkP('생지',V[3],1800),mkP('염색',V[0],600),mkP('코팅',V[1],0)],dlv:[]},
  {id:'do4',no:'EX-2612-09',client:C[3],item:IT[3],qty:2800,unit:'YD',date:kpiShiftDate(now,-12),due:kpiShiftDate(now,5),delivered:false,procs:[mkP('생지',V[3],2800),mkP('코팅',V[1],1100)],dlv:[]},
  {id:'do5',no:'EX-2612-11',client:C[4],item:IT[4],qty:1500,unit:'YD',date:kpiShiftDate(now,-8),due:kpiShiftDate(now,14),delivered:false,procs:[mkP('생지',V[3],1500),mkP('염색',V[0],400)],dlv:[]},
  {id:'do6',no:'EX-2612-13',client:C[5],item:IT[5],qty:2100,unit:'YD',date:kpiShiftDate(now,-5),due:kpiShiftDate(now,19),delivered:false,procs:[mkP('생지',V[3],900),mkP('방수',V[2],0)],dlv:[]}
 ];
 const doneSpec=[
  [-22,-4,-6,0],[-28,-8,-9,1],[-25,-12,-10,2],[-30,-15,-16,3],
  [-48,-28,-30,0],[-55,-34,-36,1],[-62,-42,-40,2],[-70,-50,-52,4],
  [-82,-61,-64,0],[-90,-70,-72,3],[-115,-95,-97,1],[-130,-110,-112,2],
  [-155,-136,-138,0],[-175,-154,-157,5],[-200,-180,-182,4],[-230,-210,-213,1],
  [-260,-240,-242,0],[-290,-270,-273,2]
 ];
 doneSpec.forEach(([sd,dd,fd,ci],idx)=>{
  const qty=1600+(idx%4)*500;
  orders.push({id:'doc_'+idx,no:'EX-26'+String(10+idx).padStart(2,'0'),client:C[ci],item:IT[idx%IT.length],qty,unit:'YD',
   date:kpiShiftDate(now,sd),due:kpiShiftDate(now,dd),delivered:true,
   procs:[mkP('염색',V[0],qty),mkP('코팅',V[1],qty)],dlv:[{id:'dd_'+idx,date:kpiShiftDate(now,fd),qty}]});
 });
 const trSpec=[
  [0,0,-8,-2,'합격','',0],[1,1,-11,-4,'불합격','내수도, 세탁견뢰도',1],[2,2,-14,-5,'합격','',2],[3,0,-17,-11,'합격','',3],
  [4,1,-22,-14,'합격','',0],[5,2,-28,-19,'불합격','내수도, 인열강도',1],[0,0,-35,-29,'합격','',2],[1,1,-42,-34,'합격','',3],
  [2,2,-49,-40,'합격','',4],[3,0,-56,-50,'불합격','세탁견뢰도, 마찰견뢰도',0],[4,1,-64,-56,'합격','',1],[5,2,-72,-63,'합격','',2],
  [0,0,-85,-79,'합격','',0],[1,1,-98,-90,'불합격','내수도, pH',3],[2,2,-112,-103,'합격','',4],[3,0,-128,-122,'합격','',5],
  [4,1,-144,-136,'합격','',0],[5,2,-160,-151,'합격','',1],[0,0,-180,-174,'합격','',2],[1,1,-200,-192,'합격','',3],
  [2,2,-220,-211,'합격','',0],[3,0,-240,-234,'합격','',1],[4,1,-265,-257,'합격','',4],[5,2,-290,-281,'합격','',5]
 ];
 const trs=trSpec.map(([ii,li,rd,dd,result,fail,ci],idx)=>({
  id:'dtr_'+idx,name:IT[ii]+' #'+(idx+1),lab:L[li],no:'TR-EX-'+String(101+idx),
  recv:kpiShiftDate(now,rd),done:kpiShiftDate(now,dd),result,fail,client:C[ci],memo:C[ci]
 }));
 const curYm=dbYm(now),prevYm=kpiShiftYm(now,-1),prev2Ym=kpiShiftYm(now,-2);
 const unpaid=[
  {kind:'bill',id:'du1',key:prevYm+'|'+C[0],client:C[0],ym:prevYm,date:kpiShiftDate(now,-26),item:IT[0]+' 외 2건',total:24500000,paid:10000000,bal:14500000,days:26},
  {kind:'bill',id:'du2',key:prevYm+'|'+C[1],client:C[1],ym:prevYm,date:kpiShiftDate(now,-19),item:IT[1]+' 외 1건',total:11200000,paid:0,bal:11200000,days:19},
  {kind:'bill',id:'du3',key:prev2Ym+'|'+C[2],client:C[2],ym:prev2Ym,date:kpiShiftDate(now,-44),item:IT[2],total:6300000,paid:0,bal:6300000,days:44},
  {kind:'manual',id:'du4',key:'',client:C[3],ym:prevYm,date:kpiShiftDate(now,-12),item:IT[3]+' 잔금',total:2800000,paid:0,bal:2800000,days:12}
 ];
 const billWarns=[
  {key:curYm+'|'+C[0],ym:curYm,client:C[0],text:'단가 없음: '+IT[0],total:18400000},
  {key:prevYm+'|'+C[2],ym:prevYm,client:C[2],text:'청구완료 후 출고 1건 (420 YD) 미포함',total:9600000},
  {key:curYm+'|'+C[4],ym:curYm,client:C[4],text:'청구 수량 > 이 달 출고',total:7100000}
 ];
 return {sales,orders,trs,unpaid,billWarns};
}

// ===== 실제 앱 데이터 어댑터 (읽기 전용) =====
function kpiRealBillWarns(){
 if(kpiWarnCache.ver===dataVer)return kpiWarnCache.list;
 const out=[];
 try{
  if(typeof blAllMonths==='function'&&typeof blMonth==='function'){
   const ms=blAllMonths().slice(-12);
   ms.forEach(ym=>{
    blMonth(ym).forEach(v=>{
     if(v&&v.warn&&v.warn.length){
      const txt=v.warn[0].t+(v.warn.length>1?' 외 '+(v.warn.length-1)+'건':'');
      out.push({key:v.key,ym:v.ym,client:v.client,text:txt,count:v.warn.length,total:(v.T&&v.T.tot)||0});
     }
    });
   });
  }
 }catch(e){}
 kpiWarnCache={ver:dataVer,list:out};
 return out;
}
function kpiRealData(){
 const sl=(typeof sales!=='undefined'&&Array.isArray(sales))?sales:[];
 const od=(typeof orders!=='undefined'&&Array.isArray(orders))?orders:[];
 const tr=(typeof trs!=='undefined'&&Array.isArray(trs))?trs:[];
 let ub=[];
 try{if(typeof ubRows==='function')ub=ubRows(false).filter(r=>r&&(+r.bal||0)>0);}catch(e){}
 const bw=kpiRealBillWarns();
 let revRows=sl.filter(s=>!s.sample&&(+s.total||0)>0);
 if(!revRows.length&&typeof bills!=='undefined'&&bills){
  revRows=Object.values(bills).filter(b=>b&&b.locked&&b.frozen).map(b=>{
   const tot=(b.frozen.lines||[]).reduce((a,l)=>a+(typeof blCalc==='function'?blCalc(l).tot:(+l.total||0)),0);
   return {id:b.id,date:(b.issue||(b.ym?b.ym+'-01':'')),year:b.ym?+b.ym.slice(0,4):0,client:b.client,total:tot,sample:false};
  }).filter(x=>x.total>0);
 }
 return {sales:revRows,orders:od,trs:tr,unpaid:ub,billWarns:bw};
}

function kpiOrderFinDate(o){
 const dlv=Array.isArray(o.dlv)?o.dlv:[];
 let mx='';
 dlv.forEach(x=>{const d=String(x&&x.date||'').slice(0,10);if(d&&d>mx)mx=d;});
 if(mx)return mx;
 if(o.delivered&&Array.isArray(o.procs)&&o.procs.length){
  const last=o.procs[o.procs.length-1];
  (last.ships||[]).forEach(x=>{const d=String(x&&x.date||'').slice(0,10);if(d&&d>mx)mx=d;});
  if(!mx)o.procs.forEach(p=>(p.ships||[]).forEach(x=>{const d=String(x&&x.date||'').slice(0,10);if(d&&d>mx)mx=d;}));
 }
 return mx;
}
function kpiOrderStage(o){
 const procs=Array.isArray(o.procs)?o.procs:[];
 if(!procs.length)return null;
 const q=+o.qty||0;
 const sumP=p=>(p.ships||[]).reduce((a,s)=>a+(+s.qty||0),0);
 const p=procs.find(x=>sumP(x)<q)||procs[procs.length-1];
 return {name:p.name||'(공정 미지정)',vendor:p.vendor||'(업체 미지정)',left:Math.max(0,q-sumP(p)),unit:o.unit||'YD'};
}

// ===== 월별 매출 SVG 막대 차트 =====
function kpiSvgChart(months,hlSet){
 if(!months.length||months.every(m=>m.val<=0))return '<div class="kpi-empty">매출 데이터 없음</div>';
 const W=560,H=168,padL=48,padR=10,padT=20,padB=26;
 const pw=W-padL-padR,ph=H-padT-padB;
 const mx=Math.max(...months.map(m=>m.val),1);
 const mag=Math.pow(10,Math.floor(Math.log10(mx)));
 const niceMax=mx<=1000?1000:Math.ceil(mx/mag)*mag;
 const n=months.length,slot=pw/n,bw=Math.max(10,Math.min(34,slot*0.62));
 const grid=[0,0.5,1].map(f=>{
  const y=padT+ph*(1-f),v=niceMax*f;
  return '<line x1="'+padL+'" y1="'+y.toFixed(1)+'" x2="'+(W-padR)+'" y2="'+y.toFixed(1)+'" stroke="#e6e9ef" stroke-dasharray="'+(f?'3,3':'none')+'"/>'
   +'<text x="'+(padL-6)+'" y="'+(y+3.5).toFixed(1)+'" text-anchor="end" fill="#6b7280" font-size="10">'+(v?kpiShortWon(v):'0')+'</text>';
 }).join('');
 const bars=months.map((m,i)=>{
  const h=Math.max(m.val>0?2:0,(m.val/niceMax)*ph);
  const x=padL+i*slot+(slot-bw)/2,y=padT+ph-h;
  const active=!hlSet||hlSet.has(m.ym);
  const fill=active?'#2271b1':'#c5d8eb';
  const lbl=m.ym.slice(5).replace(/^0/,'')+'월';
  const showVal=m.val>0&&(n<=8||i===n-1||m.val===mx);
  return '<g><title>'+esc(m.ym)+': '+kpiWon(m.val)+'</title>'
   +'<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="3" fill="'+fill+'"/>'
   +(showVal?'<text x="'+(x+bw/2).toFixed(1)+'" y="'+Math.max(11,y-4).toFixed(1)+'" text-anchor="middle" fill="'+(active?'#1d4e89':'#64748b')+'" font-size="9.5" font-weight="600">'+kpiShortWon(m.val)+'</text>':'')
   +'<text x="'+(x+bw/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" fill="#4b5563" font-size="10">'+lbl+'</text></g>';
 }).join('');
 return '<svg class="kpi-svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid meet">'+grid+bars+'</svg>';
}

// ===== 이동 액션 =====
function kpiGoOrder(id){if(kpiDemo){toast('예시 데이터입니다');return;}if(!id)return;go('prod');if(typeof openDetail==='function')openDetail(id);}
function kpiGoBill(key){if(kpiDemo){toast('예시 데이터입니다');return;}if(!key)return;if(typeof blOpen==='function')blOpen(key);}
function kpiGoUnpaid(){if(kpiDemo){toast('예시 데이터입니다');return;}go('sales');if(typeof slSetTab==='function')slSetTab('unpaid');}

// ===== 필터/모드 제어 =====
function kpiSetTab(t){kpiTab=t==='legacy'?'legacy':'kpi';if(kpiTab==='legacy'&&kpiDemo)kpiDemo=false;render();}
function kpiSetRange(r){kpiRange=r;renderKpiDash();}
function kpiSetClient(c){kpiClient=c||'';renderKpiDash();}
function kpiToggleDemo(on){kpiDemo=!!on;if(kpiDemo)kpiTab='kpi';kpiClient='';render();}

// ===== 메인 렌더 =====
function renderKpiDash(){
 const wrap=$('kpi_wrap'),leg=$('dl_wrap');
 if(!wrap)return;
 const isLegacy=kpiTab==='legacy'&&!kpiDemo;
 wrap.style.display=isLegacy?'none':'';
 if(leg)leg.style.display=isLegacy?'':'none';
 if(isLegacy){
  if(typeof renderDash==='function')renderDash();
  if(typeof slDashW==='function')slDashW();
  return;
 }

 const now=new Date(),td=ymd(now),d7=kpiShiftDate(now,7);
 const raw=kpiDemo?kpiDemoData(now):kpiRealData();
 const rb=kpiRangeBounds(kpiRange,now),rs=rb.s,re=rb.e,ps=rb.ps,pe=rb.pe,cmpLabel=rb.cmpLabel;

 const cSet=new Set();
 raw.sales.forEach(x=>{if(x.client)cSet.add(x.client);});
 raw.orders.forEach(x=>{if(x.client)cSet.add(x.client);});
 raw.unpaid.forEach(x=>{if(x.client)cSet.add(x.client);});
 raw.billWarns.forEach(x=>{if(x.client)cSet.add(x.client);});
 const clients=[...cSet].sort((a,b)=>a.localeCompare(b,'ko'));
 if(kpiClient&&!cSet.has(kpiClient))kpiClient='';

 const byC=x=>!kpiClient||x.client===kpiClient;
 const trByC=x=>!kpiClient||x.client===kpiClient||(x.name&&x.name.includes(kpiClient))||(x.memo&&x.memo.includes(kpiClient));

 // 1. 매출 KPI
 const saleDate=x=>x.date||(x.year?x.year+'-01-01':'');
 const slAllC=raw.sales.filter(byC);
 const slCur=slAllC.filter(x=>kpiInRange(saleDate(x),rs,re));
 const slPrev=ps?slAllC.filter(x=>kpiInRange(saleDate(x),ps,pe)):[];
 const revCur=slCur.reduce((a,x)=>a+(+x.total||0),0);
 const revPrev=slPrev.reduce((a,x)=>a+(+x.total||0),0);
 const revChg=revPrev>0?((revCur-revPrev)/revPrev*100):null;

 // 2. 납기 준수율 & 평균 리드타임
 const ordC=raw.orders.filter(byC);
 const doneOrd=ordC.filter(o=>{
  const fin=kpiOrderFinDate(o);
  if(!o.delivered&&!(o.dlv&&o.dlv.length))return false;
  return kpiInRange(fin||o.due||o.date,rs,re);
 });
 let onTime=0,onTimeDen=0,leadSum=0,leadDen=0;
 doneOrd.forEach(o=>{
  const fin=kpiOrderFinDate(o);
  if(fin&&o.due){onTimeDen++;if(fin<=o.due.slice(0,10))onTime++;}
  if(fin&&o.date){const d=kpiDays(o.date,fin);if(d!=null&&d>=0){leadSum+=d;leadDen++;}}
 });
 const onTimeRate=onTimeDen?onTime/onTimeDen*100:null;
 const avgLead=leadDen?leadSum/leadDen:null;

 // 3. 시험성적 합격률 & 평균 소요기간
 const trCur=raw.trs.filter(x=>trByC(x)&&kpiInRange(x.recv||x.done,rs,re));
 let trOk=0,trNg=0,trDaySum=0,trDayDen=0;
 trCur.forEach(x=>{
  const r=typeof trRes==='function'?trRes(x.result):(/불합격|fail/i.test(x.result)?'ng':/합격|pass/i.test(x.result)?'ok':'');
  if(r==='ok')trOk++;else if(r==='ng')trNg++;
  if(x.recv&&x.done){const d=kpiDays(x.recv,x.done);if(d!=null&&d>=0){trDaySum+=d;trDayDen++;}}
 });
 const trDen=trOk+trNg,trRate=trDen?trOk/trDen*100:null;
 const trAvgDay=trDayDen?trDaySum/trDayDen:null;

 // 4. 리스크 현황
 const openOrd=ordC.filter(o=>!o.delivered);
 const riskOrd=openOrd.filter(o=>o.due&&o.due.slice(0,10)<=d7).sort((a,b)=>a.due.localeCompare(b.due));
 const lateCnt=riskOrd.filter(o=>o.due.slice(0,10)<td).length;
 const soonCnt=riskOrd.length-lateCnt;
 const unpaidC=raw.unpaid.filter(byC).sort((a,b)=>(+b.bal||0)-(+a.bal||0));
 const unpaidTot=unpaidC.reduce((a,r)=>a+(+r.bal||0),0);
 const warnsC=raw.billWarns.filter(byC).sort((a,b)=>String(b.ym||'').localeCompare(String(a.ym||'')));

 // 패널 1: 월별 매출 차트 + 상위 거래처 Top 5
 const mMap=new Map();
 slAllC.forEach(x=>{const ym=saleDate(x).slice(0,7);if(ym.length===7)mMap.set(ym,(mMap.get(ym)||0)+(+x.total||0));});
 let chartMonths=[],hlSet=null;
 if(kpiRange==='year'){
  const y=now.getFullYear();
  for(let m=1;m<=12;m++){const ym=y+'-'+String(m).padStart(2,'0');chartMonths.push({ym,val:mMap.get(ym)||0});}
 }else if(kpiRange==='month'||kpiRange==='3m'){
  const hlN=kpiRange==='month'?1:3;
  hlSet=new Set();
  for(let i=5;i>=0;i--){
   const ym=kpiShiftYm(now,-i);
   if(i<hlN)hlSet.add(ym);
   chartMonths.push({ym,val:mMap.get(ym)||0});
  }
 }else{
  const keys=[...mMap.keys()].sort().slice(-12);
  chartMonths=keys.map(ym=>({ym,val:mMap.get(ym)||0}));
 }
 const cTot=new Map();
 slCur.forEach(x=>{const c=x.client||'(미지정)';cTot.set(c,(cTot.get(c)||0)+(+x.total||0));});
 const topClients=[...cTot.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5);

 // 패널 2: 공정·외주업체별 체류 현황
 const vMap=new Map();
 openOrd.forEach(o=>{
  const st=kpiOrderStage(o);if(!st)return;
  const key=st.vendor+'|'+st.name+'|'+st.unit;
  const cur=vMap.get(key)||{vendor:st.vendor,proc:st.name,unit:st.unit,cnt:0,left:0};
  cur.cnt++;cur.left+=st.left;vMap.set(key,cur);
 });
 const venRows=[...vMap.values()].sort((a,b)=>b.left-a.left||b.cnt-a.cnt).slice(0,8);

 // 패널 3: 불합격 다발 항목 Top 5 + 시험기관별 평균 소요기간
 const fMap=new Map();
 trCur.forEach(x=>{
  if(!x.fail)return;
  String(x.fail).split(/[,/·\n;]+/).map(s=>s.trim()).filter(Boolean).forEach(it=>{
   fMap.set(it,(fMap.get(it)||0)+1);
  });
 });
 const failTop=[...fMap.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5);
 const failSum=failTop.reduce((a,x)=>a+x[1],0);

 const lMap=new Map();
 trCur.forEach(x=>{
  const lab=x.lab||'(미지정)';
  const g=lMap.get(lab)||{lab,n:0,ok:0,ng:0,ds:0,dn:0};
  g.n++;
  const r=typeof trRes==='function'?trRes(x.result):(/불합격|fail/i.test(x.result)?'ng':/합격|pass/i.test(x.result)?'ok':'');
  if(r==='ok')g.ok++;else if(r==='ng')g.ng++;
  if(x.recv&&x.done){const d=kpiDays(x.recv,x.done);if(d!=null&&d>=0){g.ds+=d;g.dn++;}}
  lMap.set(lab,g);
 });
 const labRows=[...lMap.values()].sort((a,b)=>b.n-a.n);
 kpiM={demo:kpiDemo,td,rangeLabel:(KPI_RANGES.find(x=>x[0]===kpiRange)||['',''])[1],client:kpiClient||'전체 거래처',cmpLabel,
  revCur,revChg,revN:slCur.length,onTimeRate,onTime,onTimeDen,avgLead,trRate,trOk,trDen,trNg,trAvgDay,
  unpaidTot,riskN:riskOrd.length,lateCnt,soonCnt,warnN:warnsC.length,topClients,revTop:revCur,
  riskOrd:riskOrd.map(o=>{const st=kpiOrderStage(o),dd=kpiDays(td,o.due.slice(0,10));return {no:o.no||'',client:o.client||'',item:o.item||'',stage:st?st.name:'-',vendor:st?st.vendor:'-',dd,due:o.due.slice(0,10)}}),
  venRows:venRows.map(v=>({...v})),failTop:failTop.map(x=>[x[0],x[1]]),failSum,
  labRows:labRows.map(g=>{const den=g.ok+g.ng;return {lab:g.lab,n:g.n,rate:den?g.ok/den*100:null,ng:g.ng,avg:g.dn?g.ds/g.dn:null}}),
  unpaid:unpaidC.map(r=>({client:r.client||'',item:r.item||r.ym||'-',days:r.days!=null?r.days:null,bal:+r.bal||0,date:r.date||''})),
  warns:warnsC.map(w=>({client:w.client||'',ym:w.ym||'',text:w.text||'',total:+w.total||0}))};

 // ===== HTML 조립 =====
 const revSub=kpiRange==='all'
  ?'<span class="kpi-sub">총 '+kpiNum(slCur.length)+'건</span>'
  :(revChg==null?'<span class="kpi-sub">'+cmpLabel+' —</span>'
   :'<span class="kpi-delta '+(revChg>=0?'up':'dn')+'">'+(revChg>=0?'▲ +':'▼ ')+revChg.toFixed(1)+'%</span><span class="kpi-sub">'+cmpLabel+'</span>');

 const onTimeCls=onTimeRate==null?'':onTimeRate>=90?'c-ok':onTimeRate>=75?'c-warn':'c-bad';
 const trCls=trRate==null?'':trRate>=90?'c-ok':trRate>=80?'c-warn':'c-bad';
 const rangeLabel=(KPI_RANGES.find(x=>x[0]===kpiRange)||['',''])[1];

 const barHtml='<div class="kpi-bar">'
  +'<div class="kpi-seg">'+KPI_RANGES.map(([k,l])=>'<button type="button" class="'+(kpiRange===k?'on':'')+'" onclick="kpiSetRange(\''+k+'\')">'+l+'</button>').join('')+'</div>'
  +'<select class="kpi-sel" onchange="kpiSetClient(this.value)" aria-label="거래처 필터"><option value="">전체 거래처</option>'
  +clients.map(c=>'<option value="'+esc(c)+'"'+(kpiClient===c?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select>'
  +(kpiDemo?'<span class="kpi-demo-badge">예시 데이터</span>':'')
  +'<span class="kpi-sp"></span>'
  +'<label class="kpi-toggle'+(kpiDemo?' on':'')+'"><input type="checkbox" '+(kpiDemo?'checked':'')+' onchange="kpiToggleDemo(this.checked)"><span class="kpi-sw"></span><span>예시 데이터 보기</span></label>'
  +(kpiDemo?'':'<button type="button" class="kpi-alt" onclick="kpiSetTab(\'legacy\')">출고 현황판</button>')
  +'<button type="button" class="kpi-alt" onclick="kpiWkOpen()">주간 요약</button>'
  +'</div>';

 const cardsHtml='<div class="kpi-cards">'
  +'<div class="kpi-card c-blue"><div class="kpi-lbl">매출액</div><div class="kpi-val">'+kpiWon(revCur)+'</div><div class="kpi-foot">'+revSub+'</div></div>'
  +'<div class="kpi-card '+(onTimeCls||'c-ok')+'"><div class="kpi-lbl">납기 준수율</div><div class="kpi-val">'+kpiPctStr(onTimeRate)+(onTimeDen?'<small>'+onTime+'/'+onTimeDen+'건</small>':'')+'</div><div class="kpi-foot"><span class="kpi-sub">평균 리드타임 <b>'+(avgLead!=null?avgLead.toFixed(1)+'일':'—')+'</b></span></div></div>'
  +'<div class="kpi-card '+(trCls||'c-teal')+'"><div class="kpi-lbl">시험성적 합격률</div><div class="kpi-val">'+kpiPctStr(trRate)+(trDen?'<small>'+trOk+'/'+trDen+'건</small>':'')+'</div><div class="kpi-foot"><span class="kpi-sub">평균 소요 <b>'+(trAvgDay!=null?trAvgDay.toFixed(1)+'일':'—')+'</b></span></div></div>'
  +'<div class="kpi-card c-red"><div class="kpi-lbl">리스크 현황 · 미수 잔액</div><div class="kpi-val">'+kpiWon(unpaidTot)+'</div><div class="kpi-foot">'
  +'<span class="kpi-pill '+(riskOrd.length?'bad':'ok')+'">지연·임박 '+riskOrd.length+'건</span>'
  +'<span class="kpi-pill '+(warnsC.length?'warn':'ok')+'">청구 경고 '+warnsC.length+'건</span>'
  +'</div></div></div>';

 const topCliHtml=topClients.length?topClients.map(([c,v])=>{
  const pct=revCur>0?(v/revCur*100):0;
  return '<div class="kpi-hbar"><span class="kpi-hn" title="'+esc(c)+'">'+esc(c)+'</span><span class="kpi-ht"><span style="width:'+Math.max(2,pct).toFixed(1)+'%"></span></span><span class="kpi-hv">'+kpiShortWon(v)+'</span><span class="kpi-hp">'+pct.toFixed(1)+'%</span></div>';
 }).join(''):'<div class="kpi-empty">데이터 없음</div>';

 const p1='<div class="card kpi-panel"><div class="kpi-ph"><h2>매출 추이 · 거래처 집중도</h2><span class="kpi-tag">'+esc(rangeLabel)+'</span></div>'
  +'<div class="kpi-chart">'+kpiSvgChart(chartMonths,hlSet)+'</div>'
  +'<div class="kpi-subh">상위 거래처 Top 5</div><div class="kpi-hbars">'+topCliHtml+'</div></div>';

 const ordRowsHtml=riskOrd.length?riskOrd.slice(0,8).map(o=>{
  const st=kpiOrderStage(o),dd=kpiDays(td,o.due.slice(0,10));
  const late=dd<0,dl=dd===0?'D-day':(dd>0?'D-'+dd:'D+'+(-dd));
  return '<tr class="r" onclick="kpiGoOrder(\''+kpiAttr(o.id)+'\')"><td><b>'+esc(o.no)+'</b></td><td>'+esc(o.client)+'</td><td>'+esc(o.item)+'</td><td>'+(st?esc(st.name):'-')+'</td><td class="r"><span class="kpi-pill '+(late?'bad':'warn')+'">'+dl+'</span></td></tr>';
 }).join(''):'<tr><td colspan="5" class="kpi-empty">지연·임박 오더 없음</td></tr>';

 const venRowsHtml=venRows.length?venRows.map(v=>'<tr><td><b>'+esc(v.vendor)+'</b></td><td>'+esc(v.proc)+'</td><td class="r">'+v.cnt+'건</td><td class="r">'+kpiNum(v.left)+' '+esc(v.unit)+'</td></tr>').join('')
  :'<tr><td colspan="4" class="kpi-empty">진행 중 공정 없음</td></tr>';

 const p2='<div class="card kpi-panel"><div class="kpi-ph"><h2>생산 · 납기 병목 진단</h2><span class="kpi-tag '+(lateCnt?'bad':soonCnt?'warn':'')+'">지연 '+lateCnt+' · D-7 '+soonCnt+'</span></div>'
  +'<div class="kpi-subh">납기 지연 · 임박(D-7) 오더</div>'
  +'<div class="kpi-tw"><table class="kpi-t" data-rz="kpi_ord"><colgroup><col style="width:90px"><col style="width:128px"><col><col style="width:62px"><col style="width:62px"></colgroup><thead><tr><th>오더번호</th><th>거래처</th><th>품목</th><th>공정</th><th class="r">납기</th></tr></thead><tbody>'+ordRowsHtml+'</tbody></table></div>'
  +'<div class="kpi-subh" style="margin-top:10px">공정 · 외주업체별 체류 현황</div>'
  +'<div class="kpi-tw"><table class="kpi-t" data-rz="kpi_ven"><colgroup><col><col style="width:76px"><col style="width:54px"><col style="width:92px"></colgroup><thead><tr><th>외주업체</th><th>공정</th><th class="r">건수</th><th class="r">잔량</th></tr></thead><tbody>'+venRowsHtml+'</tbody></table></div></div>';

 const failHtml=failTop.length?failTop.map(([k,v])=>{
  const pct=failSum?v/failSum*100:0;
  return '<div class="kpi-hbar"><span class="kpi-hn" title="'+esc(k)+'">'+esc(k)+'</span><span class="kpi-ht bad"><span style="width:'+Math.max(4,pct).toFixed(1)+'%"></span></span><span class="kpi-hv">'+v+'건</span><span class="kpi-hp">'+pct.toFixed(0)+'%</span></div>';
 }).join(''):'<div class="kpi-empty">불합격 항목 없음</div>';

 const labRowsHtml=labRows.length?labRows.map(g=>{
  const den=g.ok+g.ng,rt=den?g.ok/den*100:null,avg=g.dn?g.ds/g.dn:null;
  return '<tr><td><b>'+esc(g.lab)+'</b></td><td class="r">'+g.n+'건</td><td class="r">'+(rt!=null?rt.toFixed(1)+'%':'—')+'</td><td class="r">'+(avg!=null?avg.toFixed(1)+'일':'—')+'</td></tr>';
 }).join(''):'<tr><td colspan="4" class="kpi-empty">시험성적 데이터 없음</td></tr>';

 const p3='<div class="card kpi-panel"><div class="kpi-ph"><h2>품질 리스크 분석</h2><span class="kpi-tag '+(trNg?'bad':'')+'">불합격 '+trNg+'건</span></div>'
  +'<div class="kpi-subh">불합격 다발 항목 Top 5</div><div class="kpi-hbars">'+failHtml+'</div>'
  +'<div class="kpi-subh" style="margin-top:12px">시험기관별 평균 소요기간</div>'
  +'<div class="kpi-tw"><table class="kpi-t" data-rz="kpi_lab"><colgroup><col><col style="width:60px"><col style="width:72px"><col style="width:80px"></colgroup><thead><tr><th>시험기관</th><th class="r">건수</th><th class="r">합격률</th><th class="r">평균 소요</th></tr></thead><tbody>'+labRowsHtml+'</tbody></table></div></div>';

 const billRows=[];
 unpaidC.slice(0,6).forEach(r=>{
  billRows.push('<tr class="r" onclick="kpiGoUnpaid()"><td><span class="kpi-pill bad">미수</span></td><td><b>'+esc(r.client)+'</b></td><td>'+esc(r.item||r.ym||'-')+(r.days!=null?' <span class="kpi-day">'+r.days+'일</span>':'')+'</td><td class="r"><b>'+kpiWon(r.bal)+'</b></td></tr>');
 });
 warnsC.slice(0,6).forEach(w=>{
  billRows.push('<tr class="r" onclick="kpiGoBill(\''+kpiAttr(w.key)+'\')"><td><span class="kpi-pill warn">경고</span></td><td><b>'+esc(w.client)+'</b></td><td title="'+esc(w.text)+'">'+esc(w.ym)+' · '+esc(w.text)+'</td><td class="r">'+(w.total?kpiShortWon(w.total):'-')+'</td></tr>');
 });
 const p4='<div class="card kpi-panel"><div class="kpi-ph"><h2>청구 · 미수금 요약</h2><span class="kpi-tag '+(unpaidC.length||warnsC.length?'bad':'')+'">미수 '+unpaidC.length+' · 경고 '+warnsC.length+'</span></div>'
  +'<div class="kpi-tw"><table class="kpi-t" data-rz="kpi_bill"><colgroup><col style="width:56px"><col style="width:132px"><col><col style="width:104px"></colgroup><thead><tr><th>구분</th><th>거래처</th><th>내역</th><th class="r">금액</th></tr></thead><tbody>'+(billRows.length?billRows.join(''):'<tr><td colspan="4" class="kpi-empty">미수·경고 내역 없음</td></tr>')+'</tbody></table></div></div>';

 wrap.innerHTML=barHtml+cardsHtml+'<div class="kpi-grid">'+p1+p2+p3+p4+'</div>';
 if(typeof crInit==='function')crInit();
}

// ===== 부서별 주간 요약 (복사 / PDF 저장) — 현재 기간·거래처·데모 모드 기준 =====
let kpiWkPreset='all';
const KPI_WK=[['all','전체 요약','전체'],['fin','경리 공유용','경리'],['prod','생산·품질 공유용','생산품질']];
const kpiWkName=p=>(KPI_WK.find(x=>x[0]===p)||KPI_WK[0])[1];
const kpiWkHead=(m,p)=>(m.demo?'(예시) ':'')+'주간 요약 · '+kpiWkName(p);
function kpiWkMeta(m){return '기간: '+m.rangeLabel+' · 거래처: '+m.client+' · 기준일: '+m.td+(m.demo?' · 예시 데이터':'');}
function kpiWkKpis(m){return [
 ['매출액',kpiWon(m.revCur),(m.cmpLabel?m.cmpLabel+' ':'')+(m.cmpLabel?kpiChg(m.revChg):'총 '+kpiNum(m.revN)+'건')],
 ['납기 준수율',kpiPctStr(m.onTimeRate),(m.onTimeDen?m.onTime+'/'+m.onTimeDen+'건 · ':'')+'평균 리드타임 '+(m.avgLead!=null?m.avgLead.toFixed(1)+'일':'—')],
 ['시험성적 합격률',kpiPctStr(m.trRate),(m.trDen?m.trOk+'/'+m.trDen+'건 · ':'')+'평균 소요 '+(m.trAvgDay!=null?m.trAvgDay.toFixed(1)+'일':'—')],
 ['리스크 현황 · 미수 잔액',kpiWon(m.unpaidTot),'지연·임박 '+m.riskN+'건 · 청구 경고 '+m.warnN+'건']];}
// 섹션: {t:제목,h:[머리글],r:[[셀...]],al:[정렬],tot:[합계행]|null,empty:문구}
function kpiWkSecs(p,m){
 const S=[],risk={t:'납기 지연 · 임박(D-7) 오더',h:['오더번호','거래처','품목','공정','납기'],al:['','','','','c'],
  r:m.riskOrd.map(o=>[o.no,o.client,o.item,o.stage,kpiDl(o.dd)]),empty:'없음'};
 const ven={t:'공정 · 외주업체별 체류 현황',h:['외주업체','공정','건수','잔량'],al:['','','r','r'],
  r:m.venRows.map(v=>[v.vendor,v.proc,v.cnt+'건',kpiNum(v.left)+' '+v.unit]),empty:'없음'};
 const fail={t:'시험성적 불합격 다발 항목 Top 5',h:['항목','건수','비중'],al:['','r','r'],
  r:m.failTop.map(([k,v])=>[k,v+'건',m.failSum?(v/m.failSum*100).toFixed(0)+'%':'-']),empty:'없음'};
 const lab={t:'시험기관별 평균 소요기간',h:['시험기관','건수','합격률','평균 소요'],al:['','r','r','r'],
  r:m.labRows.map(g=>[g.lab,g.n+'건',g.rate!=null?g.rate.toFixed(1)+'%':'—',g.avg!=null?g.avg.toFixed(1)+'일':'—']),empty:'없음'};
 const unp={t:'미수 잔액',h:['거래처','내역','경과일','미수 잔액'],al:['','','r','r'],
  r:m.unpaid.map(r=>[r.client,r.item,r.days!=null?r.days+'일':'-',kpiWon(r.bal)]),empty:'없음',
  tot:m.unpaid.length?['합계',m.unpaid.length+'건','',kpiWon(m.unpaidTot)]:null};
 const wrn={t:'청구 경고',h:['거래처','청구월','경고 내용'],al:['','c',''],
  r:m.warns.map(w=>[w.client,w.ym,w.text]),empty:'없음',tot:m.warns.length?['합계',m.warns.length+'건','']:null};
 if(p==='fin'){S.push(unp,wrn);}
 else if(p==='prod'){S.push(risk,ven,fail,lab);}
 else{
  S.push({...risk,r:risk.r.slice(0,10)},{t:'품질 이슈 · 불합격 다발 항목 Top 5',h:fail.h,al:fail.al,r:fail.r,empty:'없음'},
   {...unp,r:unp.r.slice(0,10)},{...wrn,r:wrn.r.slice(0,10)});}
 return S;
}
function kpiWkText(p,m){
 const L=[kpiWkHead(m,p),kpiWkMeta(m),''];
 if(p==='all'){L.push('■ 핵심 지표');kpiWkKpis(m).forEach(([a,b,c])=>L.push('- '+a+': '+b+' ('+c+')'));L.push('');}
 kpiWkSecs(p,m).forEach(s=>{
  L.push('■ '+s.t+(s.r.length?' ('+s.r.length+'건)':''));
  if(!s.r.length)L.push('- '+s.empty);
  s.r.forEach(r=>L.push('- '+r.filter(v=>v!==''&&v!=null).join(' | ')));
  if(s.tot)L.push('- '+s.tot.filter(v=>v!=='').join(' | '));
  L.push('');
 });
 return L.join('\n').trim()+'\n';
}
function kpiWkBody(p,m){
 const tb=s=>'<h3>'+esc(s.t)+'</h3><table><thead><tr>'+s.h.map((h,i)=>'<th'+(s.al[i]==='r'?' class="r"':'')+'>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'
  +(s.r.length?s.r.map(r=>'<tr>'+r.map((v,i)=>'<td class="'+(s.al[i]||'')+'">'+esc(v)+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+s.h.length+'" class="c">'+esc(s.empty)+'</td></tr>')
  +(s.tot?'<tr class="t">'+s.tot.map((v,i)=>'<td class="'+(s.al[i]||'')+'">'+esc(v)+'</td>').join('')+'</tr>':'')+'</tbody></table>';
 let h='';
 if(p==='all')h+='<div class="wk-k">'+kpiWkKpis(m).map(([a,b,c])=>'<div><span>'+esc(a)+'</span><b>'+esc(b)+'</b><small>'+esc(c)+'</small></div>').join('')+'</div>';
 return h+kpiWkSecs(p,m).map(tb).join('');
}
function kpiWkPreview(){
 const m=kpiM;if(!m)return;
 const tabs=KPI_WK.map(([k,l])=>'<button type="button" class="'+(kpiWkPreset===k?'on':'')+'" onclick="kpiWkSet(\''+k+'\')">'+l+'</button>').join('');
 $('kw_body').innerHTML='<div class="kpi-seg kw-tabs">'+tabs+'</div>'
  +'<div class="kw-doc"><div class="kw-hd"><b>'+esc(kpiWkHead(m,kpiWkPreset))+'</b><span>'+esc(kpiWkMeta(m))+'</span></div>'+kpiWkBody(kpiWkPreset,m)+'</div>';
}
function kpiWkOpen(){if(!kpiM)return;let d=$('kw_dlg');if(!d){d=document.createElement('dialog');d.id='kw_dlg';
  d.innerHTML='<div class="dh">주간 요약</div><div class="db" id="kw_body"></div><div class="df kw-df"><button type="button" class="p" onclick="kpiWkCopy()">요약 복사</button><button type="button" onclick="kpiWkPdf()">PDF 저장</button><span style="flex:1"></span><button type="button" onclick="$(\'kw_dlg\').close()">닫기</button></div>';
  document.body.appendChild(d);}
 kpiWkPreset='all';kpiWkPreview();d.showModal();}
function kpiWkSet(p){kpiWkPreset=KPI_WK.some(x=>x[0]===p)?p:'all';kpiWkPreview();}
async function kpiWkCopy(){const m=kpiM;if(!m)return;const t=kpiWkText(kpiWkPreset,m);
 try{if(A.copyText)await A.copyText(t);else await navigator.clipboard.writeText(t);toast('요약을 복사했어요');}catch(e){toast('복사하지 못했어요');}}
const KPI_WK_CSS='@page{size:A4 portrait;margin:14mm 12mm}*{box-sizing:border-box}body{font-family:"맑은 고딕","Malgun Gothic","Noto Sans CJK KR",sans-serif;font-size:10.5px;color:#1f2937;margin:0}'
 +'.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid #1d4e89;padding-bottom:7px;margin-bottom:4px}.hd h1{margin:0;font-size:20px;color:#1d4e89}.hd .dt{font-size:10px;color:#374151}'
 +'.meta{font-size:10.5px;color:#374151;margin:6px 0 10px}'
 +'.wk-k{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin:4px 0 6px}.wk-k>div{border:1px solid #d6dee9;border-top:3px solid #2271b1;border-radius:6px;padding:6px 8px;display:flex;flex-direction:column;gap:2px}'
 +'.wk-k span{font-size:9.5px;color:#374151;font-weight:600}.wk-k b{font-size:14px;color:#111827}.wk-k small{font-size:9px;color:#374151}'
 +'h3{font-size:12px;margin:13px 0 5px;color:#1d4e89;page-break-after:avoid;break-after:avoid}'
 +'table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{page-break-inside:avoid;break-inside:avoid}'
 +'th,td{border:1px solid #cfd6df;padding:4px 6px;vertical-align:middle;word-break:break-all;overflow-wrap:anywhere}th{background:#eef3fa;font-weight:700;text-align:center;color:#1d4e89}'
 +'td.r{text-align:right;font-variant-numeric:tabular-nums}td.c,th.r{text-align:center}tr.t td{background:#f6f7f7;font-weight:700}';
function kpiWkHtml(p,m){return '<!doctype html><html><head><meta charset="utf-8"><title>'+esc(kpiWkHead(m,p))+'</title><style>'+KPI_WK_CSS+'</style></head><body>'
 +'<div class="hd"><h1>'+esc(kpiWkHead(m,p))+'</h1><span class="dt">LEEJO 영업관리</span></div><div class="meta">'+esc(kpiWkMeta(m))+'</div>'+kpiWkBody(p,m)+'</body></html>';}
function kpiWkFile(p,m){const k=(KPI_WK.find(x=>x[0]===p)||KPI_WK[0])[2];return '주간요약_'+k+'_'+m.td.replace(/-/g,'')+(m.demo?'_예시':'')+'.pdf';}
async function kpiWkPdf(){const m=kpiM;if(!m)return;if(!A.htmlPDF)return uiAlert('데스크톱 앱에서만 사용할 수 있습니다.');
 try{const p=await A.htmlPDF(kpiWkHtml(kpiWkPreset,m),kpiWkFile(kpiWkPreset,m));if(p)toast('PDF 저장: '+p);}catch(e){uiAlert('PDF 저장 실패: '+(e.message||e));}}
