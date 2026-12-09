// ===== 매출 / 청구서 › 미수금 (탭): 청구서에서 받을 돈(미수) + 직접 적은 예전 미수금을 한 목록에서 입금까지 관리 =====
// 자동: 청구완료(잠금) 청구서 = 청구 금액(고정본 합계) — 매출 관리 행은 이미 청구서 줄로 들어오므로 따로 세지 않음 (이중 집계 없음). [작성중 포함]을 켜면 아직 잠그지 않은 청구서도 보임
// 데이터: 청구서 입금 = 그 청구서(bills[].pays, 없으면 키 없음) · 직접 미수금 = data.json receivables[] {id,client,date,item,qty,unit,total,memo,pays[],created}
// pays[] = {id,date,amount,memo} — 입금 여러 번(부분입금) 가능, 입금액 합계가 청구금액 이상이면 입금완료. 예전 data.json은 그대로 열림 (키 없으면 빈 목록)
let receivables=[],ubTab='bill',ubF={k:'',cl:'',st:'open',from:'',to:'',by:'inv',wip:false},ubDraft=null,ubEd=null;
const UB_ST={open:'미수 전체',none:'미입금',part:'부분입금',done:'입금완료',all:'전체'};
const ubNum=v=>{const n=+String(v==null?'':v).replace(/[,\s원]/g,'');return isFinite(n)?(n<0?-Math.round(-n):Math.round(n)):0};
const ubDt=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s:'';
const ubWon=n=>(Math.round(+n||0)).toLocaleString('ko-KR');
// 입금일 기본값: 청구일(발생일)+1개월 (월말·윤년은 그 달 말일로 맞춤). 날짜 없으면 오늘
function ubAddMonth(s){const t=ubDt(s);if(!t)return ymd(new Date());const [y,m,day]=t.split('-').map(Number),ty=m===12?y+1:y,tm=m===12?1:m+1,last=new Date(ty,tm,0).getDate();return `${ty}-${String(tm).padStart(2,'0')}-${String(Math.min(day,last)).padStart(2,'0')}`}
function ubDefPayDate(r,pays){const ps=pays||(r&&r.pays)||[];for(let i=ps.length-1;i>=0;i--){const d=ubDt(ps[i].date);if(d)return d}return ubAddMonth(r&&r.date)}
// 거래처 정렬: (주)·㈜·주식회사 접두어는 빼고 가나다
function ubClKey(s){return String(s||'').replace(/^\s*(?:주식회사|㈜|\(\s*주\s*\))\s*/,'').trim()}
const ubCmpClient=(a,b)=>ubClKey(a).localeCompare(ubClKey(b),'ko')||String(a||'').localeCompare(String(b||''),'ko');
const UB_SK=[['date:-1','최신순'],['date:1','오래된순'],['client:1','거래처순'],['bal:-1','미수잔액순']];
function ubSortGet(){const s=typeof listSort!=='undefined'&&listSort&&listSort.unpaid,ok=s&&['date','client','bal'].includes(s.k);return ok?{k:s.k,d:s.d===-1?-1:1}:{k:'date',d:-1}}
function ubSortVal(){const s=ubSortGet(),v=s.k+':'+s.d;return UB_SK.some(([k])=>k===v)?v:(s.k==='client'?'client:1':s.k==='bal'?'bal:-1':'date:-1')}
function ubSortPick(v){const [k,d]=String(v||'date:-1').split(':');listSort.unpaid={k:['date','client','bal'].includes(k)?k:'date',d:+d===1?1:-1};save();if($('ubsrt'))$('ubsrt').value=ubSortVal();ubBody()}
function ubSortHead(k){if(k==='client')return ubSortPick('client:1');if(k==='bal')return ubSortPick('bal:-1');const s=ubSortGet();ubSortPick('date:'+(s.k==='date'&&s.d===-1?1:-1))}
function ubApplySort(L){const {k,d}=ubSortGet();return L.slice().sort((a,b)=>{let c=0;
 if(k==='client')c=ubCmpClient(a.client,b.client);
 else if(k==='bal')c=(+a.bal||0)-(+b.bal||0);
 else{const da=a.date||'',db=b.date||'';if(!da!==!db)return da?-1:1;c=da.localeCompare(db)}
 if(c)return k==='client'?c:c*d;
 if(k==='client')return String(b.date||'').localeCompare(String(a.date||''));
 c=ubCmpClient(a.client,b.client);if(c)return c;
 return String(b.date||'').localeCompare(String(a.date||''))||String(a.id||'').localeCompare(String(b.id||''))})}
function ubNormPay(p){p=p&&typeof p==='object'?p:{};return {id:String(p.id||uid()),date:ubDt(p.date),amount:ubNum(p.amount),memo:String(p.memo||'')}}
const ubPayList=a=>(Array.isArray(a)?a:[]).map(ubNormPay).filter(p=>p.amount!==0);
const ubPaysNeedId=a=>(Array.isArray(a)?a:[]).some(p=>p&&typeof p==='object'&&!p.id);
function ubQtyN(v){if(v==null||String(v).trim()==='')return '';const n=+String(v).replace(/[,\s]/g,'');return isFinite(n)?n:''}
const ubQtyTxt=r=>{const q=r&&r.qty!=null&&r.qty!==''?((typeof r.qty==='number')?r.qty.toLocaleString('ko-KR'):String(r.qty)):'',u=r&&r.unit?String(r.unit):'';return [q,u].filter(Boolean).join(' ')}
const ubPayDate=p=>p&&p.date?p.date:'날짜 미상';
function ubNormRcv(x){x=x&&typeof x==='object'?x:{};return {id:String(x.id||uid()),client:String(x.client||'').trim(),date:ubDt(x.date),item:String(x.item||''),qty:ubQtyN(x.qty),unit:String(x.unit||'').trim(),total:ubNum(x.total),memo:String(x.memo||''),pays:ubPayList(x.pays),created:String(x.created||'')}}
function ubLoad(r){const raw=r&&!Array.isArray(r)&&Array.isArray(r.receivables)?r.receivables:[];const mig=raw.some(x=>x&&ubPaysNeedId(x.pays));receivables=raw.map(ubNormRcv);if(mig)setTimeout(save,0)}
const ubPayload=()=>({receivables});
function ubImport(raw){if(raw&&!Array.isArray(raw)&&Array.isArray(raw.receivables))ubLoad(raw)}
function ubSnap(){const today=ymd(new Date());return receivables.map(x=>{const r=ubFin({...x},today);return {id:r.id,client:r.client,date:r.date,item:r.item,qty:r.qty===''||r.qty==null?null:r.qty,unit:r.unit||'',total:r.total,paid:r.paid,balance:r.bal,status:r.st==='none'?'미입금':r.st==='part'?'부분입금':'입금완료',memo:r.memo||'',pays:(r.pays||[]).map(p=>({id:p.id||'',date:p.date||'',amount:p.amount,memo:p.memo||''})),created:r.created||'',search:snapS([r.client,r.date,r.item,r.qty,r.unit,r.memo])}})}
// ---- 목록 만들기 ----
function ubDays(from,to){if(!from)return null;const a=from.split('-').map(Number),b=to.split('-').map(Number);return Math.round((Date.UTC(b[0],b[1]-1,b[2])-Date.UTC(a[0],a[1]-1,a[2]))/864e5)}
function ubFin(r,today){r.paid=(r.pays||[]).reduce((s,p)=>s+p.amount,0);r.bal=Math.max(0,r.total-r.paid);r.st=r.paid<=0?'none':r.paid<r.total?'part':'done';
 const d=r.bal>0?ubDays(r.date,today):null;r.days=d!=null&&d>=0?d:null;return r}
function ubBillRow(b,lines,wip,today){const L=(lines||[]).filter(l=>l&&!l.removed),tot=L.reduce((s,l)=>s+((l.c&&l.c.tot!=null?+l.c.tot:blCalc(l).tot)||0),0);if(tot<=0)return null;
 const it=(L.find(l=>l.item)||{}).item||'',[y,m]=b.ym.split('-').map(Number),date=b.issue||ymd(new Date(y,m,0));
 return ubFin({kind:'bill',id:b.id,key:b.id,client:b.client,date,ym:b.ym,item:(it||'청구서')+(L.length>1?` 외 ${L.length-1}건`:''),total:tot,memo:b.memo||'',pays:b.pays||[],wip:!!wip},today)}
function ubRows(wip){const today=ymd(new Date()),R=[],seen=new Set();
 Object.values(bills).forEach(b=>{if(!(b.locked&&b.frozen))return;const r=ubBillRow(b,b.frozen.lines,false,today);if(r){R.push(r);seen.add(b.id)}});
 if(wip)blAllMonths().forEach(ym=>blMonthAll(ym).forEach(v=>{if(v.b.locked||seen.has(v.key)||v.allExcl)return;const b={...v.b,id:v.key,ym:v.ym,client:v.client,pays:(bills[v.key]&&bills[v.key].pays)||[]},r=ubBillRow(b,v.lines,true,today);if(r){R.push(r);seen.add(v.key)}}));
 receivables.forEach(x=>R.push(ubFin({kind:'man',id:x.id,client:x.client,date:x.date,ym:x.date.slice(0,7),item:x.item,qty:x.qty,unit:x.unit,total:x.total,memo:x.memo,pays:x.pays},today)));
 return R}
function ubMatch(r,f){if(f.cl&&r.client!==f.cl)return false;
 if(f.st==='open'){if(r.st==='done')return false}else if(f.st!=='all'&&r.st!==f.st)return false;
 if(f.from&&(!r.date||r.date<f.from))return false;if(f.to&&(!r.date||r.date>f.to))return false;
 const q=String(f.k||'').trim().toLowerCase().split(/\s+/).filter(Boolean);if(!q.length)return true;
 const h=[r.client,r.item,r.date,r.ym,r.ym.replace('-','.'),r.memo,r.qty,r.unit,ubQtyTxt(r)].join(' ').toLowerCase();return q.every(w=>h.includes(w))}
function ubList(){const all=ubRows(ubF.wip);return {all,L:ubApplySort(all.filter(r=>ubMatch(r,ubF)))}}
const ubSum=L=>L.reduce((a,r)=>({n:a.n+1,total:a.total+r.total,paid:a.paid+r.paid,bal:a.bal+r.bal}),{n:0,total:0,paid:0,bal:0});
function ubByClient(L){const m=new Map();L.forEach(r=>{let c=m.get(r.client);if(!c)m.set(r.client,c={client:r.client,n:0,total:0,paid:0,bal:0,days:null,date:''});c.n++;c.total+=r.total;c.paid+=r.paid;c.bal+=r.bal;if(r.days!=null&&(c.days==null||r.days>c.days))c.days=r.days;if(r.date&&(!c.date||r.date>c.date))c.date=r.date});
 return ubApplySort([...m.values()])}
// ---- 탭 ----
function ubSetTab(t){ubTab=t;if(typeof slTab!=='undefined')slTab=t==='unpaid'?'unpaid':'bill';if(typeof blYmPickClose==='function'&&typeof blYp!=='undefined'&&blYp)blYmPickClose();render()}
// renderBill에서 먼저 부름: 미수금 탭이면 그 화면을 그리고 true (탭 줄 = 매출 / 청구서의 #sl_tabs, 청구서 상세에서는 숨김 — renderSales)
function ubGate(){const u=$('ubv'),b=$('blv');if(!u)return false;const on=ubTab==='unpaid'&&!blSel;
 u.style.display=on?'':'none';b.style.display=on?'none':'';if(on){ubRender();return true}return false}
function ubGoBill(key){ubTab='bill';if(typeof slTab!=='undefined')slTab='bill';blOpen(key)}
// ---- 화면 ----
const ubClients=all=>[...new Set([...all.map(r=>r.client),...(typeof contacts!=='undefined'?contacts.map(c=>c.company):[]),...orders.map(o=>o.client),...sales.map(s=>s.client)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
function ubRender(){const el=$('ubv');if(!el)return;const all=ubRows(ubF.wip),cs=[...new Set(all.map(r=>r.client))].sort((a,b)=>a.localeCompare(b,'ko'));if(ubF.cl&&!cs.includes(ubF.cl))ubF.cl='';
 el.innerHTML=`<div class="card"><div class="filters"><input id="ubk" class="srch" placeholder="검색" value="${esc(ubF.k)}" oninput="ubF.k=this.value;ubBody()" style="min-width:200px;width:260px">
 <select id="ubcl" onchange="ubF.cl=this.value;ubBody()"><option value="">전체 거래처</option>${cs.map(c=>`<option value="${esc(c)}"${c===ubF.cl?' selected':''}>${esc(c)}</option>`).join('')}</select>
 <select id="ubst" onchange="ubF.st=this.value;ubBody()">${Object.entries(UB_ST).map(([k,v])=>`<option value="${k}"${k===ubF.st?' selected':''}>${v}</option>`).join('')}</select>
 <span class="tfdr"><input id="ubf" type="date" title="시작일" value="${esc(ubF.from)}" onchange="ubPickRange()"><span class="tild">~</span><input id="ubt" type="date" title="종료일" value="${esc(ubF.to)}" onchange="ubPickRange()"><span id="ubdx" class="tfdx${ubF.from||ubF.to?' on':''}" title="날짜 지우기" role="button" onclick="ubClearDates()">✕</span></span>
 <span class="blgrp" style="margin:0"><button class="${ubF.by==='inv'?'on':''}" onclick="ubBy('inv')">건별</button><button class="${ubF.by==='cl'?'on':''}" onclick="ubBy('cl')">거래처별</button></span>
 <select id="ubsrt" title="정렬" onchange="ubSortPick(this.value)">${UB_SK.map(([k,l])=>`<option value="${k}"${k===ubSortVal()?' selected':''}>정렬: ${l}</option>`).join('')}</select>
 <label class="ubwip" title="아직 청구완료로 잠그지 않은 청구서도 목록에 넣어요"><input type="checkbox" id="ubwip"${ubF.wip?' checked':''} onchange="ubF.wip=this.checked;ubRender()"> 작성중 포함</label>
 <span style="flex:1"></span><button class="p" onclick="ubEdit()">+ 추가</button></div>
 <div class="tfbar" style="margin-top:10px"><span class="sum" id="ubsum"></span></div><div class="tw" id="ubtw"></div></div>`;ubBody();if(typeof crInit==='function')crInit()}
const ubStB=r=>`<span class="ubst ${r.st}">${r.st==='none'?'미입금':r.st==='part'?'부분입금':'입금완료'}</span>`;
const ubDay=r=>r.days==null?'':`<span class="ubd${r.days>=60?' d60':r.days>=30?' d30':''}">D+${r.days}</span>`;
// 합계 줄과 표만 다시 그림 (검색창은 그대로)
function ubBody(){if(!$('ubtw'))return;const {L}=ubList(),s=ubSum(L),lb=UB_ST[ubF.st]==='미수 전체'?'미수':UB_ST[ubF.st];
 $('ubsum').innerHTML=`${lb} <b>${s.n}</b>건 · 청구액 <b>${ubWon(s.total)}</b>원 · 입금액 <b>${ubWon(s.paid)}</b>원 · 미수잔액 <b class="ubbal">${ubWon(s.bal)}</b>원`;
 $('ubtw').innerHTML=ubF.by==='cl'?ubClHTML(L):ubInvHTML(L);if(typeof crInit==='function')crInit()}
function ubInvHTML(L){const s=ubSortGet(),mk=k=>s.k===k?(s.d===1?' ↑':' ↓'):'',emp=`<tr><td colspan="10">${ubRows(ubF.wip).length?'조건에 맞는 미수금이 없습니다.':'미수금이 없습니다. 청구서를 청구완료로 잠그거나 [+ 추가]로 등록하세요.'}</td></tr>`,tot=ubSum(L);
 return `<table class="blt ubt" data-rz="unpaid_inv"><colgroup><col style="width:130px"><col style="width:96px"><col style="width:190px"><col style="width:96px"><col style="width:96px"><col style="width:104px"><col style="width:62px"><col style="width:76px"><col style="width:120px"><col style="width:150px"></colgroup>
 <thead><tr><th class="ubsk" onclick="ubSortHead('client')" title="거래처 가나다순">거래처${mk('client')}</th><th class="c ubsk" onclick="ubSortHead('date')" title="청구일 정렬">청구일(월)${mk('date')}</th><th>내역</th><th class="r">청구금액</th><th class="r">입금액</th><th class="r ubsk" onclick="ubSortHead('bal')" title="미수잔액 정렬">미수잔액${mk('bal')}</th><th class="c">경과</th><th class="c">상태</th><th>비고</th><th class="c">관리</th></tr></thead>
 <tbody id="ubtb">${L.length?L.map(r=>`<tr data-id="${esc(r.id)}"><td title="${esc(r.client)}"><b>${r.kind==='bill'?`<a class="tfl" onclick="ubGoBill('${esc(r.key)}')" title="청구서 보기">${esc(r.client)}</a>`:esc(r.client)}</b></td>
  <td class="c">${r.kind==='bill'?`<a class="tfl" onclick="ubGoBill('${esc(r.key)}')" title="청구서 보기">${esc(r.date)}</a>`:esc(r.date)}</td>
  <td title="${esc([r.item,ubQtyTxt(r)].filter(Boolean).join(' · '))}"><span class="blbd ${r.kind==='bill'?'a':'u'}">${r.kind==='bill'?(r.wip?'작성중':'청구서'):'직접'}</span> ${esc(r.item)}${ubQtyTxt(r)?` · ${esc(ubQtyTxt(r))}`:''}</td>
  <td class="r">${ubWon(r.total)}</td><td class="r">${r.paid?ubWon(r.paid):''}</td><td class="r"><b${r.bal?' class="ubbal"':''}>${ubWon(r.bal)}</b></td><td class="c">${ubDay(r)}</td><td class="c">${ubStB(r)}</td><td title="${esc(r.memo)}">${esc(r.memo)}</td>
  <td class="c ubmg"><button class="${r.st==='done'?'':'p'}" onclick="ubPay('${r.kind}','${esc(r.id)}')">${r.st==='done'?'입금 수정':'입금'}</button>${r.kind==='man'?`<button onclick="ubEdit('${esc(r.id)}')">수정</button><button class="del" onclick="ubDel('${esc(r.id)}')">삭제</button>`:''}</td></tr>`).join(''):emp}</tbody>
 ${L.length?`<tfoot id="ubtf"><tr class="bltot"><td colspan="3">합계 (${tot.n}건)</td><td class="r">${ubWon(tot.total)}</td><td class="r">${ubWon(tot.paid)}</td><td class="r"><b class="ubbal">${ubWon(tot.bal)}</b></td><td></td><td></td><td></td><td></td></tr></tfoot>`:''}</table>`}
function ubClHTML(L){const C=ubByClient(L),s=ubSortGet(),mk=k=>s.k===k?(s.d===1?' ↑':' ↓'):'',tot=ubSum(L);
 return `<table class="blt ubt" data-rz="unpaid_cl"><colgroup><col style="width:220px"><col style="width:70px"><col style="width:130px"><col style="width:130px"><col style="width:140px"><col style="width:100px"><col></colgroup>
 <thead><tr><th class="ubsk" onclick="ubSortHead('client')" title="거래처 가나다순">거래처${mk('client')}</th><th class="r">건수</th><th class="r">청구금액</th><th class="r">입금액</th><th class="r ubsk" onclick="ubSortHead('bal')" title="미수잔액 정렬">미수잔액${mk('bal')}</th><th class="c">최장 경과</th><th></th></tr></thead>
 <tbody id="ubtb">${C.length?C.map(c=>`<tr class="r" data-c="${esc(c.client)}" onclick="ubPickClient(this.dataset.c)" title="이 거래처의 건별 목록 보기"><td><b>${esc(c.client)}</b></td><td class="r">${c.n}</td><td class="r">${ubWon(c.total)}</td><td class="r">${c.paid?ubWon(c.paid):''}</td><td class="r"><b${c.bal?' class="ubbal"':''}>${ubWon(c.bal)}</b></td><td class="c">${ubDay({days:c.days})}</td><td></td></tr>`).join(''):'<tr><td colspan="7">조건에 맞는 미수금이 없습니다.</td></tr>'}</tbody>
 ${C.length?`<tfoot id="ubtf"><tr class="bltot"><td>합계 (${tot.n}건)</td><td class="r">${tot.n}</td><td class="r">${ubWon(tot.total)}</td><td class="r">${ubWon(tot.paid)}</td><td class="r"><b class="ubbal">${ubWon(tot.bal)}</b></td><td></td><td></td></tr></tfoot>`:''}</table>`}
function ubBy(m){ubF.by=m;ubRender()}
function ubPickClient(c){ubF.cl=c;ubF.by='inv';ubRender()}
function ubPickRange(){let f=$('ubf').value,t=$('ubt').value;if(f&&t&&f>t){const x=f;f=t;t=x;$('ubf').value=f;$('ubt').value=t}ubF.from=f;ubF.to=t;$('ubdx').classList.toggle('on',!!(f||t));ubBody()}
function ubClearDates(){ubF.from='';ubF.to='';$('ubf').value='';$('ubt').value='';$('ubdx').classList.remove('on');ubBody()}
// ---- 창 ----
function ubWide(w){if(!dlg.style.width){dlg.style.width=w;dlg.addEventListener('close',()=>{dlg.style.width='';ubDraft=null;ubEd=null},{once:true})}}
const ubEnter=e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.tagName==='INPUT'){e.preventDefault();const b=document.querySelector('#dfoot button.p');if(b)b.click()}};
function ubFind(kind,id){if(kind==='man'){const x=receivables.find(r=>r.id===id);return x?{x,pays:x.pays,get:()=>ubRows(false).find(r=>r.kind==='man'&&r.id===id)}:null}
 const r=ubRows(true).find(r=>r.kind==='bill'&&r.id===id);return r?{x:null,pays:r.pays,get:()=>ubRows(true).find(q=>q.kind==='bill'&&q.id===id),r}:null}
// 입금: 이번 입금(금액 · 입금일 · 비고) 추가, 입금 내역에서 지우기(되돌리기)
function ubPay(kind,id){const f=ubFind(kind,id);if(!f)return;const r=f.get()||f.r;ubDraft={kind,id,pays:ubPayList(f.pays)};ubEd=null;
 $('dt').textContent='입금 — '+r.client;ubWide('min(460px,96vw)');
 $('dbody').innerHTML=`<div class="blform ubform"><div class="w ubinfo" id="ubp_info"></div>
 <label>입금액<span class="ubamt"><input id="ubp_a" inputmode="numeric" oninput="ubFmtAmt(this)"><button type="button" onclick="ubFull()">전액 입금</button></span></label><label>입금일<input id="ubp_d" type="date" value="${ubDefPayDate(r,ubDraft.pays)}"></label>
 <label class="w">비고<input id="ubp_m"></label><div class="w" id="ubp_h"></div></div>`;
 $('dfoot').innerHTML='<button class="p" onclick="ubPayOk()">확인</button><button onclick="dlg.close()">취소</button>';$('dbody').onkeydown=ubEnter;
 ubPayInfo(true);if(!dlg.open)dlg.showModal();setTimeout(()=>{$('ubp_a').focus();$('ubp_a').select()},0)}
function ubPayRow(){const d=ubDraft,f=ubFind(d.kind,d.id),r=f&&(f.get()||f.r);return r&&{...r,pays:d.pays}}
function ubPayInfo(init){const d=ubDraft;if(!d)return;const r=ubPayRow();if(!r)return;const x=ubFin({...r},ymd(new Date()));
 $('ubp_info').innerHTML=`청구금액 <b>${ubWon(x.total)}</b>원 · 입금액 <b>${ubWon(x.paid)}</b>원 · 미수잔액 <b class="ubbal">${ubWon(x.bal)}</b>원`;
 if(init&&$('ubp_a')&&!$('ubp_a').value&&x.bal>0)$('ubp_a').value=ubWon(x.bal);
 $('ubp_h').innerHTML=d.pays.length?`<div class="ubhist"><div class="ubhh">입금 내역</div>${d.pays.map(p=>`<div class="ubhr"><span>${esc(ubPayDate(p))}</span><b>${ubWon(p.amount)}원</b><span class="ubhm" title="${esc(p.memo)}">${esc(p.memo)}</span><button type="button" class="del" title="이 입금 지우기" onclick="ubPayDel('${esc(p.id)}')">×</button></div>`).join('')}</div>`:''}
function ubFmtAmt(el){const n=ubNum(el.value),neg=/^\s*-/.test(el.value);el.value=el.value.trim()===''?'':ubWon(n)}
function ubFull(){const r=ubPayRow();if(!r)return;const x=ubFin({...r},ymd(new Date()));$('ubp_a').value=x.bal>0?ubWon(x.bal):'';$('ubp_a').focus()}
function ubPayDel(pid){if(!ubDraft)return;ubDraft.pays=ubDraft.pays.filter(p=>p.id!==pid);if($('ubp_a'))$('ubp_a').value='';ubPayInfo(false)}
async function ubPayOk(){const d=ubDraft;if(!d)return;const raw=$('ubp_a').value.trim(),amt=ubNum(raw),r=ubPayRow();if(!r)return dlg.close();
 if(raw!==''&&amt<=0)return uiAlert('입금액을 1원 이상으로 입력하세요.');
 const pays=d.pays.slice();if(amt>0){const x=ubFin({...r,pays},ymd(new Date()));if(amt>x.bal&&!await uiConfirm(`입금액이 미수잔액(${ubWon(x.bal)}원)보다 커요. 그대로 입금 처리할까요?`,'입금 처리'))return;
  pays.push(ubNormPay({date:$('ubp_d').value,amount:amt,memo:$('ubp_m').value.trim()}))}
 if(d.kind==='man'){const x=receivables.find(q=>q.id===d.id);if(!x)return dlg.close();x.pays=pays}else{const b=blGet(d.id);b.pays=pays;if(!pays.length)delete b.pays}
 save();dlg.close();render();toast(amt>0?`${ubWon(amt)}원 입금 처리했어요`:'입금 내역을 고쳤어요')}
// 직접 미수금 추가·수정
function ubEdit(id){const x=id?receivables.find(r=>r.id===id):null;if(id&&!x)return;ubDraft=null;ubEd=id||'';const cs=ubClients(ubRows(false));
 $('dt').textContent=x?'미수금 수정':'미수금 추가';ubWide('min(520px,96vw)');
 $('dbody').innerHTML=`<div class="blform ubform"><label class="w">거래처<input id="ube_c" list="ube_dl" value="${esc(x?x.client:ubF.cl)}"></label><label>발생일(청구일)<input id="ube_d" type="date" value="${esc(x?x.date:ymd(new Date()))}"></label><label>청구금액(합계)<input id="ube_t" inputmode="numeric" value="${x?ubWon(x.total):''}" oninput="ubFmtAmt(this)"></label>
 <label class="w">품목/내역<input id="ube_i" value="${esc(x?x.item:'')}"></label><label>수량<input id="ube_q" inputmode="numeric" value="${x&&x.qty!==''&&x.qty!=null?(typeof x.qty==='number'?x.qty.toLocaleString('ko-KR'):esc(String(x.qty))):''}"></label><label>단위<input id="ube_u" value="${esc(x?x.unit:'')}"></label>${x?'':`<label>입금액 (이미 받은 돈)<input id="ube_a" inputmode="numeric" oninput="ubFmtAmt(this)"></label><label>입금일<input id="ube_pd" type="date"></label>`}
 <label class="w">비고<input id="ube_m" value="${esc(x?x.memo:'')}"></label><datalist id="ube_dl">${cs.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></div>`;
 $('dfoot').innerHTML='<button class="p" onclick="ubEditOk()">확인</button><button onclick="dlg.close()">취소</button>';$('dbody').onkeydown=ubEnter;if(!dlg.open)dlg.showModal();setTimeout(()=>$('ube_c').focus(),0)}
function ubEditOk(){const id=ubEd,c=$('ube_c').value.trim(),d=$('ube_d').value,t=ubNum($('ube_t').value);
 if(!c)return uiAlert('거래처를 입력하세요.');if(!d)return uiAlert('발생일(청구일)을 선택하세요.');if(t<=0)return uiAlert('청구금액을 입력하세요.');
 const qv=$('ube_q').value.trim();if(qv&&ubQtyN(qv)==='')return uiAlert('수량은 숫자로 입력하세요.');
 const o={client:c,date:d,item:$('ube_i').value.trim(),qty:ubQtyN(qv),unit:$('ube_u').value.trim(),total:t,memo:$('ube_m').value.trim()};
 if(id){const x=receivables.find(r=>r.id===id);if(!x)return dlg.close();Object.assign(x,o)}
 else{const a=ubNum($('ube_a').value),pays=a>0?[ubNormPay({date:$('ube_pd').value,amount:a})]:[];receivables.push(ubNormRcv({...o,pays,created:new Date().toISOString()}));ubF.cl=ubF.cl&&ubF.cl!==c?'':ubF.cl;if(ubF.st==='done'&&a<t)ubF.st='open'}
 save();dlg.close();render();toast(id?'고쳤어요':'미수금을 추가했어요')}
async function ubDel(id){const x=receivables.find(r=>r.id===id);if(!x)return;if(!await uiConfirm(`이 미수금을 삭제할까요?\n${x.client} · ${x.date} · ${ubWon(x.total)}원`,'삭제'))return;
 receivables=receivables.filter(r=>r.id!==id);save();render();toast('삭제했어요 (Ctrl+Z로 되돌릴 수 있어요)')}
(()=>{const s=document.createElement('style');s.textContent=`
.ubt td{font-variant-numeric:tabular-nums}.ubt a.tfl{color:#2271b1;cursor:pointer;text-decoration:underline dotted}.ubt a.tfl:hover{text-decoration:underline}.ubbal{color:#c53030}
.ubst{font-size:11px;padding:2px 8px;border-radius:10px;font-weight:600;white-space:nowrap}.ubst.none{background:#fde8e6;color:#b42318}.ubst.part{background:#fff1dc;color:#b56a00}.ubst.done{background:#e2f5e8;color:#16803c}
.ubd{font-size:12px;color:#50575e}.ubd.d30{color:#b56a00;font-weight:600}.ubd.d60{color:#c53030;font-weight:700}
.ubmg{white-space:nowrap}.ubmg button{font-size:12px;padding:2px 9px;margin:0 2px}.ubwip{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;color:#333;cursor:pointer}.ubsk{cursor:pointer;user-select:none;white-space:nowrap}.ubsk:hover{color:#2271b1}
.ubform{min-width:0!important}.ubinfo{background:#f5f7fa;border-radius:6px;padding:8px 10px;color:#33383d}.ubamt{display:flex;gap:6px}.ubamt input{flex:1;min-width:0;text-align:right}.ubamt button{white-space:nowrap}.ubform input[inputmode=numeric]{text-align:right}
.ubhist{border:1px solid #e3e6ea;border-radius:6px;max-height:160px;overflow:auto}.ubhh{font-size:12px;color:#667;padding:5px 8px;background:#f6f7f7;border-bottom:1px solid #e3e6ea}.ubhr{display:flex;align-items:center;gap:10px;padding:3px 8px;font-size:12.5px;border-bottom:1px solid #f0f0f0}.ubhr b{min-width:96px;text-align:right}.ubhm{flex:1;color:#667;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ubhr button{padding:0 7px}`;document.head.appendChild(s)})();
