// ===== 업무 노트: 업체별 특이사항·특징·날짜별 기록 + 오더 결과 + 진행 중인 일 =====
let wnNotes=[],wnTasks=[],wnTab='notes',wnSel=null,wnEdT=null,wnAll=false;
const WN_KIND=['거래처','가공소','수요기관','시험기관','기타'];
const WN_TXT=[['special','특이사항'],['trait','특징 / 성향'],['pay','결제 조건 / 미수금 메모'],['price','단가 / 납기 관행']];
const WN_ST=['진행','대기','완료'];
const WN_RES={p:['진행 중','완료','보류','취소'],s:['진행 중','채택','보류','진행 불가']};
const wnS=v=>String(v??'').replace(/\s+/g,' ').trim();
const wnArr=a=>(Array.isArray(a)?a:[]).map(x=>wnS(x)).filter(Boolean);
// 업체 이름 맞추기: 띄어쓰기·(주)·㈜·주식회사 무시
const wnK=s=>String(s||'').replace(/주식회사|㈜|[(（]\s*주\s*[)）]/g,'').replace(/\s+/g,'').toLowerCase();
const wnD=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s:'';
const wnDot=d=>d?d.replace(/-/g,'.'):'';
const wnWon=n=>(Math.round(+n||0)).toLocaleString('ko-KR');
function normWn(x){x=x&&typeof x==='object'?x:{};const o={id:String(x.id||uid()),name:wnS(x.name),kind:WN_KIND.includes(x.kind)?x.kind:'기타'};WN_TXT.forEach(([k])=>o[k]=String(x[k]??''));
 // 예전 '주의할 점' → 특이사항으로 옮김
 const c=String(x.caution??'').trim();if(c)o.special=o.special.trim()?o.special.replace(/\s+$/,'')+'\n'+c:c;
 o.logs=(Array.isArray(x.logs)?x.logs:[]).filter(l=>l&&typeof l==='object').map(l=>({id:String(l.id||uid()),date:wnD(l.date),text:wnS(l.text)})).filter(l=>l.text);
 o.people=wnArr(x.people);o.res={};
 if(x.res&&typeof x.res==='object'&&!Array.isArray(x.res))Object.entries(x.res).forEach(([k,v])=>{if(!v||typeof v!=='object')return;const r=wnS(v.r),m=String(v.m??'').trim();if(r||m)o.res[k]={r,m}});
 return o}
function normWt(x){x=x&&typeof x==='object'?x:{};return {id:String(x.id||uid()),title:wnS(x.title),co:wnS(x.co),st:WN_ST.includes(x.st)?x.st:'진행',next:String(x.next??'').trim(),due:wnD(x.due),memo:String(x.memo??'')}}
function wnLoad(r){const o=r&&!Array.isArray(r)?r:{};wnNotes=Array.isArray(o.workNotes)?o.workNotes.map(normWn).filter(n=>n.name):[];wnTasks=Array.isArray(o.workTasks)?o.workTasks.map(normWt):[];if(wnSel&&!wnNotes.some(n=>n.id===wnSel))wnSel=null}
const wnPayload=()=>({workNotes:wnNotes,workTasks:wnTasks});
function wnImport(raw){if(raw&&!Array.isArray(raw)&&(Array.isArray(raw.workNotes)||Array.isArray(raw.workTasks)))wnLoad(raw)}
const wnAttr=v=>esc(v).replace(/'/g,'&#39;');

// 목록 통계(최근 거래일·매출(올해)·미수금): 저장할 때마다 한 번만 다시 계산
let wnIx=null,wnIxV=-1;
function wnUnpaid(){try{return typeof ubRows==='function'?ubRows(false):[]}catch(e){return []}}
function wnIndex(){if(wnIx&&wnIxV===dataVer)return wnIx;const m=new Map(),g=k=>{let o=m.get(k);if(!o)m.set(k,o={last:'',ytd:0,bal:0});return o},yr=String(new Date().getFullYear());
 const hit=(name,date)=>{const k=wnK(name);if(!k)return;const o=g(k);if(date&&date>o.last)o.last=date};const ordNo=new Set();
 (typeof orders!=='undefined'?orders:[]).forEach(o=>{if(o.example)return;ordNo.add(String(o.no));hit(o.client,o.date);
  (o.procs||[]).forEach(p=>hit(p.vendor,(p.ships||[]).reduce((a,s)=>s.date&&s.date>a?s.date:a,o.date||'')))});
 (typeof sales!=='undefined'?sales:[]).forEach(s=>{const k=wnK(s.client);if(!k)return;const o=g(k);if(s.date&&s.date>o.last)o.last=s.date;
  const y=s.date?s.date.slice(0,4):s.year?String(s.year):'';if(y===yr&&!s.sample)o.ytd+=+s.total||0});
 wnUnpaid().forEach(r=>{if(r.bal>0&&wnK(r.client))g(wnK(r.client)).bal+=r.bal});
 wnIx=m;wnIxV=dataVer;return m}
const wnStat=n=>wnIndex().get(wnK(n.name))||{last:'',ytd:0,bal:0};

// 머리글 정렬 (빈 값은 항상 아래)
const wnSort={notes:{k:'name',d:1},tasks:{k:'due',d:1}};
function wnSortSet(t,k){const s=wnSort[t];wnSort[t]={k,d:s&&s.k===k?-s.d:1};renderWorknote()}
const wnTh=(t,k,l,st)=>{const s=wnSort[t];return '<th style="cursor:pointer'+(st?';'+st:'')+'" onclick="wnSortSet(\''+t+'\',\''+k+'\')">'+l+(s.k===k?' <small>'+(s.d>0?'▲':'▼')+'</small>':'')+'</th>'};
function wnDoSort(L,t,get){const s=wnSort[t];return L.map((x,i)=>({x,i})).sort((p,q)=>{const a=get(p.x,s.k),b=get(q.x,s.k),ea=a==null||a==='',eb=b==null||b==='';if(ea||eb)return ea&&eb?p.i-q.i:ea?1:-1;
 const c=typeof a==='number'&&typeof b==='number'?a-b:String(a).localeCompare(String(b),'ko',{numeric:true});return c*s.d||p.i-q.i}).map(o=>o.x)}

function wnSetTab(t){wnTab=t;render();const c=$('content');if(c)c.scrollTop=0}
function renderWorknote(){
 $('wn_tabs').innerHTML=[['notes','업체 노트'],['tasks','진행 중인 일']].map(([k,l])=>'<button class="tab'+(wnTab===k?' on':'')+'" onclick="wnSetTab(\''+k+'\')">'+l+'</button>').join('');
 const det=wnTab==='notes'&&wnSel&&wnNotes.find(n=>n.id===wnSel);$('wn_list').style.display=det?'none':'';$('wn_det').style.display=det?'':'none';
 if(det)return wnDetail(det);
 const isN=wnTab==='notes',ks=$('wnk');ks.style.display=isN?'':'none';$('wn_dl').style.display=isN?'none':'inline-flex';$('wn_fill').style.display=isN?'':'none';
 if(!ks.options.length)ks.innerHTML='<option value="">전체 구분</option>'+WN_KIND.map(k=>'<option>'+k+'</option>').join('');
 const q=($('wnq').value||'').trim().toLowerCase(),box=$('wn_body');
 if(isN){const kf=ks.value,hit=n=>(!kf||n.kind===kf)&&(!q||[n.name,n.kind,...WN_TXT.map(([k])=>n[k]),...n.people,...n.logs.map(l=>l.date+' '+l.text)].join('\n').toLowerCase().includes(q));
  const L=wnDoSort(wnNotes.filter(hit),'notes',(n,k)=>{const s=wnStat(n);return k==='ytd'?s.ytd:k==='last'?s.last:k==='bal'?s.bal:k==='kind'?WN_KIND.indexOf(n.kind):n[k]});
  $('wncnt').textContent=L.length+'개';
  box.innerHTML='<table data-rz="worknote2"><colgroup><col style="width:200px"><col style="width:90px"><col style="width:130px"><col style="width:110px"><col style="width:130px"><col style="width:420px"></colgroup><thead><tr>'+wnTh('notes','name','업체명')+wnTh('notes','kind','구분')+wnTh('notes','ytd','매출 (올해)','text-align:right')+wnTh('notes','last','최근 거래일')+wnTh('notes','bal','미수금','text-align:right')+wnTh('notes','special','특이사항')+'</tr></thead><tbody>'
   +(L.length?L.map(n=>{const s=wnStat(n),c=wnS(n.special);return '<tr class="r" onclick="wnOpen(\''+n.id+'\')"><td>'+esc(n.name)+'</td><td>'+esc(n.kind)+'</td><td style="text-align:right">'+(s.ytd?wnWon(s.ytd):'')+'</td><td>'+esc(wnDot(s.last))+'</td><td style="text-align:right">'+(s.bal?'<b>'+wnWon(s.bal)+'</b>':'')+'</td><td style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:0" title="'+wnAttr(n.special)+'">'+esc(c)+'</td></tr>'}).join('')
   :'<tr><td colspan="6" style="text-align:center">'+(wnNotes.length?'검색 결과가 없습니다.':'[초안 채우기] 또는 [+ 추가]')+'</td></tr>')+'</tbody></table>';
 }else{const sd=$('wn_done').checked,hit=t=>(sd||t.st!=='완료')&&(!q||[t.title,t.co,t.st,t.next,t.due,t.memo].join('\n').toLowerCase().includes(q)),today=ymd(new Date());
  const L=wnDoSort(wnTasks.filter(hit),'tasks',(t,k)=>k==='st'?WN_ST.indexOf(t.st):t[k]),hid=wnTasks.filter(t=>t.st==='완료').length;
  $('wncnt').textContent=L.length+'건'+(!sd&&hid?' · 완료 '+hid:'');
  box.innerHTML='<table data-rz="worktask"><colgroup><col style="width:240px"><col style="width:160px"><col style="width:70px"><col style="width:260px"><col style="width:110px"><col style="width:300px"></colgroup><thead><tr>'+wnTh('tasks','title','제목')+wnTh('tasks','co','관련 업체')+wnTh('tasks','st','상태')+wnTh('tasks','next','다음 할 일')+wnTh('tasks','due','기한')+wnTh('tasks','memo','메모')+'</tr></thead><tbody>'
   +(L.length?L.map(t=>{const late=t.due&&t.st!=='완료'&&t.due<today;return '<tr class="r" onclick="wtOpen(\''+t.id+'\')"'+(t.st==='완료'?' style="opacity:.55"':'')+'><td>'+esc(t.title)+'</td><td>'+esc(t.co)+'</td><td>'+esc(t.st)+'</td><td style="white-space:pre-wrap">'+esc(t.next)+'</td><td'+(late?' style="color:#c53030;font-weight:bold"':'')+'>'+esc(wnDot(t.due))+'</td><td style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:0" title="'+wnAttr(t.memo)+'">'+esc(wnS(t.memo))+'</td></tr>'}).join('')
   :'<tr><td colspan="6" style="text-align:center">'+(wnTasks.length?'검색 결과가 없습니다.':'[+ 추가]')+'</td></tr>')+'</tbody></table>'}
 if(typeof crInit==='function')crInit()}

// ---- 업체 노트 상세 ----
function wnOpen(id){wnSel=id;wnTab='notes';wnAll=false;render();const c=$('content');if(c)c.scrollTop=0}
function wnBack(){wnSel=null;render()}
function wnAllT(){wnAll=!wnAll;render()}
const wnCur=()=>wnNotes.find(n=>n.id===wnSel);
function wnSet(k,v){const n=wnCur();if(!n)return;if(k==='name'){v=wnS(v);if(!v)return render()}if(n[k]===v)return;n[k]=v;save()}
function wnLogAdd(){const n=wnCur(),t=wnS($('wd_lt').value);if(!n||!t)return;n.logs.push({id:uid(),date:wnD($('wd_ld').value),text:t});save();render();setTimeout(()=>{const e=$('wd_lt');if(e)e.focus()},0)}
function wnLogDel(id){const n=wnCur();if(!n)return;n.logs=n.logs.filter(l=>l.id!==id);save();render()}
function wnPAdd(){const n=wnCur(),v=wnS($('wd_pp').value);if(!n||!v||n.people.includes(v))return;n.people.push(v);save();render()}
function wnPDel(i){const n=wnCur();if(!n)return;n.people.splice(i,1);save();render()}
async function wnDel(){const n=wnCur();if(!n)return;if(!await uiConfirm('삭제할까요?','삭제'))return;wnNotes=wnNotes.filter(x=>x.id!==n.id);wnSel=null;save();render();toast('삭제했습니다')}
const wnTbl=(h,rows)=>'<table style="min-width:0;width:100%"><thead><tr>'+h.map(x=>'<th'+(x[1]?' style="text-align:right"':'')+'>'+x[0]+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+(h[i][1]?' style="text-align:right;white-space:nowrap"':'')+'>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const wnSec=(t,n,body,more)=>'<div style="margin-bottom:14px"><div style="font-weight:bold;margin:0 0 4px">'+t+' '+(n?'<small>'+n+'</small>':'')+(more||'')+'</div>'+body+'</div>';
const wnQty=a=>{const m=new Map();(a||[]).forEach(l=>{const u=l.unit||'YD';m.set(u,(m.get(u)||0)+(+l.qty||0))});return [...m].filter(([,q])=>q).map(([u,q])=>q.toLocaleString('ko-KR')+' '+u).join(' / ')};
// 이 업체의 오더: 생산 오더(생산 관리, 발주처 또는 가공소) + 샘플 오더(매출 / 청구서에서 '샘플'로 표시한 행)
function wnOrders(n){const k=wnK(n.name),M=x=>wnK(x)===k,L=[];
 (typeof sales!=='undefined'?sales:[]).forEach(s=>{if(!s.sample||!M(s.client))return;
  L.push({key:'s:'+s.id,t:'s',d:wnD(s.date),no:s.orderNo||'',item:s.item||s.fabric||'',qty:[s.qty?((+s.qty).toLocaleString('ko-KR')+' YD'):''].filter(Boolean).join(''),role:'',done:false})});
 (typeof orders!=='undefined'?orders:[]).forEach(o=>{if(o.example)return;const cl=M(o.client),ps=(o.procs||[]).filter(p=>M(p.vendor));if(!cl&&!ps.length)return;
  L.push({key:'o:'+o.id,t:'p',d:wnD(o.date),no:o.no,item:o.item||'',qty:wnQty(o.lines),role:cl?'':ps.map(p=>p.name||'가공').join(', '),done:!!o.delivered})});
 L.forEach(x=>{const v=n.res[x.key]||{};x.r=v.r||'';x.m=v.m||'';x.open=x.r?x.r==='진행 중'||x.r==='보류':x.t==='p'&&!x.done});
 return L.sort((a,b)=>(b.open-a.open)||(b.d||'').localeCompare(a.d||''))}
function wnResSet(key,f,v){const n=wnCur();if(!n)return;const o=n.res[key]||(n.res[key]={r:'',m:''});v=f==='r'?wnS(v):String(v??'').trim();if(o[f]===v)return;o[f]=v;if(!o.r&&!o.m)delete n.res[key];save();if(f==='r')render()}
function wnOrdSec(n){const L=wnOrders(n);if(!L.length)return '';const op=L.filter(x=>x.open),show=wnAll?L:op.length?op:L.slice(0,10),cnt=op.length;
 const p=L.some(x=>x.t==='p'),s=L.some(x=>x.t==='s');
 const rows=show.map(x=>[(()=>{const kk=encodeURIComponent(x.key),opts=['',...WN_RES[x.t]];if(x.r&&!opts.includes(x.r))opts.push(x.r);
  return '<tr'+(x.open?'':' style="opacity:.7"')+'><td style="white-space:nowrap">'+esc(wnDot(x.d))+'</td><td style="white-space:nowrap">'+esc(x.t==='s'?'샘플':'생산')+'</td><td>'+esc(x.no)+'</td><td>'+esc(x.item)+(x.role?' ('+esc(x.role)+')':'')+'</td><td style="text-align:right;white-space:nowrap">'+esc(x.qty)+'</td>'
   +'<td><select onchange="wnResSet(decodeURIComponent(\''+kk+'\'),\'r\',this.value)">'+opts.map(r=>'<option'+(r===x.r?' selected':'')+'>'+esc(r)+'</option>').join('')+'</select></td>'
   +'<td><input value="'+wnAttr(x.m)+'" style="width:100%;box-sizing:border-box" onchange="wnResSet(decodeURIComponent(\''+kk+'\'),\'m\',this.value)"></td></tr>'})()]);
 const btn=L.length>show.length||wnAll?'<button style="float:right;padding:0 8px" onclick="wnAllT()">'+(wnAll?'진행 중만':'전체 보기 ('+L.length+')')+'</button>':'';
 return wnSec(p&&s?'생산 · 샘플 오더':s?'샘플 오더':'생산 오더',L.length+'건'+(cnt?' · 진행 중 '+cnt:''),wnTbl([['일자'],['구분'],['오더 번호'],['품명'],['수량',1],['결과'],['메모']],rows),btn)}
// 매출 요약 (샘플 행 제외) · 미수금 · 진행 중인 일 — 상세를 열 때만 계산
function wnAuto(n){const k=wnK(n.name),M=x=>wnK(x)===k,out=[],now=new Date(),yr=now.getFullYear(),c12=new Date(now.getFullYear(),now.getMonth()-11,1),f12=c12.getFullYear()+'-'+String(c12.getMonth()+1).padStart(2,'0');
 const S=(typeof sales!=='undefined'?sales:[]).filter(s=>M(s.client)&&!s.sample);
 if(S.length){let a=0,b=0,all=0,m12=0;S.forEach(s=>{const t=+s.total||0,y=s.date?+s.date.slice(0,4):+s.year||0;all+=t;if(y===yr)a+=t;if(y===yr-1)b+=t;if(s.date&&s.date.slice(0,7)>=f12&&s.date<=ymd(now))m12+=t});
  out.push(wnSec('매출','',wnTbl([[yr+'년',1],[(yr-1)+'년',1],['최근 12개월',1],['전체',1]],[[wnWon(a),wnWon(b),wnWon(m12),'<b>'+wnWon(all)+'</b>']])))}
 const U=wnUnpaid().filter(r=>r.bal>0&&M(r.client));
 out.push('<div style="margin-bottom:14px;padding:8px 12px;border:1px solid #d9dee7;border-radius:6px;display:flex;align-items:baseline;gap:10px"><b>미수금</b><span style="font-size:20px;font-weight:bold'+(U.length?';color:#c53030':'')+'">'+wnWon(U.reduce((s,r)=>s+r.bal,0))+'원</span>'+(U.length?'<span>'+U.length+'건</span>':'')+'</div>');
 const T=wnTasks.filter(t=>t.st!=='완료'&&M(t.co));
 if(T.length)out.push(wnSec('진행 중인 일',T.length+'건',wnTbl([['제목'],['상태'],['다음 할 일'],['기한']],T.map(t=>[esc(t.title),esc(t.st),esc(t.next),esc(wnDot(t.due))]))));
 return out.join('')}
// 담당자: 거래처 정보에서 연락처를 찾아 같이 보여 줌
function wnPhone(p,k){const C=(typeof contacts!=='undefined'?contacts:[]).filter(c=>c.name===p),c=C.find(c=>wnK(c.company)===k)||C[0];return c?[...(c.mobiles||[]),...(c.tels||[])][0]||'':''}
function wnDetail(n){const k=wnK(n.name),C=(typeof contacts!=='undefined'?contacts:[]);
 const opts=[...C.filter(c=>wnK(c.company)===k),...C.filter(c=>wnK(c.company)!==k)].filter(c=>c.name&&!n.people.includes(c.name)).map(c=>'<option value="'+wnAttr(c.name)+'">'+esc(c.name)+(c.company?' · '+esc(c.company):'')+(wnPhone(c.name,wnK(c.company))?' · '+esc(wnPhone(c.name,wnK(c.company))):'')+'</option>').join('');
 const logs=n.logs.map((l,i)=>({l,i})).sort((a,b)=>(b.l.date||'').localeCompare(a.l.date||'')||b.i-a.i).map(({l})=>'<div style="display:flex;gap:8px;align-items:baseline;padding:3px 0;border-bottom:1px solid #eee"><span style="white-space:nowrap;width:84px">'+esc(wnDot(l.date))+'</span><span style="flex:1">'+esc(l.text)+'</span><button onclick="wnLogDel(\''+l.id+'\')" style="padding:0 6px">✕</button></div>').join('');
 const ta=(f,rows)=>'<textarea rows="'+rows+'" style="resize:vertical" onchange="wnSet(\''+f+'\',this.value)">'+esc(n[f])+'</textarea>';
 $('wn_det').innerHTML='<div style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><button data-back onclick="wnBack()">◀ 목록</button><input id="wd_name" value="'+wnAttr(n.name)+'" onchange="wnSet(\'name\',this.value)" style="font-size:16px;font-weight:bold;min-width:260px"><select onchange="wnSet(\'kind\',this.value)">'+WN_KIND.map(x=>'<option'+(x===n.kind?' selected':'')+'>'+x+'</option>').join('')+'</select><span style="flex:1"></span><button class="d" onclick="wnDel()">삭제</button></div>'
  +'<div style="display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:20px;align-items:start"><div>'
  +'<label style="display:flex;flex-direction:column;font-size:12px;color:#555;gap:3px">특이사항'+ta('special',9)+'</label>'
  +'<div class="g" style="margin-top:9px">'+WN_TXT.slice(1).map(([f,l])=>'<label>'+l+ta(f,3)+'</label>').join('')+'</div>'
  +'<div style="margin-top:12px"><div style="font-weight:bold;margin-bottom:4px">담당자</div><div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">'+n.people.map((p,i)=>{const ph=wnPhone(p,k);return '<span style="background:#e9eef6;border-radius:12px;padding:2px 4px 2px 10px">'+esc(p)+(ph?' '+esc(ph):'')+' <button onclick="wnPDel('+i+')" style="padding:0 5px;border:0;background:none">✕</button></span>'}).join('')
  +'<input id="wd_pp" list="wd_ppl" style="width:160px"><datalist id="wd_ppl">'+opts+'</datalist><button onclick="wnPAdd()">추가</button></div></div>'
  +'<div style="margin-top:14px"><div style="font-weight:bold;margin-bottom:4px">날짜별 기록</div><div style="display:flex;gap:6px;margin-bottom:6px"><input type="date" id="wd_ld" value="'+ymd(new Date())+'"><input id="wd_lt" style="flex:1" onkeydown="if(event.key===\'Enter\'&&!event.isComposing)wnLogAdd()"><button onclick="wnLogAdd()">추가</button></div>'+logs+'</div>'
  +'</div><div>'+wnAuto(n)+'</div></div><div style="margin-top:16px">'+wnOrdSec(n)+'</div>'}

// ---- 업체 노트 추가 · 진행 중인 일 창 ----
function wnAdd(){if(wnTab==='tasks')return wtOpen();$('dt').textContent='업체 노트 추가';
 $('dbody').innerHTML='<div class="g"><label>업체명<input id="wa_name" list="wa_l"><datalist id="wa_l">'+[...new Set((typeof contacts!=='undefined'?contacts:[]).map(c=>c.company).filter(Boolean))].map(c=>'<option value="'+wnAttr(c)+'">').join('')+'</datalist></label><label>구분<select id="wa_kind">'+WN_KIND.map(x=>'<option>'+x+'</option>').join('')+'</select></label></div>';
 $('dfoot').innerHTML='<button class="p" onclick="wnAddOk()">확인</button><span style="flex:1"></span><button onclick="dlg.close()">취소</button>';if(!dlg.open)dlg.showModal();setTimeout(()=>$('wa_name').focus(),0)}
function wnAddOk(){const nm=wnS($('wa_name').value);if(!nm)return;const ex=wnNotes.find(n=>wnK(n.name)===wnK(nm));dlg.close();if(ex)return wnOpen(ex.id);
 const n=normWn({name:nm,kind:$('wa_kind').value});wnNotes.push(n);save();wnOpen(n.id)}
function wtOpen(id){const t=id?wnTasks.find(x=>x.id===id):null;wnEdT=t?t.id:null;$('dt').textContent=t?'진행 중인 일 수정':'진행 중인 일 추가';const v=k=>t?t[k]:k==='st'?'진행':'';
 $('dbody').innerHTML='<div class="g"><label class="w">제목<input id="wt_title" value="'+wnAttr(v('title'))+'"></label><label>관련 업체<input id="wt_co" list="wt_cl" value="'+wnAttr(v('co'))+'"><datalist id="wt_cl">'+wnNotes.map(n=>'<option value="'+wnAttr(n.name)+'">').join('')+'</datalist></label>'
  +'<label>상태<select id="wt_st">'+WN_ST.map(s=>'<option'+(s===v('st')?' selected':'')+'>'+s+'</option>').join('')+'</select></label><label class="w">다음 할 일<textarea id="wt_next" rows="2">'+esc(v('next'))+'</textarea></label><label>기한<input type="date" id="wt_due" value="'+esc(v('due'))+'"></label><label class="w">메모<textarea id="wt_memo" rows="4">'+esc(v('memo'))+'</textarea></label></div>';
 $('dfoot').innerHTML='<button class="p" onclick="wtSave()">확인</button>'+(t?'<button class="d" onclick="wtDel()">삭제</button>':'')+'<span style="flex:1"></span><button onclick="dlg.close()">취소</button>';if(!dlg.open)dlg.showModal()}
function wtSave(){const o=normWt({id:wnEdT||uid(),title:$('wt_title').value,co:$('wt_co').value,st:$('wt_st').value,next:$('wt_next').value,due:$('wt_due').value,memo:$('wt_memo').value});
 if(!o.title&&!o.co&&!o.next&&!o.memo.trim())return dlg.close();const i=wnTasks.findIndex(x=>x.id===wnEdT);if(i>=0)wnTasks[i]=o;else wnTasks.push(o);save();dlg.close();render();toast('저장했습니다')}
async function wtDel(){if(!wnEdT)return;if(!await uiConfirm('삭제할까요?','삭제'))return;wnTasks=wnTasks.filter(x=>x.id!==wnEdT);save();dlg.close();render();toast('삭제했습니다')}

// ---- 초안 채우기: 기존 데이터의 업체를 모두 노트로 (이미 있는 노트는 그대로) ----
function wnDraft(){const m=new Map(),add=(name,kind)=>{const nm=wnS(name),k=wnK(nm);if(!k)return;let o=m.get(k);if(!o)m.set(k,o={name:nm,c:0,v:0,l:0});if(kind)o[kind]++};
 (typeof orders!=='undefined'?orders:[]).forEach(o=>{if(o.example)return;add(o.client,'c');(o.procs||[]).forEach(p=>add(p.vendor,'v'))});
 (typeof sales!=='undefined'?sales:[]).forEach(s=>add(s.client,'c'));
 (typeof receivables!=='undefined'?receivables:[]).forEach(r=>add(r.client,'c'));
 (typeof contacts!=='undefined'?contacts:[]).forEach(c=>{if(!c.example)add(c.company)});
 if(typeof feeLab!=='undefined'&&feeLab)add(feeLab,'l');
 const have=new Set(wnNotes.map(n=>wnK(n.name)));
 return [...m.entries()].filter(([k])=>!have.has(k)).map(([,o])=>normWn({name:o.name,kind:o.l?'시험기관':o.c?'거래처':o.v?'가공소':'기타'}))}
async function wnFill(){const L=wnDraft();if(!L.length)return toast('새로 만들 업체가 없어요');
 if(!await uiConfirm('업체 노트 '+L.length+'개를 만들까요?','확인'))return;wnNotes.push(...L);save();render();toast(L.length+'개 만들었습니다')}

// ---- 엑셀 저장 ----
function wnSalesSum(n){const k=wnK(n.name),now=new Date(),yr=now.getFullYear(),c12=new Date(yr,now.getMonth()-11,1),f12=c12.getFullYear()+'-'+String(c12.getMonth()+1).padStart(2,'0'),r={a:0,b:0,all:0,m12:0};
 (typeof sales!=='undefined'?sales:[]).forEach(s=>{if(s.sample||wnK(s.client)!==k)return;const t=+s.total||0,y=s.date?+s.date.slice(0,4):+s.year||0;r.all+=t;if(y===yr)r.a+=t;if(y===yr-1)r.b+=t;if(s.date&&s.date.slice(0,7)>=f12&&s.date<=ymd(now))r.m12+=t});return r}
async function wnExport(){if(!A.wnXlsx)return uiAlert('데스크톱 앱에서만 사용할 수 있습니다.');const yr=new Date().getFullYear(),R=[];
 const N=wnNotes.slice().sort((a,b)=>a.name.localeCompare(b.name,'ko')).map(n=>{const s=wnStat(n),m=wnSalesSum(n);
  wnOrders(n).forEach(x=>{if(x.r||x.m)R.push([n.name,x.t==='s'?'샘플':'생산',wnDot(x.d),x.no,x.item+(x.role?' ('+x.role+')':''),x.qty,x.r,x.m])});
  return [n.name,n.kind,n.special,...WN_TXT.slice(1).map(([k])=>n[k]),n.people.map(p=>{const ph=wnPhone(p,wnK(n.name));return p+(ph?' '+ph:'')}).join(', '),m.a||'',m.b||'',m.m12||'',m.all||'',s.bal||'',wnDot(s.last),n.logs.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(l=>(l.date?wnDot(l.date)+' ':'')+l.text).join('\n')]});
 const T=wnDoSort(wnTasks.slice(),'tasks',(t,k)=>k==='st'?WN_ST.indexOf(t.st):t[k]).map(t=>[t.title,t.co,t.st,t.next,wnDot(t.due),t.memo]);
 try{const p=await A.wnXlsx([{name:'업체 노트',head:['업체명','구분','특이사항','특징 / 성향','결제 조건 / 미수금 메모','단가 / 납기 관행','담당자','매출 '+yr+'년','매출 '+(yr-1)+'년','매출 최근 12개월','매출 전체','미수금','최근 거래일','날짜별 기록'],rows:N},
  {name:'진행 중인 일',head:['제목','관련 업체','상태','다음 할 일','기한','메모'],rows:T},
  {name:'오더 결과',head:['업체명','구분','일자','오더 번호','품명','수량','결과','메모'],rows:R}],'업무노트_'+stamp()+'.xlsx');if(p)toast('엑셀 저장: '+p)}catch(e){uiAlert('엑셀 저장 실패: '+(e.message||e))}}
