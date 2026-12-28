// ===== 예시 데이터 보기(데모) — 대시보드 · 요청함 · TEST REPORT 공통 (메모리에서만, 저장 없음) =====
const demoOn=()=>typeof kpiDemo!=='undefined'&&kpiDemo;
function demoToggle(on){if(typeof kpiToggleDemo==='function')kpiToggleDemo(on);else render();}
function demoBar(){const on=demoOn();
 return '<span class="dm-sp"></span>'+(on?'<span class="kpi-demo-badge">예시 데이터</span>':'')
  +'<label class="kpi-toggle'+(on?' on':'')+'"><input type="checkbox" '+(on?'checked':'')+' onchange="demoToggle(this.checked)"><span class="kpi-sw"></span><span>예시 데이터 보기</span></label>';}

// ---------- 요청함 ----------
let dmRq=null,dmRqSel='';
function dmRqInit(){if(dmRq)return dmRq;const d=k=>kpiShiftDate(new Date(),k);
 dmRq={pend:[
  {id:'dm-rq1',src:'거래명세서 PDF · AI 추출',title:'거래명세서 자동 추출 → 생산 출고 반영',client:'(예시) 한빛섬유',at:d(0)+' 09:12',
   acts:[{t:'출고 내역 추가',s:'EX-2612-01 · 코팅 · (예시) 동서코팅',rows:[['오더번호','EX-2612-01'],['거래처','(예시) 한빛섬유'],['품목','방수 나일론 210D'],['공정','코팅'],['출고일',d(-1)],['출고 수량','1,800 YD'],['기존 출고 누계','1,400 YD → 3,200 YD']]},
        {t:'거래명세서 작성',s:'EX-2612-01 · 거래명세서 (예시) 한빛섬유',rows:[['작성일',d(-1)],['Lot','2 Lot · 12 Roll'],['수량','1,800 YD']]}]},
  {id:'dm-rq2',src:'발주서 PDF · AI 추출',title:'발주서 PDF 추출 → 신규 생산 오더 등록',client:'(예시) 다온어패럴',at:d(0)+' 10:05',
   acts:[{t:'생산 오더 추가',s:'EX-2612-15 · 립스톱 3L 쉘 · (예시) 다온어패럴',rows:[['오더번호','EX-2612-15'],['거래처','(예시) 다온어패럴'],['품목','립스톱 3L 쉘'],['색상 / 발주량','블랙 1,200 YD, 카키 800 YD'],['수주일',d(0)],['납기일',d(21)],['공정','생지 → 염색 → 방수']]}]},
  {id:'dm-rq3',src:'시험성적서 PDF · AI 추출',title:'시험성적서 PDF 추출 → TEST REPORT 등록·기준 대조',client:'(예시) 서진물산',at:d(-1)+' 16:40',
   acts:[{t:'TEST REPORT 등록',s:'EX-261202 · (예시) 난연 아라미드 평직 · (예시) 나다시험원',rows:[['품명','(예시) 난연 아라미드 평직'],['시험기관','(예시) 나다시험원'],['접수번호','EX-261202'],['접수일',d(-8)],['완료일',d(-1)],['결과','불합격'],['불합격 항목','내수도(평균), 세탁견뢰도(오염)']],
     table:{h:['항목','구분','결과','기준','판정'],r:[['내수도','평균','92','100 이상','X'],['내수도','1회','95','90 이상','O'],['세탁견뢰도','변퇴색','4급','4급 이상','O'],['세탁견뢰도','오염(면)','2-3급','3급 이상','X'],['pH','','6.8','5.0~9.0','O']]}}]}],
  log:[{id:'dm-rq0',status:'done',at:d(-2)+' 14:20',title:'거래명세서 자동 추출 → 생산 출고 반영',summary:'· 출고 내역 추가: EX-2612-04 · 방수 · (예시) 다온어패럴 · 립스톱 3L 쉘 900 YD'}]};
 dmRqSel='dm-rq1';return dmRq;}
function dmRqPend(){return dmRqInit().pend.length;}
function dmRqCard(x){const sel=dmRqSel===x.id;
 return '<div class="card rqc dm-rqc'+(sel?' sel':'')+'" onclick="dmRqPick(\''+x.id+'\')"><div class="rqch"><span class="rqsrc">'+esc(x.src)+'</span><b>'+esc(x.title)+'</b><span style="flex:1"></span><span>'+esc(x.at)+'</span></div>'
  +'<div class="rqmeta">id '+esc(x.id)+' · 거래처 '+esc(x.client)+' · 동작 '+x.acts.length+'개</div>'
  +x.acts.map((a,i)=>'<div class="rqa"><div class="rqat"><span class="rqn2">'+(i+1)+'</span><span class="rqty">'+esc(a.t)+'</span><span>'+esc(a.s)+'</span></div>'
   +'<table class="rqd"><tbody>'+a.rows.map(([k,v])=>'<tr><th>'+esc(k)+'</th><td class="rqb rqnew">새로</td><td class="rqv">'+esc(v)+'</td></tr>').join('')+'</tbody></table>'
   +(a.table?'<table class="rqt"><thead><tr>'+a.table.h.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+a.table.r.map(r=>'<tr>'+r.map((c,j)=>'<td'+(c==='X'&&j===4?' class="dm-x"':'')+'>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'')
   +'</div>').join('')
  +'<div class="rqf"><span style="flex:1"></span><button class="d" onclick="event.stopPropagation();dmRqDo(\''+x.id+'\',\'rejected\')">거부</button><button class="p" onclick="event.stopPropagation();dmRqDo(\''+x.id+'\',\'done\')">적용</button></div></div>';}
function dmRqRender(){const D=dmRqInit(),el=$('rq_wrap');if(!el)return;
 if(dmRqSel&&!D.pend.some(x=>x.id===dmRqSel))dmRqSel=D.pend.length?D.pend[0].id:'';
 el.innerHTML='<div class="card dm-top"><div class="dm-bar"><h2>요청함</h2>'+demoBar()+'</div></div>'
  +(D.pend.length?D.pend.map(dmRqCard).join(''):'<div class="card"><p style="margin:0">대기 중인 요청이 없습니다.</p></div>')
  +(D.log.length?'<div class="card"><h2>최근 처리한 요청</h2><ul class="rql">'+D.log.map(x=>'<li><span class="badge '+(x.status==='done'?'rqok':'')+'">'+(x.status==='done'?'적용':'거부')+'</span>'+esc(x.at)+' · '+esc(x.title)+'<br><small style="white-space:pre-line">'+esc(x.summary)+'</small></li>').join('')+'</ul></div>':'');}
function dmRqPick(id){dmRqSel=id;dmRqRender();}
function dmRqDo(id,st){const D=dmRqInit(),i=D.pend.findIndex(x=>x.id===id);if(i<0)return;const x=D.pend.splice(i,1)[0];
 const t=new Date();D.log.unshift({id:x.id,status:st,at:ymd(t)+' '+t.toTimeString().slice(0,5),title:x.title,summary:x.acts.map(a=>'· '+a.t+': '+a.s).join('\n')});
 dmRqRender();demoBadge();toast(st==='done'?'예시 데이터에서 적용 처리했어요':'예시 데이터에서 거부 처리했어요');}

function dmTrBar(){const f=document.querySelector('#trlw>.card>.filters');if(!f)return;f.querySelectorAll('.dm-sp,.dm-bar-x').forEach(e=>e.remove());f.insertAdjacentHTML('beforeend','<span class="dm-sp dm-bar-x"></span><span class="dm-bar dm-bar-x">'+(demoOn()?'<span class="kpi-demo-badge">예시 데이터</span>':'')+'<label class="kpi-toggle'+(demoOn()?' on':'')+'"><input type="checkbox" '+(demoOn()?'checked':'')+' onchange="demoToggle(this.checked)"><span class="kpi-sw"></span><span>예시 데이터 보기</span></label></span>');}
// ---------- 사이드바 요청함 배지 ----------
function demoBadge(){if(!demoOn())return;const b=$('rqn');if(!b)return;const n=dmRqPend();b.textContent=n||'';b.style.display=n?'':'none';b.title=n?'확인할 요청 '+n+'건':'';}

// ---------- TEST REPORT ----------
let dmTr=null,dmQs=null,dmTrSel='';
function dmTrInit(){if(dmTr)return;const d=k=>kpiShiftDate(new Date(),k);
 const rows=(p,s)=>[
  {id:p+'1',item:'혼용률',div:'',std:'아라미드 100',unit:'%',method:'KS K 0210'},
  {id:p+'2',item:'조직',div:'',std:'평직',unit:'',method:'KS K 0206'},
  {id:p+'3',item:'질량',div:'',std:'210 ~ 230',unit:'g/m²',method:'KS K 0514'},
  {id:p+'4',item:'인장강도',div:'',std:'경사 1500 이상 / 위사 1200 이상',unit:'N',method:'KS K 0520'},
  {id:p+'5',item:'인열강도',div:'',std:'경사 80 이상 / 위사 70 이상',unit:'N',method:'KS K 0536'},
  {id:p+'6',item:'내수도',div:'',std:'평균 100 이상, 개개값 90 이상',unit:'kPa',method:'KS K ISO 811'},
  {id:p+'7',item:'세탁견뢰도',div:'',std:'변퇴색 4급 이상, 오염 3급 이상',unit:'급',method:'KS K ISO 105-C06'},
  {id:p+'8',item:'마찰견뢰도',div:'',std:'건조 4급 이상 / 습윤 3급 이상',unit:'급',method:'KS K 0650'},
  {id:p+'9',item:'pH',div:'',std:'5.0~9.0',unit:'',method:'KS K ISO 3071'}];
 const mkQ=(id,name,p)=>({id,name,fabrics:[{id:id+'f',name,rows:rows(p)}],patterns:[],appendix:[],types:[]});
 dmQs=[mkQ('dmq1','(예시) 방수 나일론 210D','a'),mkQ('dmq2','(예시) 난연 아라미드 평직','b'),mkQ('dmq3','(예시) 고밀도 폴리에스터','c')];
 dmQs[0].fabrics[0].rows[0].std='나일론 100';dmQs[2].fabrics[0].rows[0].std='폴리에스터 100';
 const mk=(id,qid,p,vals,subs)=>{const S={},R={...vals};
  Object.entries(subs).forEach(([rid,L])=>{S[p+rid]=L.map((x,i)=>({k:p+rid+'s'+i,sub:x[0],part:'',label:x[0]}));L.forEach((x,i)=>{R[p+rid+'s'+i]=x[1];});});
  return {qs:{id:qid,fab:qid+'f',res:R,subs:S}};};
 const base=(p,mix,mass,ten,tear)=>({[p+'1']:mix,[p+'2']:'평직',[p+'3']:mass,[p+'4']:ten,[p+'5']:tear});
 const r1=mk('dmt1','dmq1','a',base('a','나일론 100','198','경 1820 / 위 1460','경 96 / 위 88'),
  {'6':[['1회','112'],['2회','108'],['3회','115'],['4회','110'],['5회','106'],['평균','110.2']],
   '7':[['변퇴색','4-5급'],['오염(면)','4급'],['오염(나일론)','3-4급']],
   '8':[]});
 r1.qs.res['a9']='6.5';r1.qs.res['a8']='건 4-5급 / 습 4급';
 const r2=mk('dmt2','dmq2','b',base('b','아라미드 100','224','경 1710 / 위 1380','경 91 / 위 84'),
  {'6':[['1회','95'],['2회','93'],['3회','90'],['4회','91'],['5회','92'],['평균','92.2']],
   '7':[['변퇴색','4급'],['오염(면)','2-3급'],['오염(나일론)','3급']],
   '8':[]});
 r2.qs.res['b9']='6.8';r2.qs.res['b8']='건 4급 / 습 3-4급';
 const r3=mk('dmt3','dmq3','c',base('c','폴리에스터 100','215','경 1640 / 위 1310','경 88 / 위 79'),
  {'6':[['1회','104'],['2회','101'],['3회','106'],['4회','103'],['5회','102'],['평균','103.2']],
   '7':[['변퇴색','4-5급'],['오염(면)','4급'],['오염(나일론)','4급']],
   '8':[]});
 r3.qs.res['c9']='7.1';r3.qs.res['c8']='건 4-5급 / 습 3-4급';
 const row=(id,name,lab,no,rd,dd,result,fail,q)=>({id,name,lab,no,recv:d(rd),done:d(dd),result,fail,memo:'',imp:false,qs:q.qs});
 
 const sj=(q,p,rid,L)=>L.forEach((j,i)=>{if(j!==null)(q.qs.jd=q.qs.jd||{})[p+rid+'s'+i]=j;});
 sj(r1,'a','6',[true,true,true,true,true,true]);sj(r1,'a','7',[true,true,true]);
 sj(r2,'b','6',[true,true,true,true,true,false]);sj(r2,'b','7',[true,false,true]);
 sj(r3,'c','6',[true,true,true,true,true,true]);sj(r3,'c','7',[true,true,true]);
 dmTr=[row('dmt2','(예시) 난연 아라미드 평직','(예시) 나다시험원','EX-261202',-8,-1,'불합격','내수도(평균), 세탁견뢰도(오염)',r2),
  row('dmt1','(예시) 방수 나일론 210D','(예시) 가나시험원','EX-261201',-9,-3,'합격','',r1),
  row('dmt3','(예시) 고밀도 폴리에스터','(예시) 가나시험원','EX-261203',-14,-6,'합격','',r3)];
 dmTrSel='dmt2';}
// 데모 데이터가 보이는 동안 실제 trs/qualities 대신 예시 데이터로 바꿔 기존 렌더러를 그대로 씀 (끝나면 즉시 되돌림)
let dmSwap=0;
function dmWithTr(fn){dmTrInit();const t0=trs,q0=qualities,c0=trCmpId,tab0=trTab;
 trs=dmTr;qualities=dmQs;trTab='list';trCmpId=dmTr.some(x=>x.id===dmTrSel)?dmTrSel:'';dmSwap++;
 try{return fn();}finally{trs=t0;qualities=q0;trCmpId=c0;trTab=tab0;dmSwap--;}}
function dmTrTabs(){document.querySelectorAll('#p_testrpt .tabs .tab').forEach(b=>{if(b.dataset.t!=='list')b.style.display=demoOn()?'none':''});}

// ---------- 공통 연결 ----------
(function(){
 const _renderReqs=renderReqs;renderReqs=function(){if(demoOn())return dmRqRender();return _renderReqs.apply(this,arguments);};
 const _rqBadge=rqBadge;rqBadge=function(){const r=_rqBadge.apply(this,arguments);demoBadge();return r;};
 const _renderTr=renderTr;renderTr=function(){dmTrTabs();if(!demoOn()){const r=_renderTr.apply(this,arguments);if(trTab==='list')dmTrBar();return r;}if(!demoOn())return _renderTr.apply(this,arguments);
  trTab='list';
  return dmWithTr(()=>{_renderTr.apply(this,arguments);if(!$('trcmp').innerHTML&&dmTrSel)trCmpRender();dmTrBar();});};
 const _trCmpRender=trCmpRender;trCmpRender=function(){if(demoOn()&&!dmSwap)return dmWithTr(()=>_trCmpRender.apply(this,arguments));return _trCmpRender.apply(this,arguments);};
 const _trRow=trRow;trRow=function(id){if(demoOn()){dmTrSel=dmTrSel===id?'':id;render();return;}return _trRow.apply(this,arguments);};
 const _kpiToggle=kpiToggleDemo;kpiToggleDemo=function(on){const r=_kpiToggle.apply(this,arguments);rqBadge();return r;};
 // 데모 중 TEST REPORT: 목록 선택·필터·탭 외의 동작(수정·확인·저장·불러오기·입력)은 막고 안내만
 const allow=el=>el.closest('.dm-bar,.kpi-toggle,#trtb tr.r,.filters select,#trk,.trmg th,.tabs .tab[data-t="list"],[data-back]');
 const guard=e=>{if(!demoOn()||dmSwap&&e.type==='x')return;const pg=$('p_testrpt');if(!pg||!pg.contains(e.target))return;
  if(e.type!=='click'&&!e.target.closest('#trcmp'))return;
  if(e.type==='click'&&allow(e.target))return;
  if(e.target.closest('.filters')&&!e.target.closest('button'))return;
  e.preventDefault();e.stopImmediatePropagation();if(e.type==='click'||e.type==='change'||e.type==='blur')toast('예시 데이터에서는 저장하지 않아요');};
 ['click','input','change','blur','dblclick','mousedown'].forEach(t=>document.addEventListener(t,guard,true));
})();


// ===== 예시 데이터 보기(데모) — 생산 관리 · 매출 / 청구서 · 거래명세서 (메모리에서만, 저장 없음) =====
const DM6_PAGES=['prod','sales','stmt'];
const dm6Want=()=>demoOn()&&DM6_PAGES.includes(page);
let dm6Sw=false,dm6Real=null,dm6Demo=null,dm6View=null;
const DM6_G=['orders','stmts','custs','sups','supDef','sales','slNoAuto','bills','billInfo','receivables','contacts','bizRegs','shipFiles','wfFiles','xl','prices'];
const DM6_A={
 orders:[()=>orders,v=>{orders=v}],stmts:[()=>stmts,v=>{stmts=v}],custs:[()=>custs,v=>{custs=v}],sups:[()=>sups,v=>{sups=v}],supDef:[()=>supDef,v=>{supDef=v}],
 sales:[()=>sales,v=>{sales=v}],slNoAuto:[()=>slNoAuto,v=>{slNoAuto=v}],bills:[()=>bills,v=>{bills=v}],billInfo:[()=>billInfo,v=>{billInfo=v}],receivables:[()=>receivables,v=>{receivables=v}],
 contacts:[()=>contacts,v=>{contacts=v}],bizRegs:[()=>bizRegs,v=>{bizRegs=v}],shipFiles:[()=>shipFiles,v=>{shipFiles=v}],wfFiles:[()=>wfFiles,v=>{wfFiles=v}],xl:[()=>xl,v=>{xl=v}],prices:[()=>prices,v=>{prices=v}]};
function dm6Get(){const o={};DM6_G.forEach(k=>{o[k]=DM6_A[k][0]()});return o;}
function dm6Set(o){DM6_G.forEach(k=>{if(k in o)DM6_A[k][1](o[k])});}
function dm6Build(){const d=k=>kpiShiftDate(new Date(),k),ym=k=>d(k).slice(0,7);
 const C=['(예시) 한빛섬유','(예시) 다온어패럴','(예시) 서진물산','(예시) 청솔아웃도어','(예시) 미래워크웨어','(예시) 새롬텍스'];
 const V=['(예시) 푸른염색','(예시) 동서코팅','(예시) 대한방수','(예시) 중앙직물'];
 const IT=['방수 나일론 210D','립스톱 3L 쉘','난연 아라미드 평직','고밀도 폴리에스터','통기성 메쉬 안감','우레탄 코팅 원단'];
 const P=(id,name,vendor,ships,shrink)=>({id,name,vendor,shrink:shrink??null,ships:(ships||[]).map((s,i)=>({id:id+'s'+i,date:d(s[0]),qty:s[1],memo:s[2]||''}))});
 const O=(id,no,ci,ii,lines,od,due,procs,dlv,delivered)=>({id,no,client:C[ci],item:IT[ii],lines:lines.map(([color,qty])=>({color,qty,unit:'YD'})),date:d(od),due:d(due),delivered:!!delivered,procs,dlv:(dlv||[]).map((s,i)=>({id:id+'d'+i,date:d(s[0]),qty:s[1],memo:''}))});
 const orders=normalizeOrders([
  O('do1','EX-2612-01',0,0,[['네이비',2000],['블랙',1200]],-24,-4,[P('do1p1','생지',V[3],[[-22,3300]]),P('do1p2','염색',V[0],[[-16,3250]]),P('do1p3','코팅',V[1],[[-34,500],[-9,1400],[-3,1800]])],[[-33,500],[-8,1400],[-2,1800]]),
  O('do2','EX-2612-04',1,1,[['카키',1600],['블랙',800]],-21,-2,[P('do2p1','생지',V[3],[[-19,2450]]),P('do2p2','방수',V[2],[[-5,900]])],[]),
  O('do3','EX-2612-07',2,2,[['올리브',1800]],-15,2,[P('do3p1','생지',V[3],[[-13,1850]]),P('do3p2','염색',V[0],[[-4,600]]),P('do3p3','코팅',V[1],[])],[]),
  O('do4','EX-2612-09',3,3,[['그레이',2800]],-12,5,[P('do4p1','생지',V[3],[[-10,2800]]),P('do4p2','염색',V[0],[[-6,2760]]),P('do4p3','코팅',V[1],[[-1,1100]])],[]),
  O('do5','EX-2612-11',4,4,[['화이트',1500]],-8,14,[P('do5p1','생지',V[3],[[-6,1500]]),P('do5p2','염색',V[0],[])],[]),
  O('do6','EX-2612-13',5,5,[['베이지',2100]],-5,19,[P('do6p1','생지',V[3],[[-2,900]])],[]),
  O('do7','EX-2612-15',1,1,[['블랙',1200],['카키',800]],-3,21,[P('do7p1','생지',V[3],[])],[]),
  O('do10','EX-2612-17',4,4,[['화이트',1000]],-14,3,[P('do10p1','생지',V[3],[[-12,1000]]),P('do10p2','염색',V[0],[[-2,980]])],[[-2,980]]),
  O('do8','EX-2611-22',0,0,[['네이비',2600]],-48,-20,[P('do8p1','생지',V[3],[[-46,2650]]),P('do8p2','염색',V[0],[[-38,2600]]),P('do8p3','코팅',V[1],[[-30,2600]])],[[-28,2600]],true),
  O('do9','EX-2611-25',2,3,[['차콜',1900]],-45,-18,[P('do9p1','생지',V[3],[[-43,1950]]),P('do9p2','염색',V[0],[[-33,1900]])],[[-26,1900]],true)]);
 const sup={id:'dm6sup',reg:'000-00-00001',name:'(예시) 이조데모',ceo:'홍길동',addr:'(예시) 공급자 주소',biz:'제조',type:'섬유',contacts:'(예시) 연락처',notice:DEF_NOTICE};
 const custs=[C[0],C[1],C[2],C[3]].map((n,i)=>normCust({id:'dm6c'+i,example:true,reg:'000-00-0000'+(i+2),name:n,ceo:'홍길동',addr:'(예시) 거래처 주소 '+(i+1),biz:'제조',type:'섬유',dest:'(예시) 납품 창고',contact:'(예시) 담당자',memo:''}));
 const rolls=(n,b)=>Array.from({length:n},(_,i)=>b+(i%5)-2);
 const lot=(lotNo,color,n,b)=>normLot({lotNo,color,rolls:rolls(n,b)});
 const S=(id,no,oid,ci,date,lots,price)=>({id,example:true,no,date:d(date),orderId:oid,orderNo:orders.find(o=>o.id===oid).no,item:orders.find(o=>o.id===oid).item,spec:'',customerId:custs[ci].id,cust:party(custs[ci]),dest:custs[ci].dest,contact:custs[ci].contact,price,note:'',lots,supplierId:sup.id,sup:normSup(sup),linkShip:false,shipId:''});
 const stmts=[
  S('dm6s1',3,'do1',0,-2,[lot('L-2612-01','네이비',12,150),lot('L-2612-02','블랙',8,150)],4200),
  S('dm6s2',2,'do8',0,-28,[lot('L-2611-07','네이비',20,130)],4000),
  S('dm6s3',1,'do9',2,-26,[lot('L-2611-09','차콜',16,118)],3800)].map(normStmt);
 const SL=(id,date,ci,ono,ii,color,q,p)=>({id,date:d(date),client:C[ci],orderNo:ono,item:IT[ii],color,qty:q,unitPrice:p,supply:q*p,total:Math.round(q*p*1.1)});
 const sales=[
  SL('dm6l1',-2,0,'EX-2612-01',0,'네이비',1800,4200),
  SL('dm6l2',-2,0,'EX-2612-01',0,'블랙',1900,4200),
  SL('dm6l3',-4,1,'EX-2612-04',1,'카키',900,0),
  SL('dm6l4',-1,3,'EX-2612-09',3,'그레이',1100,3600),
  SL('dm6l5',-28,0,'EX-2611-22',0,'네이비',2600,4000),
  SL('dm6l6',-26,2,'EX-2611-25',3,'차콜',1900,3800),
  SL('dm6l7',-40,4,'EX-2612-17',4,'화이트',700,3100),
  SL('dm6l8',-55,5,'',5,'베이지',1200,5200),
  SL('dm6l9',-60,1,'',1,'블랙',1500,4500)].map(slNorm);
 const bills={};
 const prev=ym(-30),pk=prev+'|'+C[0];
 bills[pk]=blNormBill({id:pk,ym:prev,client:C[0],locked:true,lockedAt:d(-25),issue:d(-25),pays:[{id:'dm6pay1',date:d(-10),amount:5000000}],
  frozen:{lines:[{id:'dm6fl1',src:'auto',ref:'do8',orderNo:'EX-2611-22',item:IT[0],spec:'네이비',qty:2600,price:4000,vat:'ex',date:d(-28)}],ships:[]}});
 const receivables=[ubNormRcv({id:'dm6r1',client:C[3],date:d(-12),item:IT[3]+' 잔금',qty:800,unit:'YD',total:2800000,pays:[]}),
  ubNormRcv({id:'dm6r2',client:C[1],date:d(-40),item:IT[1],qty:1500,unit:'YD',total:7425000,pays:[{id:'dm6pay2',date:d(-20),amount:7425000}]})];
 return {orders,stmts,custs,sups:[normSupRec(sup)],supDef:sup.id,sales,slNoAuto:[],bills,billInfo:{name:'(예시) 이조데모',ceo:'홍길동',addr:'(예시) 공급자 주소',bank:'(예시) 은행',holder:'(예시) 이조데모',account:'000-000-000000'},
  receivables,contacts:[],bizRegs:[],shipFiles:[],wfFiles:[],xl:{},prices:[]};}
function dm6Enter(){if(dm6Sw)return;dm6Real=dm6Get();if(!dm6Demo)dm6Demo=dm6Build();
 dm6View={pv,stEd,blSel,blYm};dm6Set(dm6Demo);pv=null;stEd=null;blSel=null;blYm='';dm6Sw=true;dataVer++;}
function dm6Leave(){if(!dm6Sw)return;dm6Demo=dm6Get();dm6Set(dm6Real);dm6Real=null;dm6Sw=false;
 pv=dm6View.pv;stEd=dm6View.stEd;blSel=dm6View.blSel;blYm=dm6View.blYm;dm6View=null;dataVer++;
 if(typeof attClose==='function')try{attClose(false)}catch(e){}}
function dm6Sync(){if(dm6Want())dm6Enter();else dm6Leave();}
function dm6RealDo(fn){if(!dm6Sw)return fn();
 const demo=dm6Get(),v={pv,stEd,blSel,blYm};dm6Set(dm6Real);dm6Sw=false;pv=dm6View.pv;stEd=dm6View.stEd;blSel=dm6View.blSel;blYm=dm6View.blYm;
 try{return fn();}
 finally{dm6Real=dm6Get();dm6View={pv,stEd,blSel,blYm};dm6Set(demo);pv=v.pv;stEd=v.stEd;blSel=v.blSel;blYm=v.blYm;dm6Sw=true;}}
function dm6ToggleHTML(){return (demoOn()?'<span class="kpi-demo-badge">예시 데이터</span>':'')+'<label class="kpi-toggle'+(demoOn()?' on':'')+'"><input type="checkbox" '+(demoOn()?'checked':'')+' onchange="demoToggle(this.checked)"><span class="kpi-sw"></span><span>예시 데이터 보기</span></label>';}
function dm6Mk(){const s=document.createElement('span');s.className='dm-bar dm6-x';s.innerHTML=dm6ToggleHTML();return s;}
function dm6Sp(){const x=document.createElement('span');x.className='dm-sp dm6-x';return x;}
function dm6Bars(){
 if(page==='prod'){const f=document.querySelector('#pl_wrap .filters');
  if(f&&$('pl_wrap').style.display!=='none'){f.querySelectorAll('.dm6-x').forEach(e=>e.remove());const b=f.querySelector('#cp_btn');f.insertBefore(dm6Sp(),b);f.insertBefore(dm6Mk(),b);}
  else{const h=document.querySelector('#pd_wrap .card > div');if(h){h.querySelectorAll('.dm6-x').forEach(e=>e.remove());h.appendChild(dm6Mk());}}}
 if(page==='stmt'){const t=$('st_tabs');if(t){t.querySelectorAll('.dm6-x').forEach(e=>e.remove());if(!stEd){t.appendChild(dm6Sp());t.appendChild(dm6Mk());}}
  const ed=$('st_edit');if(stEd&&ed){const li=ed.querySelector('button[onclick="liOpen()"]');if(li)li.style.display=demoOn()?'none':'';
   const back=ed.querySelector('[data-back]');const host=back&&back.parentElement;if(host){host.querySelectorAll('.dm6-x').forEach(e=>e.remove());host.appendChild(dm6Mk());}}}
 if(page==='sales'){const t=$('sl_tabs');if(t){t.querySelectorAll('.dm6-x').forEach(e=>e.remove());if(t.style.display!=='none'){t.appendChild(dm6Sp());t.appendChild(dm6Mk());}}}}
(function(){
 const _render=render;render=function(){dm6Sync();const r=_render.apply(this,arguments);if(DM6_PAGES.includes(page))dm6Bars();return r;};
 if(typeof renderEditor==='function'){const _re=renderEditor;renderEditor=function(){dm6Sync();const r=_re.apply(this,arguments);if(page==='stmt')dm6Bars();return r;};}
 const _save=save;save=function(){return dm6RealDo(()=>_save.apply(this,arguments));};
 const _payload=payload;payload=function(){return dm6RealDo(()=>_payload.apply(this,arguments));};
 const _load=load;load=function(){return dm6RealDo(()=>_load.apply(this,arguments));};
 if(typeof snapBuild==='function'){const _sb=snapBuild;snapBuild=function(){return dm6RealDo(()=>_sb.apply(this,arguments));};}
 kpiGoOrder=function(id){if(kpiDemo){go('prod');if(id&&orders.some(o=>o.id===id))openDetail(id);return;}if(!id)return;go('prod');if(typeof openDetail==='function')openDetail(id);};
 kpiGoBill=function(key){if(kpiDemo){go('sales');slSetTab('bill');return;}if(!key)return;if(typeof blOpen==='function')blOpen(key);};
 kpiGoUnpaid=function(){go('sales');if(typeof slSetTab==='function')slSetTab('unpaid');};
 const allow=el=>{
  if(el.closest('.dsh'))return false;
  if(el.closest('.dm-bar,.kpi-toggle,.tabs .tab,[data-back]'))return true;
  if(el.closest('thead th'))return true;
  const inp=el.closest('input,select');
  if(inp&&(inp.tagName==='SELECT'||/^(text|search|)$/.test(inp.type))&&inp.closest('.filters'))return true;
  const b=el.closest('button,.pkx');
  if(b){const t=(b.textContent||'').trim();
   if(b.classList.contains('pkx')||/^◀/.test(t)||t==='닫기')return true;
   if(b.id==='blym_btn'||b.closest('#tfymp'))return true;
   return false;}
  if(el.closest('tr.r'))return true;
  return !el.closest('input,textarea,select,a,label,[contenteditable]');};
 const guard=e=>{if(!dm6Sw)return;const t=e.target;if(!(t instanceof Element))return;
  const inPage=t.closest('#p_prod,#p_sales,#p_stmt');const dlg=t.closest('dialog');
  if(!inPage&&!dlg)return;
  if(e.type==='mousedown'&&t.closest('.filters input,.filters select'))return;
  if(allow(t))return;
  e.preventDefault();e.stopImmediatePropagation();if(e.type==='click'||e.type==='change'||e.type==='dblclick')toast('예시 데이터에서는 저장하지 않아요');};
 ['click','input','change','blur','dblclick','paste','drop','mousedown','pointerdown'].forEach(t=>document.addEventListener(t,guard,true));
 // 데모 중 세 화면에서는 Ctrl+Z/Y(실행 취소·다시 실행)가 실제 데이터를 바꾸지 않게 막음
 window.addEventListener('keydown',e=>{if(!dm6Sw||!(e.ctrlKey||e.metaKey)||e.altKey)return;const k=String(e.key||'').toLowerCase();if(k==='z'||k==='y'){e.preventDefault();e.stopImmediatePropagation();}},true);
})();
