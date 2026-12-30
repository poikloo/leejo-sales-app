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
 const ids=new Set(Object.keys(bills).filter(k=>!drop.has(k)&&!crIs(bills[k].client,t)));
 OB.forEach(b=>{const n=crNewId(b,f,t);if(n!==b.id&&ids.has(n))P.blocked.push(`${blYmTxt(b.ym)}: 청구서 id가 겹칩니다`);ids.add(n)});
 // 거래처 · 업무 노트: 새 이름 항목이 이미 있으면 확인
 if(C['거래처(거래명세서)']&&custs.some(c=>crIs(c.name,t)))P.conflicts.push(`거래처(거래명세서)에 '${t}'이(가) 이미 있어 같은 이름 거래처가 둘 이상 됩니다`);
 if(C['사업자등록증']&&bizRegs.some(x=>crIs(x.company,t)))P.conflicts.push(`사업자등록증이 '${f}'와 '${t}' 양쪽에 있습니다`);
 if(wnNotes.some(x=>crIs(x.name,f))&&wnNotes.some(x=>crIs(x.name,t)))P.conflicts.push(`업무 노트에 '${f}'와 '${t}' 항목이 모두 있습니다`);
 // 미리 적용해 보고: 없어지는 중복 미청구 청구서 · 다시 보이는 제외
 const S=crSnap(),before=crViews(),exB=crExcl();
 try{crDo(f,t,drop);const after=crViews();
  P.dup=before.filter(v=>v.client===t&&v.status!=='done'&&!v.empty&&!after.some(a=>a.key===v.key&&a.sig===v.sig)).length;
  const exA=crExclN(t);P.exclHidden=Math.max(0,exA-exB);
 }finally{crRestore(S)}
 P.drop=[...drop];return P}
const crViews=()=>blAllMonths().flatMap(ym=>blMonth(ym).map(v=>({key:v.key,ym,client:crT(v.client),status:v.status,empty:v.empty,sig:v.status+'|'+v.T.tot+'|'+v.lines.map(l=>l.orderNo+':'+l.qty+':'+l.price).join(',')+'|'+v.excl.length})));
const crExcl=()=>blAllMonths().reduce((a,ym)=>a+blExclList(ym,'').length,0);
function crExclN(){return crExcl()}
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
let crCur=null;
function crOpen(){if(typeof demoOn==='function'&&demoOn())return toast('예시 데이터에서는 저장하지 않아요');
 $('dt').textContent='거래처명 일괄 변경';
 $('dbody').innerHTML=`<div style="display:grid;grid-template-columns:90px 1fr;gap:8px;align-items:center;min-width:520px"><label>이전 이름</label><input id="cr_from" list="cr_names"><label>새 이름</label><input id="cr_to" list="cr_names"></div><datalist id="cr_names">${[...new Set([...orders.map(o=>o.client),...sales.map(x=>x.client),...Object.values(bills).map(b=>b.client)].map(crT).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko')).map(c=>`<option value="${esc(c)}">`).join('')}</datalist><div id="cr_pv" style="margin-top:10px"></div><label id="cr_cfw" style="display:none;margin-top:8px;gap:6px;align-items:center"><input type="checkbox" id="cr_cf" onchange="crBtn()"> 위 내용을 확인했습니다</label>`;
 $('dfoot').innerHTML=`<button class="p" id="cr_ok" onclick="crOk()" disabled style="margin-right:auto">확인</button><button onclick="dlg.close()">취소</button>`;
 ['cr_from','cr_to'].forEach(id=>$(id).oninput=crPrev);crCur=null;if(!dlg.open)dlg.showModal();$('cr_from').focus()}
function crPrev(){const P=crPlan($('cr_from').value,$('cr_to').value);crCur=P;const rows=Object.entries(P.counts).filter(([,n])=>n);
 $('cr_pv').innerHTML=!$('cr_from').value.trim()||!$('cr_to').value.trim()?'':`${rows.length?`<table class="blt"><thead><tr><th>구분</th><th class="r">건수</th></tr></thead><tbody>${rows.map(([k,n])=>`<tr><td>${esc(k)}</td><td class="r">${n}</td></tr>`).join('')}${P.dup?`<tr><td>없어지는 중복 미청구 청구서</td><td class="r">${P.dup}</td></tr>`:''}${P.exclHidden?`<tr><td>다시 보이는 제외 줄</td><td class="r">${P.exclHidden}</td></tr>`:''}</tbody></table>`:''}
 ${P.blocked.map(m=>`<div class="warn">⛔ ${esc(m)}</div>`).join('')}${P.conflicts.map(m=>`<div class="warn">⚠ ${esc(m)}</div>`).join('')}`;
 $('cr_cfw').style.display=P.conflicts.length&&!P.blocked.length?'flex':'none';$('cr_cf').checked=false;crBtn()}
function crBtn(){const P=crCur,b=$('cr_ok');if(!b)return;b.disabled=!P||!!P.blocked.length||!P.total||(P.conflicts.length&&!$('cr_cf').checked)}
function crOk(){const P=crCur;if(!P)return;const r=crApply(P.from,P.to,$('cr_cf').checked);if(!r.ok){crPrev();return toast(r.msg)}dlg.close();toast(`'${P.from}' → '${P.to}' ${P.total}건을 바꿨어요`)}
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
