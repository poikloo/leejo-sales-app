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

// ===== 데모 모드: 예시 데이터가 없는 메뉴는 실제 데이터 대신 가림 화면 =====
const DEMO_READY=['dash','reqs','testrpt']; // 예시 데이터가 있는 메뉴 (나중에 여기에 추가)
const DEMO_LINKS=[['dash','대시보드'],['reqs','요청함'],['testrpt','TEST REPORT']];
const demoCovered=()=>demoOn()&&!DEMO_READY.includes(page);
function demoCoverApply(){const on=demoCovered();document.body.classList.toggle('dmcov',on);
 let el=$('dm_cover');
 if(!el){el=document.createElement('div');el.id='dm_cover';$('main').appendChild(el);}
 if(!on){el.style.display='none';return;}
 el.style.display='flex';
 el.innerHTML='<div class="dm-bar dm-cover-bar">'+demoBar()+'</div><div class="dm-cover-mid"><div class="dm-cover-t">예시 데이터 없음</div><div class="dm-cover-l">'
  +DEMO_LINKS.map(([p,l])=>'<button type="button" onclick="go(\''+p+'\')">'+l+'</button>').join('')+'</div></div>';
 document.querySelectorAll('dialog[open]').forEach(d=>{try{d.close();}catch(e){}});
 document.querySelectorAll('body > .wfpop, body > [data-pop]').forEach(p=>{p.remove();});
 const ae=document.activeElement;if(ae&&ae!==document.body&&ae.blur)ae.blur();}
(function(){
 const _sm=HTMLDialogElement.prototype.showModal;
 HTMLDialogElement.prototype.showModal=function(){if(demoCovered())return;return _sm.apply(this,arguments);};
 const _sh=HTMLDialogElement.prototype.show;
 HTMLDialogElement.prototype.show=function(){if(demoCovered())return;return _sh.apply(this,arguments);};
 if(typeof toast==='function'){const _t=toast;toast=function(m){if(demoOn()){if(demoCovered())return;const s=String(m??'');if(s.startsWith('PDF 저장: '))m='예시 PDF를 저장했어요';else if(!s.includes('예시')&&s!=='요약을 복사했어요'&&s!=='복사하지 못했어요')return;}return _t.call(this,m);};}
 const _r=render;render=function(){const r=_r.apply(this,arguments);demoCoverApply();return r;};
 const _g=go;go=function(){const r=_g.apply(this,arguments);demoCoverApply();return r;};
 const _k=kpiToggleDemo;kpiToggleDemo=function(){const r=_k.apply(this,arguments);demoCoverApply();return r;};
 // 가림 화면에서는 실제 데이터를 바꾸는 키 입력(입력·삭제·실행 취소 등) 차단, 데모 중에는 실행 취소/다시 실행 차단
 window.addEventListener('keydown',e=>{if(!demoOn())return;const k=String(e.key||'').toLowerCase(),cz=(e.ctrlKey||e.metaKey)&&!e.altKey&&(k==='z'||k==='y');
  if(cz||demoCovered()&&!['escape','tab','arrowup','arrowdown','arrowleft','arrowright','control','shift','alt','meta'].includes(k)){e.preventDefault();e.stopImmediatePropagation();}},true);
 demoCoverApply();
})();
