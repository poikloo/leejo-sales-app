const ST=['진행중','개찰완료','낙찰','유찰'],PT={gsearch:'통합 검색',dash:'대시보드',check:'체크리스트',prod:'생산 관리',bids:'공고 일정',work:'작업의뢰서',outwork:'외주작업의뢰서',stmt:'거래명세서',sales:'매출 / 청구서',price:'단가 / 가공료',bill:'청구서',stock:'재고',testrpt:'TEST REPORT',quality:'품질 기준',reqs:'요청함',bidct:'입찰 / 계약',contacts:'거래처 정보',worknote:'업무 노트',settings:'설정'};
const A=window.api||{load:()=>JSON.parse(localStorage.getItem('ijo')||'null'),save:async d=>localStorage.setItem('ijo',JSON.stringify(d)),info:async()=>({file:'(브라우저)',backups:'-'}),openFolder:()=>{},saveFile:async()=>null,openFile:async()=>null};
let orders=[],pv=null,data=[],cl=[],cur=new Date(),dcur=new Date(),ccur=new Date(),csel='',bt='sched',page='dash',dataVer=0; // dataVer: 저장·불러오기마다 +1 → 검색 색인 등 캐시를 다시 만듦
const PR=['높음','보통','낮음'];
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const won=n=>n?Number(n).toLocaleString('ko-KR')+'원':'',fdt=s=>s?String(s).replace('T',' ').slice(0,16):'';
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const now=()=>{const d=new Date();return ymd(d)+'T'+d.toTimeString().slice(0,5)};
function toast(m){const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',2200)}
function examples(){return [{id:'ex1',example:true,name:'(예시) 2026년 예시 원단 A 제조 입찰',no:'EX-BID-0001',org:'(예시)기관 A',pub:'2026-07-07T10:54',open:'2026-11-03T11:00',price:1250000000,rep:'예시상사 A',cos:[{n:'예시상사 A',s:60},{n:'예시상사 B',s:40}],status:'진행중',result:'',memo:'예시 데이터입니다. 가격·개찰일시는 임의 값입니다.',updated:now()},
 {id:'ex2',example:true,name:'(예시) 2026년 예시 원단 B 구매 입찰',no:'EX-BID-0002',org:'(예시)기관 B',pub:'2026-10-10T09:00',open:'2026-10-23T10:00',price:480000000,rep:'예시상사 C',cos:[{n:'예시상사 C',s:100}],status:'진행중',result:'',memo:'예시 데이터입니다.',updated:now()}]}
function normalize(d){const arr=Array.isArray(d)?d:(d&&Array.isArray(d.bids)?d.bids:null);if(!arr)return null;
 return arr.filter(x=>x&&typeof x==='object').map(x=>({id:String(x.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),example:!!x.example,name:x.name||'',no:x.no||'',org:x.org||'',pub:x.pub||'',open:x.open||'',price:+x.price||0,rep:x.rep||'',cos:Array.isArray(x.cos)?x.cos.map(c=>({n:c.n||'',s:+c.s||0})):[],status:ST.includes(x.status)?x.status:'진행중',result:x.result||'',memo:x.memo||'',updated:x.updated||''}))}
function exCl(){const t=new Date(),d=k=>ymd(new Date(t.getFullYear(),t.getMonth(),t.getDate()+k)),u=now();
 return [{id:'cx1',example:true,title:'(예시) 개찰 전 투찰 서류 최종 확인',due:d(0),pri:'높음',cat:'입찰',memo:'예시 항목입니다.',done:false,updated:u},
 {id:'cx2',example:true,title:'(예시) 외주 가공처 납기 확인 전화',due:d(2),pri:'보통',cat:'외주',memo:'',done:false,updated:u},
 {id:'cx3',example:true,title:'(예시) 거래명세서 발송',due:d(-1),pri:'높음',cat:'출고',memo:'',done:false,updated:u},
 {id:'cx4',example:true,title:'(예시) 원단 샘플 정리',due:'',pri:'낮음',cat:'생산',memo:'',done:false,updated:u}]}
function normalizeCl(arr){return (Array.isArray(arr)?arr:[]).filter(x=>x&&typeof x==='object'&&x.title).map(x=>({id:String(x.id||uid()),example:!!x.example,title:String(x.title),due:/^\d{4}-\d{2}-\d{2}$/.test(x.due||'')?x.due:'',pri:PR.includes(x.pri)?x.pri:'보통',cat:x.cat||'',memo:x.memo||'',done:!!x.done,updated:x.updated||''}))}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function exOrders(){let k=0;const P=(name,vendor,shrink,sh)=>({id:'xp'+(++k),name,vendor,shrink,ships:sh.map(([d,q])=>({id:'xs'+(++k),date:d,qty:q,memo:''}))});
 return [{id:'xo1',example:true,no:'EX-0001',item:'예시 원단 A',color:'네이비',qty:2600,unit:'YD',client:'예시상사 A',date:'2025-09-09',due:'',fabric:'',updated:now(),procs:[
  P('생지','예시직물 A',null,[['2025-09-29',1200],['2025-10-01',1000],['2025-10-05',600]]),P('염색','예시염색 A',5,[['2025-10-06',1000],['2025-10-08',1000],['2025-10-10',600]]),
  P('가공','예시가공 A',2,[['2025-10-20',1500],['2025-10-24',1000]]),P('코팅','예시가공 B',2,[['2025-10-31',2500]])]}]}
const numOrNull=v=>v===''||v==null||isNaN(+v)?null:+v;
const UNITS=['YD','M','KG','EA'];
function normLines(o){const L=Array.isArray(o.lines)&&o.lines.length?o.lines:[{color:o.color,qty:o.qty,unit:o.unit}];return L.map(l=>({color:String(l&&l.color||'').trim(),qty:+(l&&l.qty)||0,unit:UNITS.includes(l&&l.unit)?l.unit:'YD'}))}
// 주문 단위 색상/발주량/단위는 라인에서 계산: 색상=쉼표로 연결, 단위=첫 라인 단위, 발주량=그 단위 라인들의 합계
function deriveOrder(o){const L=o.lines.length?o.lines:[{color:'',qty:0,unit:'YD'}],u=L[0].unit;o.color=[...new Set(L.map(l=>l.color).filter(Boolean))].join(', ');o.unit=u;o.qty=L.filter(l=>l.unit===u).reduce((s,l)=>s+l.qty,0);o.mixedUnit=L.some(l=>l.unit!==u);return o}
const lineTxt=l=>`${l.color||'-'} ${num(l.qty)} ${l.unit}`;
function normalizeOrders(arr){return (Array.isArray(arr)?arr:[]).filter(o=>o&&typeof o==='object'&&o.no).map(o=>deriveOrder({id:String(o.id||uid()),example:!!o.example,no:String(o.no),item:o.item||'',lines:normLines(o),client:o.client||'',date:o.date||'',due:o.due||'',fabric:o.fabric||'',delivered:!!o.delivered,updated:o.updated||'',note:String(o.note||''),
 procs:(Array.isArray(o.procs)?o.procs:[]).map(p=>({id:String(p.id||uid()),name:p.name||'',vendor:p.vendor||'',shrink:numOrNull(p.shrink),ships:(Array.isArray(p.ships)?p.ships:[]).map(s=>({id:String(s.id||uid()),date:s.date||'',qty:+s.qty||0,memo:s.memo||'',...(s.from?{from:String(s.from)}:{}),...(s.dest?{dest:String(s.dest)}:{})}))})),
 dlv:(Array.isArray(o.dlv)?o.dlv:[]).map(s=>({id:String(s.id||uid()),date:s.date||'',qty:+s.qty||0,memo:s.memo||'',...(s.src?{src:String(s.src)}:{}),...(s.auto&&s.src?{auto:true}:{}),...(s.from?{from:String(s.from)}:{}),...(s.dest?{dest:String(s.dest)}:{})})),
 ...(Array.isArray(o.dlvSkip)&&o.dlvSkip.length?{dlvSkip:o.dlvSkip.map(String)}:{}),...(o.dlvV?{dlvV:1}:{}),...(o.fee&&typeof o.fee==='object'&&!Array.isArray(o.fee)&&Object.keys(o.fee).length?{fee:Object.fromEntries(Object.entries(o.fee).filter(([,v])=>v!=null&&v!==''&&isFinite(+v)).map(([k,v])=>[String(k),+v]))}:{})}))}
function load(r0){const r=r0!==undefined?r0:A.load();dataVer++;stLoad(r);ctLoad(r);bcLoad(r);wnLoad(r);pcLoad(r);owLoad(r);wfLoad(r);ssLoad(r);brLoad(r);crLoad(r);lsLoad(r);cmLoad(r);ivLoad(r);dlLoad(r);slLoad(r);prLoad(r);sllLoad(r);xlLoad(r);rqLoad(r);trLoad(r);if(typeof tfLabLoad==='function')tfLabLoad(r);qsLoad(r);blLoad(r);ubLoad(r);dcLoad(r);snapLoad(r);plLoad(r);stkLoad(r);data=r?normalize(r):null;
 const ro=r&&!Array.isArray(r)?r.orders:undefined;
 if(!data){data=examples();cl=exCl();orders=normalizeOrders(exOrders());save();return}
 orders=Array.isArray(ro)?normalizeOrders(ro):(data.some(x=>x.example)?normalizeOrders(exOrders()):[]);if(!Array.isArray(ro))setTimeout(save,0);
 if(r&&!Array.isArray(r)&&Array.isArray(r.checklist))cl=normalizeCl(r.checklist);
 else{cl=data.some(x=>x.example)?exCl():[];save()}}
function payload(){return {app:'ijo-sales',version:1,savedAt:new Date().toISOString(),bids:data,checklist:cl,orders,...stPayload(),...ctPayload(),...bcPayload(),...wnPayload(),...pcPayload(),...owPayload(),...wfPayload(),...ssPayload(),...brPayload(),...crPayload(),...lsPayload(),...cmPayload(),...ivPayload(),...dlPayload(),...slPayload(),...prPayload(),...sllPayload(),...xlPayload(),...rqPayload(),...trPayload(),...(typeof tfLabPayload==='function'?tfLabPayload():{}),...(typeof tfAliasPayload==='function'?tfAliasPayload():{}),...qsPayload(),...blPayload(),...ubPayload(),...dcPayload(),...snapPayload(),...plPayload(),...stkPayload()}}
function save(){dataVer++;if(typeof dlvSyncAll==='function')dlvSyncAll();if(typeof slSync==='function')slSync();const p=payload();
 // 큰 데이터를 한 번만 JSON으로 바꿔 실행 취소 비교와 파일 저장에 같이 씀 (예전: 실행 취소용 + IPC 복사 + 메인에서 들여쓰기 저장 = 세 번)
 const keep={};UNDO_KEEP.forEach(k=>{if(k in p){keep[k]=p[k];delete p[k]}});const body=JSON.stringify(p);undoTrackS(body);
 A.save(JSON.stringify(keep).slice(0,-1)+(Object.keys(keep).length&&body.length>2?',':'')+body.slice(1)).catch(e=>uiAlert('저장 실패: '+e));snapSched()}
function dday(s){const d=new Date(s.slice(0,10)+'T00:00'),t=new Date();t.setHours(0,0,0,0);return Math.round((d-t)/864e5)}
const ddLabel=n=>n===0?'D-day':n>0?'D-'+n:'D+'+(-n),tag=x=>x.example?'<span class="ex">예시</span>':'';
// 예전 '청구서' 페이지 → 매출 / 청구서 안의 청구서(또는 미수금) 탭
function goBillTab(){if(typeof slTab!=='undefined')slTab=typeof ubTab!=='undefined'&&ubTab==='unpaid'&&!(typeof blSel!=='undefined'&&blSel)?'unpaid':'bill'}
function go(p){if(p==='bill'){goBillTab();p='sales'}if(p!=='prod'||page!=='prod')pv=p==='prod'?pv:null;page=p;document.querySelectorAll('.page').forEach(e=>e.classList.toggle('on',e.id==='p_'+p));document.querySelectorAll('#side a').forEach(a=>a.classList.toggle('on',a.dataset.p===p));$('ptitle').textContent=PT[p];$('bidadd').style.display=p==='bids'?'':'none';render();if(p==='gsearch'&&window.gsRender){if(window.gsDirty)gsDirty();gsRender()}xlOnGo(p);if(A.fbRerun&&document.body.classList.contains('fbon'))setTimeout(A.fbRerun,60)}
document.querySelectorAll('#side a').forEach(a=>a.onclick=()=>{if(a.dataset.p==='outwork')owEd=null;if(a.dataset.p==='prod')pv=null;if(a.dataset.p==='settings')setSec='';go(a.dataset.p)});
function mv(k){cur=new Date(cur.getFullYear(),cur.getMonth()+k,1);render()}
function mvm(k){mcur=new Date(mcur.getFullYear(),mcur.getMonth()+k,1);render()}
function filtered(){const k=$('fk').value.trim().toLowerCase(),o=$('fo').value,s=$('fs').value;
 return data.filter(x=>(!o||x.org===o)&&(!s||x.status===s)&&(!k||[x.name,x.no,x.rep,x.org,...x.cos.map(c=>c.n)].join(' ').toLowerCase().includes(k))).sort((a,b)=>(a.open||'').localeCompare(b.open||''))}
function upList(){return data.filter(x=>x.open&&dday(x.open)>=0&&x.status==='진행중').sort((a,b)=>a.open.localeCompare(b.open))}
function upHTML(list){return list.length?list.map(x=>{const n=dday(x.open);return `<li onclick="view('${x.id}')"><span class="badge ${n===0?'hot':n<=3?'warm':''}">${ddLabel(n)}</span>${tag(x)}<b>${esc(x.name)}</b><br><small>${fdt(x.open)} · ${esc(x.org)}${x.price?' · '+won(x.price):''}</small></li>`}).join(''):'<li>예정된 개찰이 없습니다.</li>'}
function clChip(c){const od=!c.done&&c.due<ymd(new Date());return `<span class="chip clc${od?' od':''}${c.done?' dn':''}" title="${esc(c.title)}" onclick="event.stopPropagation();openCl('${c.id}')">☐ ${esc(c.title)}</span>`}
function calHTML(y,m,mini,mode){const pev=mode==='cl'?prodEvents():[];let h='일월화수목금토'.split('').map(d=>`<div class="dn">${d}</div>`).join('');
 const st=new Date(y,m,1-new Date(y,m,1).getDay()),today=new Date().toDateString(),sp=!mini&&($('spub')||{}).checked;
 for(let i=0;i<42;i++){const d=new Date(st.getFullYear(),st.getMonth(),st.getDate()+i),ds=ymd(d),cls=`c${d.getMonth()!==m?' o':''}${d.toDateString()===today?' t':''}`;
  const hits=data.filter(x=>x.open&&x.open.startsWith(ds));
  if(mini){h+=`<div class="${cls}${hits.length?' has':''}" ${hits.length?`onclick="view('${hits[0].id}')" title="${esc(hits.map(x=>x.name).join('\n'))}"`:''}>${d.getDate()}${hits.length?'<span class="dot"></span>':''}</div>`;continue}
  if(mode==='cl'){const its=calTg.cl?cl.filter(c=>c.due===ds):[];h+=`<div class="${cls}${csel===ds?' sel':''}" onclick="pickDay('${ds}')"><div>${d.getDate()}</div>${its.map(clChip).join('')}${prodChipsFor(ds,pev)}</div>`;continue}
  let c=hits.map(x=>`<span class="chip s${ST.indexOf(x.status)}" title="${esc(x.name)}" onclick="view('${x.id}')">${x.open.slice(11,16)} ${esc(x.name)}</span>`).join('');
  if(sp)data.forEach(x=>{if(x.pub&&x.pub.startsWith(ds))c+=`<span class="chip pub" onclick="view('${x.id}')">게시 ${esc(x.name)}</span>`});
  if(mode==='dash')c+=cl.filter(x=>x.due===ds).map(clChip).join('');
  h+=`<div class="${cls}"><div>${d.getDate()}</div>${c}</div>`}return h}
// 다시 그리기(render) 때문에 방금 클릭한 입력란이 새로 만들어져 클릭이 '안 먹는' 문제 방지: 같은 입력란을 찾아 포커스를 옮겨 줌
let _md=null;document.addEventListener('mousedown',e=>{_md={el:e.target,t:Date.now()}},true);
const FK_ATTR=['id','onchange','oninput','onkeydown','onblur','data-k','name','placeholder'];
function fieldKey(el){if(!el||!el.matches||!el.matches('input,textarea,select')||el.type==='button'||el.type==='file')return null;for(const a of FK_ATTR){const v=el.getAttribute(a);if(v)return {tag:el.tagName,a,v,i:[...document.querySelectorAll(el.tagName)].filter(x=>x.getAttribute(a)===v).indexOf(el)}}return null}
function fieldFind(k){const l=[...document.querySelectorAll(k.tag)].filter(x=>x.getAttribute(k.a)===k.v);return l[k.i]||l[0]||null}
function render(){const md=_md&&Date.now()-_md.t<1000?_md.el:null,ae=document.activeElement,k=md?fieldKey(md):fieldKey(ae),old=md||ae;
 _render();if(window.lrAfter)lrAfter();
 if(k&&old&&!old.isConnected){const n=fieldFind(k);if(n&&!n.disabled&&n.offsetParent!==null){const f=()=>{if(n.isConnected&&document.activeElement!==n){n.focus({preventScroll:true});if(n.setSelectionRange&&/^(text|search|tel|)$/.test(n.type||''))try{n.setSelectionRange(n.value.length,n.value.length)}catch(e){}}};f();setTimeout(f,0);if(md)_md={el:n,t:Date.now()}}}}
function _render(){
 if(page==='dash'){if(typeof renderKpiDash==='function')renderKpiDash();else{renderDash();slDashW()}}
 if(page==='sales')renderSales();
 if(page==='price')renderPrice();
 if(page==='stock')renderStock();
 if(page==='prod')renderProd();
 if(page==='stmt')renderStmt();
 if(page==='outwork')renderOutwork();
 if(page==='work')renderWork();
 if(page==='testrpt')renderTr();
 if(page==='quality')renderQuality();
 if(page==='contacts')renderContacts();if(page==='bidct')renderBidct();if(page==='worknote')renderWorknote();
 if(page==='settings'){setNav();renderSupplier();plSettings();rqSettings();snapSettings();blSettings()}
 if(page==='reqs')renderReqs();
 if(page==='check'){$('cym').textContent=`${ccur.getFullYear()}년 ${ccur.getMonth()+1}월`;$('ccal').innerHTML=calHTML(ccur.getFullYear(),ccur.getMonth(),false,'cl');
  const cats=[...new Set(['영업','생산','외주','출고','입찰','기타',...cl.map(c=>c.cat).filter(Boolean)])],cc=$('cc'),cv=cc.value;cc.innerHTML='<option value="">전체 분류</option>'+cats.map(c=>`<option>${esc(c)}</option>`).join('');cc.value=cv;
  const f=$('cf').value,l=cl.filter(c=>(!f||(f==='done')===c.done)&&(!cv||c.cat===cv)&&(!csel||c.due===csel)).sort((a,b)=>a.done-b.done||(a.due||'9').localeCompare(b.due||'9')||PR.indexOf(a.pri)-PR.indexOf(b.pri));
  $('ctgl').innerHTML=calToggleHTML();$('cdue').innerHTML=dueHTML();$('cday').innerHTML=csel?`<span class="badge">${csel}</span><button onclick="pickDay('${csel}')">날짜 선택 해제</button>`:'';
  {const pd=csel?prodDayHTML(csel):'';$('clist').innerHTML=(l.length?(pd?`<li class="sec">체크리스트 (${l.length})</li>`:'')+l.map(clItem).join(''):(pd?'':'<li>항목이 없습니다.</li>'))+pd}}
 if(page==='bids'){$('ym').textContent=`${cur.getFullYear()}년 ${cur.getMonth()+1}월`;$('cal').innerHTML=calHTML(cur.getFullYear(),cur.getMonth(),false);$('up').innerHTML=upHTML(upList());
  const orgs=[...new Set(data.map(x=>x.org).filter(Boolean))],fo=$('fo'),ov=fo.value;fo.innerHTML='<option value="">전체 수요기관</option>'+orgs.map(o=>`<option>${esc(o)}</option>`).join('');fo.value=ov;
  const f=filtered();$('tb').innerHTML=f.length?f.map(x=>`<tr class="r" onclick="view('${x.id}')"><td>${fdt(x.open)}</td><td>${tag(x)}${esc(x.name)}</td><td>${esc(x.no)}</td><td>${esc(x.org)}</td><td>${won(x.price)}</td><td>${esc(x.rep)}</td><td><span class="chip s${ST.indexOf(x.status)}" style="display:inline-block">${esc(x.status)}</span></td></tr>`).join(''):'<tr><td colspan="7">데이터가 없습니다.</td></tr>'}
 if(page==='bids'){document.querySelectorAll('.btab').forEach(e=>e.style.display=e.id==='bt_'+bt?'':'none');document.querySelectorAll('.tab').forEach(e=>e.classList.toggle('on',e.dataset.t===bt))}
 if(page==='bids'){const s=$('rs').value,r=data.filter(x=>x.status!=='진행중'&&(!s||x.status===s)).sort((a,b)=>(b.open||'').localeCompare(a.open||''));
  const c=k=>data.filter(x=>x.status===k).length;$('rsum').textContent=`개찰완료 ${c('개찰완료')} · 낙찰 ${c('낙찰')} · 유찰 ${c('유찰')}`;
  $('rtb').innerHTML=r.length?r.map(x=>`<tr class="r" onclick="view('${x.id}')"><td>${fdt(x.open)}</td><td>${tag(x)}${esc(x.name)}</td><td>${esc(x.org)}</td><td>${won(x.price)}</td><td>${esc(x.rep)}</td><td><span class="chip s${ST.indexOf(x.status)}" style="display:inline-block">${x.status}</span></td><td>${esc(x.result)}</td></tr>`).join(''):'<tr><td colspan="7">개찰 결과가 없습니다.</td></tr>'}
}
function view(id){const x=data.find(e=>e.id===id);if(!x)return;$('dt').textContent=(x.example?'[예시] ':'')+x.name;const tot=x.cos.reduce((a,c)=>a+(+c.s||0),0);
 $('dbody').innerHTML=`<dl class="dv"><dt>입찰공고번호</dt><dd>${esc(x.no)}</dd><dt>수요기관</dt><dd>${esc(x.org)}</dd><dt>게시일시</dt><dd>${fdt(x.pub)}</dd><dt>개찰일시</dt><dd>${fdt(x.open)} ${x.open?'('+ddLabel(dday(x.open))+')':''}</dd><dt>가격</dt><dd>${won(x.price)}</dd><dt>계약대표업체</dt><dd>${esc(x.rep)}</dd><dt>계약업체<br><small>(합계 ${tot}%)</small></dt><dd>${x.cos.map(c=>esc(c.n)+' — '+c.s+'%').join('\n')}</dd><dt>상태</dt><dd>${esc(x.status)}</dd><dt>개찰결과 메모</dt><dd>${esc(x.result)}</dd><dt>비고</dt><dd>${esc(x.memo)}</dd></dl>`;
 $('dfoot').innerHTML=`<button class="d" onclick="del('${id}')">삭제</button><button onclick="openForm('${id}')">수정</button><button onclick="dlg.close()">닫기</button>`;if(!dlg.open)dlg.showModal()}
async function del(id){if(await uiConfirm('삭제하시겠습니까?')){data=data.filter(e=>e.id!==id);save();dlg.close();render();toast('삭제했습니다')}}
function coRow(n='',s=''){return `<div class="cr"><input placeholder="업체명" value="${esc(n)}" class="cn"><input class="sh cs" type="number" step="0.01" placeholder="지분 %" value="${esc(s)}" oninput="chk()"><button type="button" onclick="this.parentNode.remove();chk()">✕</button></div>`}
function chk(){const v=[...document.querySelectorAll('.cs')].map(i=>+i.value||0),t=Math.round(v.reduce((a,b)=>a+b,0)*100)/100,w=$('sw');if(w){w.className=t===100?'ok':'warn';w.textContent=`지분율 합계: ${t}%`+(t===100?' ✓':' — 100%가 아닙니다!')}}
function openForm(id){const x=id?data.find(e=>e.id===id):{status:'진행중',cos:[]};$('dt').textContent=id?'공고 수정':'새 공고';
 $('dbody').innerHTML=`<div class="g"><label class="w">공고명 *<input id="f_name" value="${esc(x.name)}"></label><label>입찰공고번호<input id="f_no" value="${esc(x.no)}" placeholder="EX-BID-0001"></label><label>수요기관<input id="f_org" list="orgs" value="${esc(x.org)}"></label>
 <label>게시일시<input id="f_pub" type="datetime-local" value="${esc(x.pub)}"></label><label>개찰일시 *<input id="f_open" type="datetime-local" value="${esc(x.open)}"></label>
 <label>가격 (원)<input id="f_price" inputmode="numeric" value="${x.price?Number(x.price).toLocaleString('ko-KR'):''}" oninput="this.value=this.value.replace(/[^0-9]/g,'').replace(/\\B(?=(\\d{3})+(?!\\d))/g,',')"></label><label>계약대표업체<input id="f_rep" value="${esc(x.rep)}"></label>
 <div class="w"><div style="font-size:12px;color:#555">계약업체 / 지분율</div><div id="cos">${(x.cos.length?x.cos:[{n:'',s:''}]).map(c=>coRow(c.n,c.s)).join('')}</div><button type="button" onclick="$('cos').insertAdjacentHTML('beforeend',coRow());chk()">+ 업체 추가</button> <span id="sw"></span></div>
 <label>상태<select id="f_status">${ST.map(s=>`<option${s===x.status?' selected':''}>${s}</option>`).join('')}</select></label><label></label>
 <label class="w">개찰결과 메모<textarea id="f_result" rows="2">${esc(x.result)}</textarea></label><label class="w">비고<textarea id="f_memo" rows="2">${esc(x.memo)}</textarea></label></div>`;
 $('dfoot').innerHTML=`<button class="p" onclick="saveForm('${id||''}')">저장</button><button onclick="dlg.close()">취소</button>`;chk();if(!dlg.open)dlg.showModal();$('f_name').focus()}
async function saveForm(id){const g=k=>$('f_'+k).value.trim(),o={name:g('name'),no:g('no'),org:g('org'),pub:g('pub'),open:g('open'),price:+g('price').replace(/,/g,'')||0,rep:g('rep'),
 cos:[...document.querySelectorAll('#cos .cr')].map(r=>({n:r.querySelector('.cn').value.trim(),s:+r.querySelector('.cs').value||0})).filter(c=>c.n),status:g('status'),result:g('result'),memo:g('memo'),updated:now()};
 if(!o.name)return uiAlert('공고명을 입력하세요.');if(!o.open)return uiAlert('개찰일시를 입력하세요.');
 const t=o.cos.reduce((a,c)=>a+c.s,0);if(o.cos.length&&Math.round(t*100)!==10000&&!await uiConfirm(`지분율 합계가 ${t}%입니다. 그래도 저장할까요?`))return;
 if(id){const i=data.findIndex(e=>e.id===id);data[i]={...data[i],...o}}else data.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),example:false,...o});
 save();render();toast('저장했습니다');id?view(id):dlg.close()}
const stamp=()=>ymd(new Date());
// 백업: 저장 데이터 전체 + 첨부 파일(PDF·이미지) 내용(base64)을 함께 담아 다른 PC에서도 복원되게 (확장자는 path 에 그대로, mime 은 참고용)
const ATT_MIME={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'};
const attMime=p=>ATT_MIME[(String(p).match(/\.(\w+)$/)||[])[1]?.toLowerCase()]||'application/octet-stream';
async function bkFiles(k,l){if(!A.attRead)return l;return Promise.all(l.map(async f=>{const b=await A.attRead(k,f.path).catch(()=>null);return b?{...f,mime:attMime(f.path),data:b}:f}))}
async function bkRestore(k,l){if(!A.attWrite||!Array.isArray(l))return 0;let n=0;for(const f of l)if(f&&f.path&&typeof f.data==='string'){try{await A.attWrite(k,f.path,f.data);n++}catch(e){}}return n}
// 백업 = 데이터만 (첨부 파일 내용은 넣지 않음 — 첨부 파일이 많으면 저장 창이 뜨기 전에 몇 분씩 멈추거나 너무 커서 조용히 실패했음. 파일은 데이터 폴더에 그대로 있음)
async function exportJSON(){try{
 const p=await A.saveFile(`LEEJO영업관리_백업_${stamp()}.json`,JSON.stringify({app:'ijo-sales',version:1,savedAt:new Date().toISOString(),bids:data,checklist:cl,orders,...stPayload(),...ctPayload(),...bcPayload(),...wnPayload(),...pcPayload(),...owPayload(),...wfPayload(),...ssPayload(),...brPayload(),...crPayload(),...lsPayload(),...cmPayload(),...ivPayload(),...dlPayload(),...slPayload(),...prPayload(),...sllPayload(),...xlPayload(),...rqPayload(),...trPayload(),...(typeof tfLabPayload==='function'?tfLabPayload():{}),...(typeof tfAliasPayload==='function'?tfAliasPayload():{}),...qsPayload(),...blPayload(),...ubPayload(),...dcPayload(),...stkPayload()},null,2));if(p)toast('저장됨: '+p)}catch(e){uiAlert('백업 파일을 저장하지 못했어요.\n'+(e&&e.message||e))}}
async function importJSON(){const t=await A.openFile();if(t==null)return;let d;try{d=normalize(JSON.parse(t.replace(/^\uFEFF/,'')))}catch(e){d=null}
 if(!d)return uiAlert('올바른 백업 파일이 아닙니다.');let raw;try{raw=JSON.parse(t.replace(/^\uFEFF/,''))}catch(e){}const hasCl=raw&&!Array.isArray(raw)&&Array.isArray(raw.checklist),nc=hasCl?normalizeCl(raw.checklist):cl,hasO=raw&&!Array.isArray(raw)&&Array.isArray(raw.orders),no=hasO?normalizeOrders(raw.orders):orders;
 if(await uiConfirm(`공고 ${d.length}건${hasCl?`, 체크리스트 ${nc.length}건`:''}${hasO?`, 생산 오더 ${no.length}건`:''}을 불러옵니다. 현재 데이터(공고 ${data.length}건${hasCl?`, 체크리스트 ${cl.length}건`:''})를 대체할까요?${hasCl?'':'\n(체크리스트가 없는 예전 백업이라 현재 체크리스트는 그대로 둡니다)'}\n(현재 데이터는 자동 백업 폴더에 남아 있습니다)`)){data=d;cl=nc;orders=no;pv=null;stImport(raw);ctImport(raw);bcImport(raw);wnImport(raw);owImport(raw);pcImport(raw);wfImport(raw);ssImport(raw);brImport(raw);crImport(raw);cmImport(raw);ivImport(raw);dlImport(raw);slImport(raw);prImport(raw);sllImport(raw);xlImport(raw);rqImport(raw);qsImport(raw);trImport(raw);if(typeof tfLabLoad==='function')tfLabLoad(raw);blImport(raw);ubImport(raw);dcImport(raw);stkImport(raw);save();render();Promise.all([bkRestore('wf',raw.workOrderFiles),bkRestore('ss',raw.shipFiles),bkRestore('br',raw.bizRegs),bkRestore('dc',raw.documents)]).then(([a,b,c])=>toast('복원 완료'+(a+b+c?` (첨부 파일 ${a+b+c}개)`:'')))}}
async function exportCSV(){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',h=['공고명','입찰공고번호','수요기관','게시일시','개찰일시','가격','계약대표업체','계약업체(지분율)','지분율합계','상태','개찰결과','비고','예시'];
 const rows=[...data].sort((a,b)=>(a.open||'').localeCompare(b.open||'')).map(x=>[x.name,x.no,x.org,fdt(x.pub),fdt(x.open),x.price||'',x.rep,x.cos.map(c=>`${c.n} ${c.s}%`).join(' / '),x.cos.reduce((a,c)=>a+(+c.s||0),0),x.status,x.result,x.memo,x.example?'예시':''].map(q).join(','));
 const p=await A.saveFile(`공고일정_${stamp()}.csv`,'\uFEFF'+[h.map(q).join(','),...rows].join('\r\n'));if(p)toast('내보내기 완료: '+p)}
if(A.onFindBar)A.onFindBar(on=>document.body.classList.toggle('fbon',on));
const dlg=$('dlg');load();if(dlvSyncAll()|slSync())save();undoInit();crInit();A.info().then(i=>{$('dfile').textContent=i.file;$('dbk').textContent=i.backups;if(i.version){$('ver').textContent='v'+i.version;$('curver').textContent='v'+i.version}});go('dash');xlInit();rqInit();snapInit();

const UPD={checking:'새 버전 확인 중…',none:'최신 버전입니다',available:'새 버전 내려받는 중…',error:'업데이트 확인 실패(오프라인?)'};
if(A.onUpdate)A.onUpdate(d=>{$('updst').textContent=d.s==='progress'?`새 버전 내려받는 중… ${d.pct}%`:d.s==='ready'?`v${d.v} 준비 완료 — 재시작하면 적용돼요`:d.s==='available'?`v${d.v} 내려받는 중…`:(UPD[d.s]||'')});
async function checkUpd(){if(!A.checkUpdate)return toast('업데이트 기능을 사용할 수 없습니다');const r=await A.checkUpdate();if(r&&r.dev)toast('개발 모드에서는 업데이트를 확인하지 않습니다')}

function btab(t){bt=t;render()}
function mvd(k){dcur=new Date(dcur.getFullYear(),dcur.getMonth()+k,1);render()}
function mvc(k){ccur=new Date(ccur.getFullYear(),ccur.getMonth()+k,1);render()}
function pickDay(ds){csel=csel===ds?'':ds;$('cqd').value=csel;if(csel)$('cf').value='';render()}
function clItem(c){const td=ymd(new Date()),od=!c.done&&c.due&&c.due<td;
 return `<li class="${od?'od':''}${c.done?' dn':''}"><input type="checkbox" ${c.done?'checked':''} onchange="toggleCl('${c.id}')" title="완료"><div class="t" onclick="openCl('${c.id}')"><span class="pr pr${PR.indexOf(c.pri)}">${c.pri}</span>${c.cat?`<span class="cat">${esc(c.cat)}</span>`:''}${tag(c)}<b>${esc(c.title)}</b><br><small class="due">${c.due?(c.due===td?'오늘 마감':'마감 '+c.due+(od?' (지남)':'')):'마감일 없음'}${c.memo?' · '+esc(c.memo):''}</small></div></li>`}
function toggleCl(id){const c=cl.find(x=>x.id===id);if(!c)return;c.done=!c.done;c.updated=now();save();render();if(c.done)toast('완료했습니다 ✓')}
function quickAdd(i,d){const t=$(i).value.trim();if(!t){$(i).focus();return}cl.push({id:uid(),example:false,title:t,due:$(d).value||'',pri:'보통',cat:'',memo:'',done:false,updated:now()});save();$(i).value='';render();toast('추가했습니다')}
function openCl(id){const x=id?cl.find(e=>e.id===id):{title:'',due:csel||'',pri:'보통',cat:'',memo:'',done:false};if(!x)return;$('dt').textContent=id?'할 일 수정':'새 할 일';
 $('dbody').innerHTML=`<div class="g"><label class="w">할 일 *<input id="c_title" value="${esc(x.title)}"></label><label>마감일<input id="c_due" type="date" value="${esc(x.due)}"></label>
 <label>우선순위<select id="c_pri">${PR.map(p=>`<option${p===x.pri?' selected':''}>${p}</option>`).join('')}</select></label><label>분류<input id="c_cat" list="cats" value="${esc(x.cat)}"></label>
 <label style="flex-direction:row;align-items:center;gap:6px;font-size:14px"><input id="c_done" type="checkbox" ${x.done?'checked':''}> 완료</label><label class="w">메모<textarea id="c_memo" rows="3">${esc(x.memo)}</textarea></label></div>`;
 $('dfoot').innerHTML=(id?`<button class="d" onclick="delCl('${id}')">삭제</button>`:'')+`<button class="p" onclick="saveCl('${id||''}')">저장</button><button onclick="dlg.close()">취소</button>`;if(!dlg.open)dlg.showModal();$('c_title').focus()}
function saveCl(id){const o={title:$('c_title').value.trim(),due:$('c_due').value,pri:$('c_pri').value,cat:$('c_cat').value.trim(),memo:$('c_memo').value.trim(),done:$('c_done').checked,updated:now()};
 if(!o.title)return uiAlert('할 일을 입력하세요.');if(id){const i=cl.findIndex(e=>e.id===id);cl[i]={...cl[i],...o}}else cl.push({id:uid(),example:false,...o});save();render();dlg.close();toast('저장했습니다')}
async function delCl(id){if(await uiConfirm('이 할 일을 삭제할까요?')){cl=cl.filter(e=>e.id!==id);save();dlg.close();render();toast('삭제했습니다')}}

// ===== 생산 관리 =====
const PCOL=['#1f6feb','#1a7f37','#d4620a','#8250df','#0f8a8a','#c2255c'],pcol=i=>PCOL[i%PCOL.length];
function num(n){return (+n||0).toLocaleString('ko-KR')}function sum(p){return p.ships.reduce((a,s)=>a+(+s.qty||0),0)}
const pct=v=>(v>0?'+':'')+v.toFixed(1)+'%';
function progress(o){const last=o.procs[o.procs.length-1],cur=[...o.procs].reverse().find(p=>p.ships.length);
 const fin=last?sum(last):0,dl=dlvOn(o)?dlvSum(o):null,dq=dl||0;return {cur,fin,dq,rate:o.qty?dq/o.qty*100:0,last,dl,stock:dl==null?null:fin-dl}} // 진행 막대(rate) = 최종 납품 합계 ÷ 발주량
// 최종 납품: 줄이 있으면 그 합계가 오더 완료 수량(매출·청구서 연동도 이 줄 기준), 재고 = 최종 공정 출고 − 최종 납품
function dlvOn(o){return !!(o&&o.dlv&&o.dlv.length)}function dlvSum(o){return (o.dlv||[]).reduce((a,s)=>a+(+s.qty||0),0)}
// 최종 납품 자동 줄: 마지막 공정 출고 줄마다 같은 납품일·납품량 줄(src=출고 줄 id, auto). 사용자가 납품일·납품량을 고치면 auto 해제(다시 안 덮어씀),
// 지우면 dlvSkip에 넣어 다시 안 만듦. [+ 납품]·거래명세서 줄은 건드리지 않음. 마지막 공정이 바뀌면 auto 줄만 새 마지막 공정 기준으로.
// 처음 한 번(dlvV 없음): 최종 납품이 비어 있으면 그대로 자동, 이미 줄이 있으면 지금 출고 줄은 자동으로 만들지 않음(기존 줄 = 직접 입력)
function dlvSync(o){if(!o||!Array.isArray(o.procs))return false;const L=o.procs[o.procs.length-1],sh=L?L.ships:[],b=JSON.stringify([o.dlv,o.dlvSkip,o.dlvV]);if(!o.dlv)o.dlv=[];
 if(!o.dlvV){if(o.dlv.length)o.dlvSkip=[...new Set([...(o.dlvSkip||[]),...sh.map(x=>x.id)])];o.dlvV=1}
 const all=new Set(o.procs.flatMap(p=>p.ships.map(x=>x.id)));if(o.dlvSkip){o.dlvSkip=o.dlvSkip.filter(id=>all.has(id));if(!o.dlvSkip.length)delete o.dlvSkip}
 const byId=new Map(sh.map(x=>[x.id,x]));{const keep=o.dlv.filter(r=>{if(!r.auto||byId.has(r.src))return true;if(typeof ssOf==='function'&&ssOf(r.id)){delete r.auto;return true}return false});o.dlv.splice(0,o.dlv.length,...keep)} // 거래명세서 파일이 붙은 줄은 남김(직접 입력으로)
 o.dlv.forEach(r=>{if(r.auto){const x=byId.get(r.src);r.date=x.date||'';r.qty=+x.qty||0}});
 const has=new Set(o.dlv.map(r=>r.src).filter(Boolean)),skip=new Set(o.dlvSkip||[]);
 sh.forEach(x=>{if(has.has(x.id)||skip.has(x.id))return;const rec={id:uid(),date:x.date||'',qty:+x.qty||0,memo:'',src:x.id,auto:true};let at=o.dlv.findIndex(r=>(r.date||'')>(rec.date||''));if(at<0)at=o.dlv.length;o.dlv.splice(at,0,rec)});
 return JSON.stringify([o.dlv,o.dlvSkip,o.dlvV])!==b}
function dlvSyncAll(){let c=false;(typeof orders!=='undefined'?orders:[]).forEach(o=>{if(dlvSync(o))c=true});return c}
function finalShips(o){return dlvOn(o)?o.dlv:(o.procs.length?o.procs[o.procs.length-1].ships:[])}
function stockTxt(g,u){return g.stock==null?'-':`<span class="${g.stock<0?'neg':''}">${num(g.stock)}${u?' '+esc(u):''}</span>`}
function renderProd(){const v=pv&&orders.find(o=>o.id===pv);$('pl_wrap').style.display=v?'none':'';$('pd_wrap').style.display=v?'':'none';
 $('ptitle').textContent=v?'생산 관리 › '+v.no:'생산 관리';if(v)return renderOrder(v);
 const cs=[...new Set(orders.map(o=>o.client).filter(Boolean))],pc=$('pc'),cv=pc.value;pc.innerHTML='<option value="">전체 거래처</option>'+cs.map(c=>`<option>${esc(c)}</option>`).join('');pc.value=cv;
 const k0=$('pk').value.trim().toLowerCase(),st=$('pst').value,jmp=pkIsNo(k0),k=jmp?'':k0; // 오더번호면 거르지 않고 목록에서 찾아 줌
 let l=orders.filter(o=>{const g=progress(o);return (!cv||o.client===cv)&&(!st||(st==='dv'?!!o.delivered:st==='ndv'?!o.delivered:(st==='done')===(g.rate>=100)))&&(!k||[o.no,o.item,o.fabric,o.color,o.client,o.note,...o.procs.flatMap(p=>[p.name,p.vendor])].join(' ').toLowerCase().includes(k))});lsBar('prod');l=lsSort('prod',l,o=>o);
 const hit=jmp?l.filter(o=>pkNoHas(o,k0)).map(o=>o.id):[],mv=pkSync(k0,hit),hs=new Set(hit);
 $('ptb').innerHTML=l.length?l.map(o=>{const g=progress(o);return `<tr class="r${o.delivered?' dlv':''}${hs.has(o.id)?' pkhit':''}${hit[PK.i]===o.id?' pkcur':''}" data-oid="${o.id}" onclick="openDetail('${o.id}')">${lbCk(o.id)}<td><b>${esc(o.no)}</b></td><td>${esc(o.client)}</td><td>${tag(o)}${esc(o.item)}${o.fabric?`<br><small class="muted">${esc(o.fabric)}</small>`:''}</td><td>${o.lines.map(l=>`<div class="ln">${esc(l.color)||'-'}</div>`).join('')}</td><td style="text-align:right">${o.lines.map(l=>`<div class="ln">${num(l.qty)} ${esc(l.unit)}</div>`).join('')}${o.lines.length>1&&!o.mixedUnit?`<div class="ln tot">계 ${num(o.qty)} ${esc(o.unit)}</div>`:''}</td><td class="dt">${esc(o.date)}</td><td class="dt">${esc(o.due)}</td>
  <td>${g.cur?`<span class="badge" style="background:${pcol(o.procs.indexOf(g.cur))};color:#fff">${esc(g.cur.name)}</span><small>${num(sum(g.cur))} ${esc(o.unit)}</small>`:'<small class="muted">출고 없음</small>'}</td>
  <td>${dlvHTML(o,g)}</td><td style="text-align:right" data-x="${g.stock==null?'':num(g.stock)}">${g.stock==null?'<small class="muted">-</small>':stockTxt(g)}</td><td><div class="bar"><i class="${g.rate>=100?'full':''}" style="width:${Math.min(100,g.rate)}%"></i></div><small>${num(g.dq)} / ${num(o.qty)} (${g.rate.toFixed(1)}%)</small></td></tr>`}).join(''):'<tr><td colspan="12">생산 오더가 없습니다. [+ 추가]로 등록하세요.</td></tr>';pkShow(jmp,hit,mv)}
/* 생산 관리 검색: 오더번호처럼 생긴 검색어(영문·숫자·-, 숫자 2자리 이상, 4자 이상)가 오더번호와 맞으면 목록을 거르지 않고
   그 줄로 스크롤 + 노란 강조(검색어를 지울 때까지). 여러 개면 Enter/↓ 다음, Shift+Enter/↑ 이전. 그 밖의 검색어는 예전처럼 거름 */
const PK={q:'',i:0,ids:''};
function pkN(s){return String(s||'').toLowerCase().replace(/\s+/g,'')}
function pkNoHas(o,q){return pkN(o.no).includes(pkN(q))}
function pkIsNo(q){q=pkN(q);return q.length>=4&&/^[0-9a-z_./-]+$/.test(q)&&/\d{2}/.test(q)&&orders.some(o=>pkNoHas(o,q))}
function pkSync(q,hit){const ids=hit.join(',');if(q!==PK.q){PK.q=q;PK.i=0;PK.ids=ids;return true}if(ids!==PK.ids){const cur=PK.ids.split(',')[PK.i];PK.ids=ids;PK.i=Math.max(0,hit.indexOf(cur))}if(PK.i>=hit.length)PK.i=0;return false}
function pkShow(jmp,hit,mv){const n=$('pk_n'),x=$('pk_x');if(x)x.style.display=$('pk').value?'block':'none';if(n){n.textContent=jmp?(hit.length?`${PK.i+1} / ${hit.length}`:'목록에 없음 (필터 확인)'):'';n.title=jmp&&hit.length>1?'Enter·↓ 다음 / Shift+Enter·↑ 이전':''}if(jmp&&mv&&hit.length)pkGo()}
function pkGo(){const id=PK.ids.split(',')[PK.i];if(!id)return;document.querySelectorAll('#ptb tr.pkcur').forEach(t=>t.classList.remove('pkcur'));const tr=document.querySelector(`#ptb tr[data-oid="${id}"]`);if(!tr)return;tr.classList.add('pkcur');tr.scrollIntoView({block:'center'});const n=$('pk_n');if(n&&PK.ids)n.textContent=`${PK.i+1} / ${PK.ids.split(',').length}`}
function pkKey(e){if(e.isComposing||!pkIsNo($('pk').value.trim().toLowerCase())||!PK.ids)return;const n=PK.ids.split(',').length,d=(e.key==='Enter'&&!e.shiftKey)||e.key==='ArrowDown'?1:(e.key==='Enter'&&e.shiftKey)||e.key==='ArrowUp'?-1:0;if(!d)return;e.preventDefault();PK.i=(PK.i+d+n)%n;pkGo()}
function pkClear(){$('pk').value='';PK.q='';PK.ids='';PK.i=0;render();$('pk').focus()}
function dlvHTML(o,g){return `<label class="dlvc" onclick="event.stopPropagation()" title="오더 완료 체크${g.dl!=null?' · 최종 납품':''}"><input type="checkbox" ${o.delivered?'checked':''} onchange="toggleDelivered('${o.id}',this.checked)"> <span>${g.dl!=null?num(g.dl)+' '+esc(o.unit):g.last?num(g.fin)+' '+esc(o.unit):'-'}</span></label>`}
function toggleDelivered(id,v){const o=orders.find(x=>x.id===id);if(!o)return;o.delivered=!!v;save();render()}
function openDetail(id){pv=id;render();$('content').scrollTop=0}
function renderOrder(o){const g=progress(o);let prev=null;
 const head=`<div class="card"><div style="display:flex;gap:8px;margin-bottom:12px"><button data-back onclick="pv=null;render()">◀ 목록</button><span style="flex:1"></span><button class="d" onclick="delOrder('${o.id}')">삭제</button><button class="p" onclick="openOrder('${o.id}')">수정</button></div>
 <div class="oh">${[['오더번호',esc(o.no)],['품목',tag(o)+esc(o.item)],['아이템명',esc(o.fabric)],['색상 / 발주량',o.lines.map(l=>`<span class="cln">${esc(lineTxt(l))}</span>`).join('')+(o.lines.length>1&&!o.mixedUnit?`<small>합계 ${num(o.qty)} ${esc(o.unit)}</small>`:'')],['거래처',esc(o.client)],['발주일',esc(o.date)],['납기일',esc(o.due||'')]].map(([k,v])=>`<div><div class="k">${k}</div><div class="v">${v||'-'}</div></div>`).join('')}
 <div><div class="k">오더 완료</div><div class="v">${dlvHTML(o,g)}</div></div>${g.dl!=null?`<div><div class="k">재고</div><div class="v">${stockTxt(g,o.unit)}</div></div>`:''}<div class="pg"><div class="k">최종 납품</div><div class="bar"><i class="${g.rate>=100?'full':''}" style="width:${Math.min(100,g.rate)}%"></i></div><small>${num(g.dq)} / ${num(o.qty)} ${esc(o.unit)} (${g.rate.toFixed(1)}%)</small></div></div>${o.note?`<div class="ohn"><div class="k">비고</div><div class="v neg">${esc(o.note)}</div></div>`:''}</div>`;
 const body=o.procs.map((p,i)=>{const s=sum(p),base=prev==null?o.qty:prev,chg=prev?((s-prev)/prev*100):null,exp=p.shrink!=null&&!isRaw(p)&&base?base*(1-p.shrink/100):null;prev=s;
  const pc=pcol(i);return `<div class="pc" style="border-left:4px solid ${pc}"><div class="pch"><span class="no" style="background:${pc}">${i+1}</span><b style="color:${pc}">${esc(p.name)||'(공정명 없음)'}</b><span class="kv"><span class="k">가공 업체</span><b style="color:${pc}">${esc(p.vendor)||'-'}</b></span><span class="kv"><span class="k">가공 축</span><b style="color:${pc}">${p.shrink!=null&&!isRaw(p)?p.shrink+'%':'-'}</b></span><span class="sp"></span><button onclick="owNew('${o.id}','${p.id}')" title="이 공정의 외주작업의뢰서 작성">+ 외주작업의뢰서${owFor(o.id,p.id).length?` (${owFor(o.id,p.id).length})`:''}</button><button class="p" onclick="addShip('${o.id}','${p.id}')" title="출고 추가">+ 출고</button></div>
  <table class="st" style="min-width:0;width:100%;table-layout:fixed"><colgroup><col style="width:196px"><col style="width:170px"><col style="width:170px"><col><col style="width:44px"></colgroup><thead><tr><th style="text-align:center">출고일</th><th style="text-align:center">출고량 (${esc(o.unit)})</th><th style="text-align:center">거래명세서</th><th>메모</th><th></th></tr></thead><tbody>
  ${p.ships.map((x,j,a)=>`<tr ${dsRow('sh:'+p.id,j)}><td><div class="shmv">${dsH('sh:'+p.id,j,'moveShipTo',[o.id,p.id],a.length)}<input type="date" value="${esc(x.date)}" onchange="editShip('${o.id}','${p.id}','${x.id}','date',this.value)"></div></td><td><input class="num" inputmode="numeric" value="${x.qty?num(x.qty):''}" onchange="editShip('${o.id}','${p.id}','${x.id}','qty',this.value)" onkeydown="shQtyKey(event,'${o.id}','${p.id}','${x.id}',this)"></td>${ssCell(o.id,p.id,x.id)}<td><input data-shm="${x.id}" value="${esc(x.memo)}" onchange="editShip('${o.id}','${p.id}','${x.id}','memo',this.value)"></td><td><button onclick="delShip('${o.id}','${p.id}','${x.id}')" title="삭제">✕</button></td></tr>`).join('')||'<tr><td colspan="5" class="muted">출고 내역이 없습니다. [+ 출고]로 추가하세요.</td></tr>'}
  </tbody><tfoot><tr><td style="text-align:center">소계</td><td style="text-align:center">${num(s)}</td><td colspan="2"></td></tr></tfoot></table></div>`}).join('')||'<p class="muted">가공 공정이 없습니다. [수정]에서 공정을 추가하세요.</p>';
 $('pd_wrap').innerHTML=head+`<div class="ofg">${stmtsForOrder(o)}${feeCard(o)}</div>`+`<div class="card"><h2>가공 공정 / 출고 내역</h2>${body}${dlvBlock(o,g)}</div>`;ohFit()}
function dlvBlock(o,g){const D=o.dlv||[];return `<div class="pc pcdl"><div class="pch"><span class="no">납품</span><b>최종 납품</b><span class="kv"><span class="k">수량</span><b class="dq">${D.length?num(dlvSum(o))+(o.unit?' '+esc(o.unit):''):'-'}</b></span><span class="kv"><span class="k">재고</span><b>${stockTxt(g,o.unit)}</b></span><span class="sp"></span><button class="p" onclick="addDlv('${o.id}')" title="납품 추가">+ 납품</button></div>
  <table class="st" style="min-width:0;width:100%;table-layout:fixed"><colgroup><col style="width:196px"><col style="width:170px"><col style="width:170px"><col><col style="width:44px"></colgroup><thead><tr><th style="text-align:center">납품일</th><th style="text-align:center">납품량 (${esc(o.unit)})</th><th style="text-align:center">거래명세서</th><th>메모</th><th></th></tr></thead><tbody>
  ${D.map((x,j,a)=>`<tr ${dsRow('dl:'+o.id,j)}><td><div class="shmv">${dsH('dl:'+o.id,j,'moveDlvTo',[o.id],a.length)}<input type="date" value="${esc(x.date)}" onchange="editDlv('${o.id}','${x.id}','date',this.value)"></div></td><td><input class="num" inputmode="numeric" value="${x.qty?num(x.qty):''}" onchange="editDlv('${o.id}','${x.id}','qty',this.value)" onkeydown="dlQtyKey(event,'${o.id}','${x.id}',this)"></td>${ssCell(o.id,'dlv',x.id)}<td><input data-shm="${x.id}" value="${esc(x.memo)}" onchange="editDlv('${o.id}','${x.id}','memo',this.value)"></td><td><button onclick="delDlv('${o.id}','${x.id}')" title="삭제">✕</button></td></tr>`).join('')||'<tr><td colspan="5" class="muted">납품 내역이 없습니다.</td></tr>'}
  </tbody><tfoot><tr><td style="text-align:center">소계</td><td style="text-align:center">${D.length?num(g.dl):'-'}</td><td colspan="3"></td></tr></tfoot></table></div>`}
// 오더 상세 머리줄: 줄바꿈 없이 '최종 납품' 막대를 같은 줄 오른쪽에 유지. 칸 간격·값 글자(12px, 머리글과 같은 크기)는 어떤 창 폭에서도 그대로.
// 넘치면 ① 긴 값(200px 넘는 칸)만 최대 폭 240px 안에서 줄바꿈 ② 최대 폭을 10px씩 줄여 더 여러 줄로(140px까지)
// ③ 막대 최소 폭 220→160px ④ 최대 폭 140→100px ⑤ 그래도 모자라면 최대 폭 140px·막대 200px로 두고 카드를 넓혀 화면 가로 스크롤
const OH_LFS=12,OH_LMAX=240,OH_LMID=140,OH_LMIN=100,OH_LONG=200,OH_PGMIN=160;let ohRO=null;
function ohFit(){const oh=document.querySelector('#pd_wrap .oh');if(!oh)return;const card=oh.parentElement,pg=oh.querySelector('.pg');
 const F=[...oh.children].filter(d=>d!==pg&&d.querySelector('.v')&&!d.querySelector('.dlvc'));
 card.style.minWidth='';if(pg)pg.style.minWidth='';F.forEach(d=>{d.classList.remove('ohl');d.style.maxWidth='';d.querySelector('.v').style.fontSize=''});
 const over=()=>oh.scrollWidth>oh.clientWidth+1,W=d=>d.getBoundingClientRect().width;
 if(over()){const L=[];
  for(const [d] of F.map(d=>[d,W(d)]).filter(x=>x[1]>OH_LONG).sort((a,b)=>b[1]-a[1])){d.classList.add('ohl');d.style.maxWidth=OH_LMAX+'px';d.querySelector('.v').style.fontSize=OH_LFS+'px';L.push(d);if(!over())break}
  for(let m=OH_LMAX-10;m>=OH_LMID&&over();m-=10)L.forEach(d=>d.style.maxWidth=m+'px');
  if(over()&&pg)for(let m=210;m>=OH_PGMIN&&over();m-=10)pg.style.minWidth=m+'px';
  for(let m=OH_LMID-10;m>=OH_LMIN&&over();m-=10)L.forEach(d=>d.style.maxWidth=m+'px');
  if(over()){L.forEach(d=>d.style.maxWidth=OH_LMID+'px');if(pg)pg.style.minWidth='200px'}}// 어차피 안 들어가면 읽기 좋은 상태(최대 폭 140px, 막대 200px)로 두고 가로 스크롤
 if(over())card.style.minWidth=Math.ceil(card.getBoundingClientRect().width+oh.scrollWidth-oh.clientWidth)+'px';
 if(!ohRO&&window.ResizeObserver){ohRO=new ResizeObserver(()=>{if(ohRO._t)return;ohRO._t=requestAnimationFrame(()=>{ohRO._t=0;ohFit()})})}
 if(ohRO&&ohRO._el!==oh){ohRO.disconnect();ohRO.observe(oh);ohRO._el=oh}}
const findP=(oid,pid)=>{const o=orders.find(x=>x.id===oid);return [o,o&&o.procs.find(p=>p.id===pid)]};
function touch(o){o.updated=now();save();render()}
function addShip(oid,pid){const [o,p]=findP(oid,pid);if(!p)return;p.ships.push({id:uid(),date:ymd(new Date()),qty:0,memo:''});touch(o);setTimeout(()=>{const ins=[...document.querySelectorAll('#pd_wrap .pc')][o.procs.indexOf(p)]?.querySelectorAll('tbody tr:last-child input');if(ins&&ins[0])ins[0].focus()},0)}
// 출고량에서 Tab/Enter → 같은 줄 메모로 (첨부 칸 건너뜀). Shift+Tab은 기본 동작
function shQtyKey(e,oid,pid,sid,el){if(e.isComposing||!(e.key==='Enter'||e.key==='Tab'&&!e.shiftKey))return;e.preventDefault();const [,p]=findP(oid,pid),s=p&&p.ships.find(x=>x.id===sid);
 if(s&&el.value!==(s.qty?num(s.qty):''))editShip(oid,pid,sid,'qty',el.value);const go=()=>{const m=document.querySelector(`#pd_wrap [data-shm="${sid}"]`);if(m&&document.activeElement!==m){m.focus();m.select()}};go();setTimeout(go,0);requestAnimationFrame(go)}
// (예전) 순서 버튼 공용 — 화면에서는 끌어서 옮기기(dragsort.js)로 바뀜
function editShip(oid,pid,sid,k,v){const [o,p]=findP(oid,pid),s=p&&p.ships.find(x=>x.id===sid);if(!s)return;s[k]=k==='qty'?(+String(v).replace(/[^0-9.\-]/g,'')||0):v;touch(o)}
async function delShip(oid,pid,sid){const [o,p]=findP(oid,pid);if(!p||!await uiConfirm('이 출고 내역을 삭제할까요?'))return;await ssOnShipDelete(sid);p.ships=p.ships.filter(x=>x.id!==sid);touch(o)}
function findO(id){return orders.find(x=>x.id===id)}
function addDlv(oid){const o=findO(oid);if(!o)return;if(!o.dlv)o.dlv=[];o.dlv.push({id:uid(),date:ymd(new Date()),qty:0,memo:''});touch(o);setTimeout(()=>{const ins=document.querySelector('#pd_wrap .pcdl tbody tr:last-child input');if(ins)ins.focus()},0)}
function editDlv(oid,id,k,v){const o=findO(oid),s=o&&(o.dlv||[]).find(x=>x.id===id);if(!s)return;s[k]=k==='qty'?(+String(v).replace(/[^0-9.\-]/g,'')||0):v;if(k!=='memo')delete s.auto;touch(o)}
// 끌어서 순서 바꾸기 (dragsort.js): 저장 한 번 → Ctrl+Z 한 번
function moveShipTo(oid,pid,from,to){const [o,p]=findP(oid,pid);if(p&&arrMove(p.ships,from,to))touch(o)}
function moveDlvTo(oid,from,to){const o=findO(oid);if(o&&o.dlv&&arrMove(o.dlv,from,to))touch(o)}
async function delDlv(oid,id){const o=findO(oid);if(!o||!await uiConfirm('이 납품 내역을 삭제할까요?'))return;await ssOnShipDelete(id);const r=(o.dlv||[]).find(x=>x.id===id);if(r&&r.src)o.dlvSkip=[...new Set([...(o.dlvSkip||[]),r.src])];o.dlv=(o.dlv||[]).filter(x=>x.id!==id);touch(o)}
function dlQtyKey(e,oid,id,el){if(e.isComposing||!(e.key==='Enter'||e.key==='Tab'&&!e.shiftKey))return;e.preventDefault();const o=findO(oid),s=o&&(o.dlv||[]).find(x=>x.id===id);
 if(s&&el.value!==(s.qty?num(s.qty):''))editDlv(oid,id,'qty',el.value);const go=()=>{const m=document.querySelector(`#pd_wrap [data-shm="${id}"]`);if(m&&document.activeElement!==m){m.focus();m.select()}};go();setTimeout(go,0);requestAnimationFrame(go)}
// 오더 삭제 (목록 일괄 '삭제 (N)'·상세 [삭제] 공통). 연동 데이터가 있으면 [개별 삭제](오더만) · [일괄 삭제](연동 데이터까지) · [취소]
// 일괄 삭제: 그 오더의 매출 관리 행(같은 오더번호, 남는 오더와 겹치지 않는 것), 잠기지 않은 청구서의 그 오더 줄, 거래명세서, 외주작업의뢰서, 첨부 파일 연결(파일 자체는 남김 → 실행 취소 가능)
// 청구완료(잠금) 청구서는 손대지 않음. 한 번의 저장 → Ctrl+Z 한 번으로 모두 되돌림
function ordLinks(l){const ids=new Set(l.map(o=>o.id)),keepNo=new Set(orders.filter(o=>!ids.has(o.id)).map(o=>blNk(o.no))),nos=new Set(l.map(o=>blNk(o.no)).filter(k=>k&&!keepNo.has(k))),R={sl:[],bl:[],lk:[],st:[],wf:[],ss:[],ow:[]},hit=new Set();
 const own=x=>{const r=String(x.ref||'').split('|')[0];return l.find(o=>o.id===r)||(x.orderNo&&nos.has(blNk(x.orderNo))?l.find(o=>blNk(o.no)===blNk(x.orderNo)):null)};
 sales.forEach(x=>{const k=blNk(x.orderNo);if(k&&nos.has(k)){R.sl.push(x);hit.add(l.find(o=>blNk(o.no)===k).id)}});
 Object.values(bills).forEach(b=>{if(b.locked){if(((b.frozen&&b.frozen.lines)||b.lines||[]).some(x=>own(x)))R.lk.push(b);return}(b.lines||[]).forEach(x=>{const o=own(x);if(o){R.bl.push(x);hit.add(o.id)}})});
 stmts.forEach(s=>{if(ids.has(s.orderId)){R.st.push(s);hit.add(s.orderId)}});
 (typeof wfFiles!=='undefined'?wfFiles:[]).forEach(f=>{if(ids.has(f.orderId)&&!['tr','qs'].includes(f.kind)){R.wf.push(f);hit.add(f.orderId)}});
 (typeof shipFiles!=='undefined'?shipFiles:[]).forEach(f=>{if(ids.has(f.orderId)){R.ss.push(f);hit.add(f.orderId)}});
 (typeof owReqs!=='undefined'?owReqs:[]).forEach(r=>{if(ids.has(r.orderId)){R.ow.push(r);hit.add(r.orderId)}});
 return {R,n:hit.size}}
async function ordDelete(l){if(!l.length)return false;const {R,n}=ordLinks(l),one=l.length===1;
 const T=[['sl','매출 / 청구서','행'],['bl','청구서','줄'],['st','거래명세서','건'],['ow','외주작업의뢰서','건'],['wf','작업의뢰서·발주서 파일','개'],['ss','거래명세서 파일','개']].filter(([k])=>R[k].length).map(([k,t,u])=>`· ${t} ${R[k].length}${u}`);
 let all=false;
 if(!n){if(!await uiConfirm(one?`오더 ${l[0].no}을(를) 출고 내역과 함께 삭제할까요?`:`선택한 ${l.length}건을 삭제할까요?`,'삭제'))return false}
 else{const c=await uiChoice(`${one?`오더 ${l[0].no}은(는)`:`선택한 ${l.length}건 중 ${n}건은`} 다른 카테고리와 연동되어 있습니다.\n${T.join('\n')}${R.lk.length?`\n· 청구완료 청구서 ${R.lk.length}건은 그대로 둬요`:''}\n정말 삭제할까요?`,[{t:'개별 삭제'},{t:'일괄 삭제',c:'d'}]);if(c<0)return false;all=c===1}
 const ids=new Set(l.map(o=>o.id));orders=orders.filter(o=>!ids.has(o.id));
 if(all){const del=a=>{const S=new Set(a);return x=>!S.has(x)};sales=sales.filter(del(R.sl));Object.values(bills).forEach(b=>{if(!b.locked)b.lines=b.lines.filter(del(R.bl))});stmts=stmts.filter(del(R.st));
  if(typeof stEd!=='undefined'&&stEd&&R.st.some(s=>s.id===stEd.id))stEd=null;owReqs=owReqs.filter(del(R.ow));if(typeof owEd!=='undefined'&&owEd&&R.ow.some(r=>r.id===owEd.id))owEd=null;wfFiles=wfFiles.filter(del(R.wf));shipFiles=shipFiles.filter(del(R.ss))}
 ids.forEach(id=>lbSel.delete(id));if(pv&&ids.has(pv))pv=null;save();render();toast(`${one?'':l.length+'건을 '}삭제했습니다${all?' (연동 데이터 포함)':''}`);return true}
async function bulkDelOrders(){await ordDelete(orders.filter(o=>lbSel.has(o.id)))}
function bulkCopyOrders(){const l=orders.filter(o=>lbSel.has(o.id));if(!l.length)return;const used=new Set(orders.map(o=>String(o.no).trim())),t=now();
 l.forEach(o=>{let no=o.no+'-복사',k=2;while(used.has(no))no=o.no+'-복사'+(k++);used.add(no);
  const c=JSON.parse(JSON.stringify(o));['dlv','dlvSkip','dlvV'].forEach(f=>delete c[f]);
  Object.assign(c,{id:uid(),example:false,no,delivered:false,updated:t,dlv:[],procs:(o.procs||[]).map(p=>({...JSON.parse(JSON.stringify(p)),id:uid(),ships:[]}))});
  const n=normalizeOrders([c])[0];orders.splice(orders.indexOf(o)+1,0,n)});
 lbSel.clear();save();render();toast(`${l.length}건을 복사했습니다`)}
async function delOrder(id){const o=orders.find(x=>x.id===id);if(o)await ordDelete([o])}
let fprocs=[];
const isRaw=p=>String(p.name||'').trim()==='생지';
function rawSync(i,el){const p=fprocs[i],s=el.parentNode.querySelector('.shk');if(isRaw(p)){p.shrink=null;s.value='';s.disabled=true}else s.disabled=false}
function procRows(){fprocs.forEach(p=>{if(isRaw(p))p.shrink=null});$('fprocs').innerHTML=fprocs.map((p,i)=>`<div class="prow" ${dsRow('fp',i)}>${dsH('fp',i,'mvProcTo',[],fprocs.length)}<span class="n">${i+1}</span><input placeholder="공정" list="procs" value="${esc(p.name)}" oninput="fprocs[${i}].name=this.value;rawSync(${i},this)"><input placeholder="가공 업체" value="${esc(p.vendor)}" oninput="fprocs[${i}].vendor=this.value"><input type="number" step="0.1" class="shk" ${isRaw(p)?'disabled':''} value="${isRaw(p)?'':(p.shrink??'')}" oninput="fprocs[${i}].shrink=this.value"><span class="pbtn"><button type="button" onclick="rmProc(${i})">✕</button></span></div>`).join('')||'<p class="muted">공정이 없습니다.</p>'}
function mvProcTo(from,to){if(arrMove(fprocs,from,to))procRows()}
async function rmProc(i){const p=fprocs[i];if(p.ships&&p.ships.length&&!await uiConfirm(`'${p.name||'이 공정'}'에 출고 내역 ${p.ships.length}건이 있습니다. 공정과 출고 내역을 함께 삭제할까요?\n(저장을 눌러야 실제로 반영됩니다)`))return;fprocs.splice(i,1);procRows()}
let flines=[];
const fmtN=v=>String(v).replace(/[^0-9]/g,'').replace(/\B(?=(\d{3})+(?!\d))/g,',');
function lineRows(){$('flines').innerHTML=flines.map((l,i)=>`<div class="lrow"><input placeholder="색상" value="${esc(l.color)}" oninput="flines[${i}].color=this.value"><input inputmode="numeric" placeholder="발주량" value="${l.qty?num(l.qty):''}" oninput="this.value=fmtN(this.value);flines[${i}].qty=+this.value.replace(/,/g,'')||0"><select onchange="flines[${i}].unit=this.value">${UNITS.map(u=>`<option${u===l.unit?' selected':''}>${u}</option>`).join('')}</select><button type="button" title="삭제" onclick="flines.splice(${i},1);if(!flines.length)flines.push({color:'',qty:0,unit:'YD'});lineRows()">✕</button></div>`).join('')}
function openOrder(id){const o=id?orders.find(x=>x.id===id):{no:'',item:'',lines:[{color:'',qty:0,unit:'YD'}],client:'',date:ymd(new Date()),procs:[]};if(!o)return;flines=o.lines.map(l=>({...l}));if(!flines.length)flines=[{color:'',qty:0,unit:'YD'}];
 fprocs=o.procs.map(p=>({...p}));if(!id)fprocs=[{id:uid(),name:'',vendor:'',shrink:null,ships:[]}];
 $('dt').textContent=id?'생산 오더 수정':'생산 오더 추가';
 $('dbody').innerHTML=`<div class="fsec">기본 정보</div><div class="g"><label>오더번호 *<input id="o_no" value="${esc(o.no)}" placeholder="예: EX-0001"></label><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>발주일<input id="o_date" type="date" value="${esc(o.date)}"></label><label>납기일<input id="o_due" type="date" value="${esc(o.due||'')}"></label></div>
 <div class="w" style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><label>거래처<input id="o_client" value="${esc(o.client)}"></label><label>품목<input id="o_item" value="${esc(o.item)}" placeholder="예: 야전배낭 몸체"></label></div><label class="w">아이템명<input id="o_fabric" value="${esc(o.fabric||'')}" placeholder="원단 아이템명"></label>
 <div class="w"><div class="lrow lhead"><span>색상</span><span>발주량</span><span>단위</span><span></span></div><div id="flines"></div><button type="button" onclick="flines.push({color:'',qty:0,unit:(flines[flines.length-1]||{}).unit||'YD'});lineRows();const i=$('flines').querySelectorAll('input');i[i.length-2].focus()">+ 추가</button></div></div>
 <div class="fsec" style="margin-top:16px">비고</div><textarea id="o_note" rows="3" style="display:block;width:100%;min-height:0;resize:vertical;line-height:1.5" oninput="this.style.height='auto';this.style.height=Math.min(240,this.scrollHeight+2)+'px'">${esc(o.note||'')}</textarea>
 <div class="fsec" style="margin-top:16px">가공 공정</div><div class="prow phead"><span></span><span></span><span></span><span>가공 업체</span><span>가공 축(%)</span><span></span></div><div id="fprocs"></div><button type="button" onclick="fprocs.push({id:uid(),name:'',vendor:'',shrink:null,ships:[]});procRows()">+ 공정 추가</button>`;
 $('dfoot').innerHTML=`<button class="p" onclick="saveOrder('${id||''}')">저장</button><button onclick="dlg.close()">취소</button>`;lineRows();procRows();if(!dlg.open)dlg.showModal();$('o_no').focus()}
async function saveOrder(id){const g=k=>$('o_'+k).value.trim(),o={no:g('no'),item:g('item'),lines:normLines({lines:flines.filter(l=>String(l.color).trim()||l.qty)}),client:g('client'),date:g('date'),due:g('due'),fabric:g('fabric'),note:$('o_note').value.replace(/\s+$/,'').replace(/^\s*\n/,''),updated:now(),
 procs:fprocs.filter(p=>p.name.trim()||p.vendor.trim()||(p.ships&&p.ships.length)).map(p=>({id:p.id,name:p.name.trim(),vendor:p.vendor.trim(),shrink:isRaw(p)?null:numOrNull(p.shrink),ships:p.ships||[]}))};
 if(!o.no)return uiAlert('오더번호를 입력하세요.');if(orders.some(x=>x.no===o.no&&x.id!==id)&&!await uiConfirm(`오더번호 ${o.no}이(가) 이미 있습니다. 그래도 저장할까요?`))return;
 deriveOrder(o);if(id){const i=orders.findIndex(x=>x.id===id);orders[i]={...orders[i],...o}}else{const n={id:uid(),example:false,...o};orders.push(n);pv=n.id}
 save();dlg.close();render();toast('저장했습니다');plAsk(o.procs.map(p=>p.name))}
async function exportOrdersCSV(){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',h=['오더번호','품목','아이템명','색상','발주량','단위','거래처','발주일','납기일','색상별 발주량','공정순서','공정','가공업체','가공축(%)','출고일','출고량','메모','공정소계','오더 완료','최종 납품','재고','비고'],rows=[];
 orders.forEach(o=>{const g=progress(o),E=[g.dl??'',g.stock??'',o.note||''],B=[o.no,o.item,o.fabric,o.color,o.qty,o.unit,o.client,o.date,o.due,o.lines.map(lineTxt).join(' / ')];if(!o.procs.length)rows.push([...B,'','','','','','','','',o.delivered?'Y':'N',...E]);o.procs.forEach((p,i)=>{const s=sum(p);(p.ships.length?p.ships:[{}]).forEach(x=>rows.push([...B,i+1,p.name,p.vendor,p.shrink??'',x.date||'',x.qty??'',x.memo||'',s,o.delivered?'Y':'N',...E]))});
  (o.dlv||[]).forEach(x=>rows.push([...B,'납품','최종 납품','','',x.date||'',x.qty??'',x.memo||'',g.dl,o.delivered?'Y':'N',...E]))});
 const p=await A.saveFile(`생산관리_${stamp()}.csv`,'\uFEFF'+[h.map(q).join(','),...rows.map(r=>r.map(q).join(','))].join('\r\n'));if(p)toast('내보내기 완료: '+p)}
