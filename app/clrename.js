// ===== 거래처명 일괄 변경 (거래처 정보 · 요청함 customer.rename) =====
// 앞뒤 공백만 지운 정확한 이름으로 비교(부분 일치 없음). 청구서 id('월|거래처', '월|거래처#…')도 함께 바꿈.
// 같은 달 새 이름 청구서가 저장돼 있으면: 사용자가 넣은 내용(청구완료·입금·수동 줄·수정·제외·메모 등)이 없을 때만 지움, 있으면 막음.
const crT=s=>String(s??'').trim();
const crIs=(v,f)=>crT(v)===f;
const crStores=()=>({orders,sales,bills,stmts,custs,contacts,bizRegs,receivables,owReqs,docs,wnNotes,wnTasks,invoices});
function crSnap(){const o={};for(const [k,v] of Object.entries(crStores()))o[k]=JSON.parse(JSON.stringify(v));return o}
function crRestore(s){const S=crStores();for(const k in s){const v=S[k],c=JSON.parse(JSON.stringify(s[k]));if(Array.isArray(v))v.splice(0,v.length,...c);else{Object.keys(v).forEach(x=>delete v[x]);Object.assign(v,c)}}}
const crBillUser=b=>!!(b.locked||(b.pays&&b.pays.length)||b.memo||b.label||b.issue||b.manual||b.auto===false||(b.ships||[]).length||(b.xm||[]).length||(b.lines||[]).some(l=>l.src==='manual'||l.edited||l.removed||l.excl)||(b.dest&&crT(b.dest)!==crT(b.client)));
function crNewId(b,f,t){const P=blKey(b.ym,b.client);if(b.id===P)return blKey(b.ym,t);if(b.id.startsWith(P+'#'))return blKey(b.ym,t)+b.id.slice(P.length);return b.id}
// 계획: 바꾸지 않고 건수·충돌만 계산
function crPlan(from,to){const f=crT(from),t=crT(to),P={from:f,to:t,counts:{},conflicts:[],blocked:[],dup:0,exclHidden:0,total:0};
 if(!f||!t){P.blocked.push('이전 이름과 새 이름을 모두 입력하세요');return P}
 if(f===t){P.blocked.push('이전 이름과 새 이름이 같습니다');return P}
 const C=P.counts;
 C['생산 관리 오더']=orders.filter(o=>crIs(o.client,f)).length;
 C['매출']=sales.filter(x=>crIs(x.client,f)).length;
 const OB=Object.values(bills).filter(b=>crIs(b.client,f));C['청구서']=OB.length;
 C['거래명세서']=stmts.filter(s=>s.cust&&crIs(s.cust.name,f)).length;
 C['거래처(거래명세서)']=custs.filter(c=>crIs(c.name,f)).length;
 C['거래처 정보(명함)']=contacts.filter(c=>crIs(c.company,f)).length;
 C['사업자등록증']=bizRegs.filter(x=>crIs(x.company,f)).length;
 C['미수금']=receivables.filter(x=>crIs(x.client,f)).length;
 C['외주 작업의뢰서']=owReqs.filter(x=>crIs(x.origin,f)).length;
 C['서류']=docs.filter(x=>crIs(x.client,f)).length;
 C['업무 노트']=wnNotes.filter(x=>crIs(x.name,f)).length+wnTasks.filter(x=>crIs(x.co,f)).length;
 C['대시보드 계산서 건수']=Object.values(invoices).reduce((a,l)=>a+(l||[]).filter(x=>crIs(x.client,f)).length,0);
 P.total=Object.values(C).reduce((a,b)=>a+b,0);
 if(!P.total){P.blocked.push(`'${f}' 이름의 자료가 없습니다`);return P}
 // 청구서: 같은 달 새 이름 저장 청구서
 const drop=new Set();
 [...new Set(OB.map(b=>b.ym))].forEach(ym=>{const NB=Object.values(bills).filter(b=>b.ym===ym&&crIs(b.client,t));if(!NB.length)return;
  const u=NB.filter(crBillUser);
  if(u.length)P.blocked.push(`${blYmTxt(ym)}: '${t}' 청구서에 입력한 내용(청구완료·입금·수동 줄·메모 등)이 있어 합칠 수 없습니다`);
  else{NB.forEach(b=>drop.add(b.id));P.conflicts.push(`${blYmTxt(ym)}: 내용 없는 '${t}' 청구서 ${NB.length}장을 지우고 '${f}' 청구서를 옮깁니다`)}});
 let collision=false;const ids=new Set(Object.keys(bills).filter(k=>!drop.has(k)&&!crIs(bills[k].client,t)));
 OB.forEach(b=>{const n=crNewId(b,f,t);if(n!==b.id&&ids.has(n)){collision=true;P.blocked.push(`${blYmTxt(b.ym)}: 청구서 id가 겹칩니다`);}ids.add(n)});
 // 거래처 · 업무 노트: 새 이름 항목이 이미 있으면 확인
 if(C['거래처(거래명세서)']&&custs.some(c=>crIs(c.name,t)))P.conflicts.push(`거래처(거래명세서)에 '${t}'이(가) 이미 있어 같은 이름 거래처가 둘 이상 됩니다`);
 if(C['사업자등록증']&&bizRegs.some(x=>crIs(x.company,t)))P.conflicts.push(`사업자등록증이 '${f}'와 '${t}' 양쪽에 있습니다`);
 if(wnNotes.some(x=>crIs(x.name,f))&&wnNotes.some(x=>crIs(x.name,t)))P.conflicts.push(`업무 노트에 '${f}'와 '${t}' 항목이 모두 있습니다`);
 // 미리 적용해 보고: 없어지는 중복 미청구 청구서 · 다시 보이는 제외
 const names=crFull(f,t,collision)?null:new Set([blNk(f),blNk(t)]);
 const undo=crJournal(f),prevPC=blPC;
 try{
  const before=crBefore(names);
  crDo(f,t,drop);
  const after=crSide(names);
  const AM=new Map();after.views.forEach(a=>{let s=AM.get(a.key);if(!s){s=new Set();AM.set(a.key,s)}s.add(a.sig)});
  P.dup=before.views.filter(v=>v.client===t&&v.status!=='done'&&!v.empty&&!(AM.has(v.key)&&AM.get(v.key).has(v.sig))).length;
  P.exclHidden=Math.max(0,after.excl-before.excl);
 }finally{blPC=prevPC;undo()}
 P.drop=[...drop];return P}
const crSig=v=>({key:v.key,ym:v.ym,client:crT(v.client),status:v.status,empty:v.empty,sig:v.status+'|'+v.T.tot+'|'+v.lines.map(l=>l.orderNo+':'+l.qty+':'+l.price).join(',')+'|'+v.excl.length});
// 일반적인 청구서 id가 아니거나 다른 거래처와 겹치면 전체를 계산
function crFull(f,t,collision){if(collision)return true;const names=new Set([blNk(f),blNk(t)]);
 const clients=new Set([f,t]);
 orders.forEach(o=>{if(o.client)clients.add(String(o.client))});sales.forEach(x=>{if(x.client)clients.add(String(x.client))});
 Object.values(bills).forEach(b=>clients.add(String(b.client??'')));
 const rel=c=>names.has(blNk(c));
 for(const [k,b] of Object.entries(bills)){const q=blKey(b.ym,b.client);if(k!==b.id||(b.id!==q&&!String(b.id).startsWith(q+'#')))return true;
  const rest=k.slice(8);if(rest!==String(b.client)&&clients.has(rest)&&(rel(rest)||rel(b.client)))return true;
  if(rest.endsWith('#auto')){const c=rest.slice(0,-5);if(c!==String(b.client)&&clients.has(c)&&(rel(c)||rel(b.client)))return true}}
 for(const c of clients)if(c.endsWith('#auto')&&(rel(c)||rel(c.slice(0,-5))))return true;
 return false}
function crScopeMonths(names){const all=blAllMonths();if(!names)return all;const S=new Set(),yes=c=>names.has(blNk(c));
 Object.values(bills).forEach(b=>{if(yes(b.client)){S.add(b.ym);(b.xm||[]).forEach(x=>S.add(x.ym))}});
 orders.forEach(o=>{if(!yes(o.client))return;if(o.date)S.add(o.date.slice(0,7));o.procs.forEach(p=>p.ships.forEach(x=>blDate(x.date)&&S.add(x.date.slice(0,7))));(o.dlv||[]).forEach(x=>blDate(x.date)&&S.add(x.date.slice(0,7)))});
 let OI=null;
 sales.forEach(x=>{if(!yes(x.client))return;if(blDate(x.date))S.add(x.date.slice(0,7));else if(x.orderNo){if(!OI){OI=new Map();orders.forEach(o=>{const k=blNk(o.no);if(!OI.has(k))OI.set(k,[]);OI.get(k).push(o)})}(OI.get(blNk(x.orderNo))||[]).forEach(o=>{const m=blSlYm(x,o);if(m)S.add(m)})}});
 return all.filter(m=>S.has(m))}
function crSide(names){const prev=blPC;blPC=blPCNew(names);const G=new Map(),views=[];let excl=0;
 try{for(const ym of crScopeMonths(names))for(const v of blMonthAll(ym)){const g=blNk(v.client);let C=G.get(g);if(!C){C={views:[],excl:0};G.set(g,C)}
   C.excl+=v.excl.length;excl+=v.excl.length;if(!v.allExcl){const x=crSig(v);views.push(x);C.views.push(x)}}}
 finally{blPC=prev}
 return {views,excl,groups:G}}
// 미리보기 창이 열려 있는 동안 변경 전 결과를 거래처별로 보관. 실제 적용은 새로 계산
let crBase=null,crFresh=false;
function crBefore(names){
 if(!names||crFresh||!crLive())return crSide(names);
 const fp=JSON.stringify([orders,sales,bills]);
 if(!crBase||crBase.fp!==fp)crBase={fp,groups:new Map()};
 const miss=new Set([...names].filter(n=>!crBase.groups.has(n)));
 if(miss.size){const R=crSide(miss);miss.forEach(n=>crBase.groups.set(n,R.groups.get(n)||{views:[],excl:0}))}
 const views=[];let excl=0;names.forEach(n=>{const C=crBase.groups.get(n);for(const v of C.views)views.push(v);excl+=C.excl});
 return {views,excl}}
// 미리보기에서 바뀌는 필드만 기억했다가 원래대로 되돌림
function crJournal(f){const J=[];const keep=(o,k)=>J.push([o,k,Object.prototype.hasOwnProperty.call(o,k),o[k]]);
 const scan=(a,k)=>(a||[]).forEach(o=>{if(o&&crIs(o[k],f))keep(o,k)});
 [orders,sales,receivables,docs,Object.values(bills)].forEach(a=>scan(a,'client'));
 Object.values(bills).forEach(b=>{if(crIs(b.client,f)){keep(b,'id');if(crIs(b.dest,f))keep(b,'dest')}
  if(b.locked&&b.frozen)(b.frozen.lines||[]).forEach(l=>{if(!l.c)keep(l,'c')})});
 stmts.forEach(s=>{if(s.cust&&crIs(s.cust.name,f))keep(s.cust,'name')});
 scan(custs,'name');scan(contacts,'company');bizRegs.forEach(x=>{if(crIs(x.company,f)){keep(x,'company');keep(x,'key')}});
 scan(owReqs,'origin');scan(wnNotes,'name');scan(wnTasks,'co');Object.values(invoices).forEach(l=>scan(l||[],'client'));
 const B=bills,BE=Object.entries(bills);
 return ()=>{for(let i=J.length-1;i>=0;i--){const [o,k,has,v]=J[i];if(has)o[k]=v;else delete o[k]}
  Object.keys(B).forEach(k=>delete B[k]);BE.forEach(([k,v])=>{B[k]=v});bills=B}}
function crDo(f,t,drop){drop=drop||new Set();
 orders.forEach(o=>{if(crIs(o.client,f))o.client=t});
 sales.forEach(x=>{if(crIs(x.client,f))x.client=t});
 drop.forEach(k=>delete bills[k]);
 const NB={};Object.values(bills).forEach(b=>{if(crIs(b.client,f)){const n=crNewId(b,f,t);b.client=t;if(crIs(b.dest,f))b.dest=t;b.id=n}NB[b.id]=b});bills=NB;
 stmts.forEach(s=>{if(s.cust&&crIs(s.cust.name,f))s.cust.name=t});
 custs.forEach(c=>{if(crIs(c.name,f))c.name=t});
 contacts.forEach(c=>{if(crIs(c.company,f))c.company=t});
 bizRegs.forEach(x=>{if(crIs(x.company,f)){x.company=t;x.key=brKey(t)}});
 receivables.forEach(x=>{if(crIs(x.client,f))x.client=t});
 owReqs.forEach(x=>{if(crIs(x.origin,f))x.origin=t});
 docs.forEach(x=>{if(crIs(x.client,f))x.client=t});
 wnNotes.forEach(x=>{if(crIs(x.name,f))x.name=t});
 wnTasks.forEach(x=>{if(crIs(x.co,f))x.co=t});
 Object.values(invoices).forEach(l=>(l||[]).forEach(x=>{if(crIs(x.client,f))x.client=t}));}
function crApply(from,to,confirmed){if(typeof demoOn==='function'&&demoOn())return {ok:false,msg:'예시 데이터에서는 저장하지 않아요'};
 const P=crPlan(from,to);if(P.blocked.length)return {ok:false,msg:P.blocked[0],P};
 if(P.conflicts.length&&!confirmed)return {ok:false,msg:'확인이 필요한 항목이 있습니다',P};
 crDo(P.from,P.to,new Set(P.drop));save();render();return {ok:true,P}}
// ---- 화면 ----
let crCur=null,crTimer=null,crPending=false,crComp=false,crDlg=null,crSeen=['',''];
function crLive(){return !!crDlg&&dlg.open&&$('cr_from')===crDlg&&crDlg.isConnected}
function crClearTimer(){if(crTimer!==null){clearTimeout(crTimer);crTimer=null}}
function crClose(){crHTML='';crClearTimer();crCur=null;crPending=false;crComp=false;crDlg=null;crBase=null;crSeen=['','']}
dlg.addEventListener('close',()=>{if(!dlg.open)crClose()});
new MutationObserver(()=>{if(crDlg&&!crLive())crClose()}).observe(dlg,{attributes:true,attributeFilter:['open'],childList:true});
new MutationObserver(()=>{if(crDlg&&!crLive())crClose()}).observe($('dbody'),{childList:true});
function crOpen(){if(typeof demoOn==='function'&&demoOn())return toast('예시 데이터에서는 저장하지 않아요');
 crClose();
 $('dt').textContent='거래처명 일괄 변경';
 $('dbody').innerHTML=`<div style="display:grid;grid-template-columns:90px 1fr;gap:8px;align-items:center;min-width:520px"><label>이전 이름</label><input id="cr_from" list="cr_names"><label>새 이름</label><input id="cr_to" list="cr_names"></div><datalist id="cr_names">${[...new Set([...orders.map(o=>o.client),...sales.map(x=>x.client),...Object.values(bills).map(b=>b.client)].map(crT).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko')).map(c=>`<option value="${esc(c)}">`).join('')}</datalist><div id="cr_pv" style="margin-top:10px"></div><label id="cr_cfw" style="display:none;margin-top:8px;gap:6px;align-items:center"><input type="checkbox" id="cr_cf" onchange="crBtn()"> 위 내용을 확인했습니다</label>`;
 $('dfoot').innerHTML=`<button class="p" id="cr_ok" onclick="crOk()" disabled style="margin-right:auto">확인</button><button onclick="crClose();dlg.close()">취소</button>`;
 crDlg=$('cr_from');
 ['cr_from','cr_to'].forEach(id=>{const el=$(id);el.oninput=crInput;el.onchange=crInput;
  el.addEventListener('compositionstart',()=>{if(!crLive())return;crComp=true;crClearTimer();crPending=true;crBtn()});
  el.addEventListener('compositionend',e=>{if(!crLive())return;crComp=false;crInput(e)});});
 if(!dlg.open)dlg.showModal();$('cr_from').focus()}
let crHTML='';
function crSchedule(){crClearTimer();crPending=true;if($('cr_cfw'))$('cr_cfw').style.display='none';crBtn();
 const session=crDlg;if(crComp||!crLive())return;
 crTimer=setTimeout(()=>{crTimer=null;if(!crLive()||crDlg!==session||crComp)return;
  const f=crT($('cr_from').value),t=crT($('cr_to').value);
  if(crCur&&crCur.from===f&&crCur.to===t){crPending=false;crShow(crCur);return}
  crPrev()},400)}
function crInput(e){if(!crLive())return;
 const f=$('cr_from').value,t=$('cr_to').value,changed=f!==crSeen[0]||t!==crSeen[1];
 crSeen=[f,t];
 if(changed){$('cr_cf').checked=false;$('cr_pv').innerHTML='';$('cr_cfw').style.display='none';crPending=true}
 if(e&&e.type!=='compositionend'&&e.isComposing)crComp=true;
 if(crComp){crClearTimer();crPending=true;crBtn();return}
 if(crCur&&crCur.from===crT(f)&&crCur.to===crT(t)){
   if(crPending){crClearTimer();crPending=false;crShow(crCur)}
   crBtn();return}
 if(!changed&&crTimer!==null){crBtn();return}
 crSchedule()}
function crPrev(){if(!crLive())return;crClearTimer();crCur=crPlan($('cr_from').value,$('cr_to').value);crPending=false;
 crSeen=[$('cr_from').value,$('cr_to').value];const P=crCur,rows=Object.entries(P.counts).filter(([,n])=>n);
 crHTML=!P.from||!P.to?'':`${rows.length?`<table class="blt"><thead><tr><th>구분</th><th class="r">건수</th></tr></thead><tbody>${rows.map(([k,n])=>`<tr><td>${esc(k)}</td><td class="r">${n}</td></tr>`).join('')}${P.dup?`<tr><td>없어지는 중복 미청구 청구서</td><td class="r">${P.dup}</td></tr>`:''}${P.exclHidden?`<tr><td>다시 보이는 제외 줄</td><td class="r">${P.exclHidden}</td></tr>`:''}</tbody></table>`:''}
 ${P.blocked.map(m=>`<div class="warn">⛔ ${esc(m)}</div>`).join('')}${P.conflicts.map(m=>`<div class="warn">⚠ ${esc(m)}</div>`).join('')}`;
 $('cr_cf').checked=false;crShow(P)}
function crShow(P){$('cr_pv').innerHTML=crHTML;$('cr_cfw').style.display=P.conflicts.length&&!P.blocked.length?'flex':'none';crBtn()}
function crMatch(){return !!crCur&&crLive()&&!crPending&&!crComp&&crCur.from===crT($('cr_from').value)&&crCur.to===crT($('cr_to').value)}
function crBtn(){const P=crCur,b=$('cr_ok');if(!b)return;b.disabled=!crMatch()||!!P.blocked.length||!P.total||!!(P.conflicts.length&&!$('cr_cf').checked)}
function crOk(){if(!crLive()||crComp||crPending)return;
 const f=crT($('cr_from').value),t=crT($('cr_to').value),P=crCur;
 if(!P)return;
 if(P.from!==f||P.to!==t){crCur=null;$('cr_cf').checked=false;$('cr_pv').innerHTML='';crSeen=[$('cr_from').value,$('cr_to').value];crSchedule();return}
 const confirmed=$('cr_cf').checked;
 crFresh=true;let r;try{r=crApply(f,t,confirmed)}finally{crFresh=false}
 if(!r.ok){if(crLive()){crCur=null;$('cr_cf').checked=false;$('cr_pv').innerHTML='';crSchedule()}return toast(r.msg)}
 crClose();dlg.close();toast("'"+P.from+"' → '"+P.to+"' "+P.total+"건을 바꿨어요")}
// ---- 요청함: customer.rename {from, to} — 확인이 필요한 충돌은 요청으로 승인할 수 없음(앱 화면에서 확인) ----
Object.assign(RQ_T,{'customer.rename':'거래처명 일괄 변경'});
Object.assign(RQ_KEYS,{'customer.rename':['from','to']});
RQ_H['customer.rename']=(a,it)=>{
 if(typeof a.from!=='string'||!crT(a.from))it.errors.push('from(이전 거래처명)이 없습니다');
 if(typeof a.to!=='string'||!crT(a.to))it.errors.push('to(새 거래처명)이 없습니다');
 if(it.errors.length)return;
 const P=crPlan(a.from,a.to);it.summary=`'${P.from}' → '${P.to}' 거래처명을 ${P.total}건 바꿉니다`;
 it.diff=Object.entries(P.counts).filter(([,n])=>n).map(([k,n])=>[k,'',String(n)]);
 if(P.dup)it.diff.push(['없어지는 중복 미청구 청구서','',String(P.dup)]);
 if(P.exclHidden)it.diff.push(['다시 보이는 제외 줄','',String(P.exclHidden)]);
 P.blocked.forEach(m=>it.errors.push(m));
 P.conflicts.forEach(m=>it.errors.push(m+' — 요청으로는 확인할 수 없습니다. 거래처 정보 › 거래처명 일괄 변경에서 확인 후 적용하세요'));
 if(it.errors.length)return;crDo(P.from,P.to,new Set(P.drop))};
