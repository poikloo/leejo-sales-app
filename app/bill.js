// ===== 청구서 (월말 결산: 같은 달 · 같은 거래처 = 기본 한 장, 필요하면 여러 장으로 나누기) =====
// 청구서 id: 기본 = '월|거래처', 나눈 청구서 = '월|거래처#고유값'. 나눈 청구서는 own[]에 자기 자동 줄(ref)을 기억 → 자동 줄을 다시 계산해도 다시 합쳐지지 않음 (새 자동 줄은 기본 청구서로)
// 자동 줄 끄기(auto:false): 그 청구서에는 자동 줄이 들어오지 않음(수동 줄만). 기본 청구서가 자동 줄을 끄면 그 달 자동 줄은 '월|거래처#auto' 청구서로(자동 줄이 있을 때만 생김)
// 자동 줄: 매출 관리 행(오더번호) 수량·단가 그대로. 매출 행 없는 오더는 최종 납품(없으면 최종 공정 출고, 그 달) × 최근 단가
let bills={},billInfo={},blYm='',blSel=null,blF={k:'',st:''},blDraft=null;
const BL_INFO=[['name','청구인 (상호)'],['ceo','대표'],['addr','주소'],['bank','은행'],['holder','예금주'],['account','계좌번호']];
const blKey=(ym,c)=>ym+'|'+c;
// 금액: 1원 단위 (반올림, 음수는 대칭). 부가세 = 공급가액의 정확히 10% (원 단위 반올림) — 청구서 · 매출 관리 · 내보내기 공통
const won1=n=>{n=+n||0;return n<0?-Math.round(-n):Math.round(n)};const vat10=s=>won1((+s||0)/10);
const blWon=n=>(Math.round(+n||0)).toLocaleString('ko-KR');
const blNk=s=>String(s||'').replace(/\s+/g,'').toLowerCase();
const blCurYm=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
function blNormLine(l){l=l&&typeof l==='object'?l:{};const n=k=>{const v=+String(l[k]==null?'':l[k]).replace(/,/g,'');return isFinite(v)?v:0};
 return {id:String(l.id||uid()),src:l.src==='auto'?'auto':'manual',ref:String(l.ref||''),edited:!!l.edited,removed:!!l.removed,date:/^\d{4}-\d{2}-\d{2}$/.test(l.date||'')?l.date:'',
  item:String(l.item||''),spec:String(l.spec||''),orderNo:String(l.orderNo||''),qty:n('qty'),price:n('price'),vat:l.vat==='inc'?'inc':'ex',total:n('total'),memo:String(l.memo||''),autoQty:n('autoQty'),autoPrice:n('autoPrice'),...(l.sFrom?{sFrom:String(l.sFrom)}:{}),...(l.sDest?{sDest:String(l.sDest)}:{}),...(l.sMemo?{sMemo:String(l.sMemo)}:{}),...(l.excl?{excl:l.excl==='dup'?'dup':'del',exclAt:String(l.exclAt||'')}:{})}}
// 청구서 전용 출고 줄 (오더 없는 출고 · 수동 청구서): 청구 내역에는 영향 없음, 출고 내역에만 표시
function blNormShip(x){x=x&&typeof x==='object'?x:{};return {id:String(x.id||uid()),date:/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')?x.date:'',item:String(x.item||''),orderNo:String(x.orderNo||''),qty:+x.qty||0,from:String(x.from||''),dest:String(x.dest||''),memo:String(x.memo||'')}}
function blNormBill(b){b=b&&typeof b==='object'?b:{};const ym=/^\d{4}-\d{2}$/.test(b.ym||'')?b.ym:blCurYm(),client=String(b.client||'');return {id:String(b.id||blKey(ym,client)),label:String(b.label||'').trim(),own:(Array.isArray(b.own)?b.own:[]).map(String).filter(Boolean),xm:(Array.isArray(b.xm)?b.xm:[]).filter(x=>x&&/^\d{4}-\d{2}$/.test(x.ym||'')&&x.ref).map(x=>({id:String(x.id||uid()),ym:x.ym,ref:String(x.ref),at:String(x.at||'')})),created:String(b.created||''),ym,client,auto:b.auto!==false,manual:!!b.manual,locked:!!b.locked,lockedAt:String(b.lockedAt||''),
 issue:/^\d{4}-\d{2}-\d{2}$/.test(b.issue||'')?b.issue:'',dest:String(b.dest||''),memo:String(b.memo||''),lines:(Array.isArray(b.lines)?b.lines:[]).map(blNormLine),ships:(Array.isArray(b.ships)?b.ships:[]).map(blNormShip),frozen:b.frozen&&typeof b.frozen==='object'?b.frozen:null,...(Array.isArray(b.pays)&&b.pays.length?{pays:b.pays.map(p=>typeof ubNormPay==='function'?ubNormPay(p):p)}:{})}}
function blLoad(r){const o=r&&!Array.isArray(r)&&r.bills&&typeof r.bills==='object'?r.bills:{};bills={};
 // 예전 데이터(키 '월|거래처', id 없음) → id = 키 그대로(기본 청구서). id가 그 달·거래처와 안 맞거나 겹치면 안전하게 다시 매김
 let mig=false;
 Object.entries(o).forEach(([k,x])=>{if(!x||typeof x!=='object')return;if(typeof ubPaysNeedId==='function'&&ubPaysNeedId(x.pays))mig=true;const b=blNormBill({...x,id:x.id||k});if(!b.client)return;const P=blKey(b.ym,b.client);
  if(b.id!==P&&!b.id.startsWith(P+'#'))b.id=bills[P]?P+'#'+uid():P;if(bills[b.id])b.id=P+'#'+uid();if(b.id===P)b.own=[];bills[b.id]=b});
 const i=r&&!Array.isArray(r)&&r.billInfo&&typeof r.billInfo==='object'?r.billInfo:{};billInfo={};BL_INFO.forEach(([k])=>billInfo[k]=String(i[k]||''));if(mig)setTimeout(save,0)}
const blPayload=()=>({bills,billInfo});
function blImport(raw){if(raw&&!Array.isArray(raw)&&(raw.bills||raw.billInfo))blLoad(raw)}
// 청구인 정보: 설정 값 → 없으면 기본 공급자(거래명세서) 값
function blParty(){const s=typeof defSup==='function'&&defSup()||{};return {name:billInfo.name||s.name||'',ceo:billInfo.ceo||s.ceo||'',addr:billInfo.addr||s.addr||'',bank:billInfo.bank||'',holder:billInfo.holder||'',account:billInfo.account||''}}
function blDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s||'')?s:''}
// 매출 관리 단가
function blPrice(o){if(!blPC)return blPriceCore(o);if(!blPC.prices.has(o))blPC.prices.set(o,blPriceCore(o));return blPC.prices.get(o)}
function blPriceCore(o){const pick=l=>l.filter(x=>+x.unitPrice>0).sort((a,b)=>(b.date||String(b.year||'')).localeCompare(a.date||String(a.year||'')))[0];
 const a=pick(sales.filter(x=>x.orderNo&&blNk(x.orderNo)===blNk(o.no)));if(a)return {price:+a.unitPrice,src:'오더 단가'};
 const b=pick(sales.filter(x=>blNk(x.client)===blNk(o.client)&&blNk(x.item)===blNk(o.item)));if(b)return {price:+b.unitPrice,src:'최근 단가'};return {price:0,src:''}}
function blSpec(o){return [...new Set((o.lines||[]).map(l=>l.color).filter(Boolean))].join(', ')}
// 그 달 자동 줄 (거래처별)
// 매출 관리 행이 있는 오더: 그 행의 수량·단가 그대로 (매출일 달, 없으면 최근 출고 달 — 한 달에만). 없으면 출고 합계 × 단가
function blSlYm(x,o){if(blDate(x.date))return x.date.slice(0,7);const d=o?finalShips(o).map(s=>blDate(s.date)).filter(Boolean).sort().pop():'';return d?d.slice(0,7):''}
// 납품 달별 청구: 매출 관리 행이 하나뿐이고 그 수량 = 최종 납품 합계인 오더는 납품한 달마다 따로 청구 (그 달 납품 수량 × 매출 단가). 아니면 null(매출 행 달에 한 줄)
// 청구완료(잠금)된 청구서는 저장된 줄 그대로 두고, 잠기지 않은 달은 '전체 − 청구완료 청구서에 이미 든 수량'에서 자기 달 납품만큼 (이른 달부터).
// 남는 수량(예전 방식으로 매출 행 달에 청구되던 몫이 잠긴 달에 없을 때)은 매출 행 달(잠기지 않았으면)에 더함 → 누락·중복 없음
// 거래처명 변경 미리보기 중에만 쓰는 계산 범위와 캐시
let blPC=null;
function blPCNew(names){return {names,skip:c=>!!names&&!names.has(blNk(c)),split:new Map(),locked:new Map(),owners:new Map(),prices:new Map()}}
function blSplitBy(o,S){if(!blPC||S.length!==1)return blSplitByCalc(o,S);let m=blPC.split.get(o);if(!m){m=new Map();blPC.split.set(o,m)}
 const x=S[0];if(!m.has(x))m.set(x,blSplitByCalc(o,S));return m.get(x)}
function blSplitByCalc(o,S){if(S.length!==1)return null;const x=S[0],F=finalShips(o).filter(s=>blDate(s.date)&&+s.qty),tot=F.reduce((a,s)=>a+(+s.qty||0),0),D={};F.forEach(s=>{const m=s.date.slice(0,7);D[m]=(D[m]||0)+(+s.qty||0)});
 const ms=Object.keys(D).sort();if(ms.length<2||Math.abs((+x.qty||0)-tot)>1e-6)return null;
 const ids=new Set(o.procs.flatMap(p=>p.ships.map(s=>s.id)).concat((o.dlv||[]).map(s=>s.id))),c=blNk(o.client),LK=new Set();let lq=0;
 let B;if(blPC){if(!blPC.locked.has(c))blPC.locked.set(c,Object.values(bills).filter(b=>b.locked&&b.frozen&&blNk(b.client)===c));B=blPC.locked.get(c)}else B=Object.values(bills);
 B.forEach(b=>{if(!(b.locked&&b.frozen&&blNk(b.client)===c))return;const L=(b.frozen.lines||[]).filter(l=>blBase(l.ref)===o.id);
  if(L.length||(b.frozen.ships||[]).some(s=>ids.has(s.id))){LK.add(b.ym);L.forEach(l=>lq+=+l.qty||0)}});
 const lockM=m=>LK.has(m)||(b=>b&&b.locked)(bills[blOwner(m,o.client,o.id)]);
 let rem=tot-lq;const P={};ms.forEach(m=>{if(lockM(m))return;const q=Math.max(0,Math.min(D[m],rem));P[m]=q;rem-=q});
 const sm=blSlYm(x,o);if(rem>1e-6&&sm&&!lockM(sm))P[sm]=(P[sm]||0)+rem;return {P,D,lk:[...LK].sort()}}
// 출고 j가 붙을 매출 행 줄 번호(TX[j] = 출고 비고, 최종 납품 줄 비고가 비었으면 원래 공정 출고 비고): 비고에 그 줄 색상이 들어 있으면(가장 긴 색상, 같은 색상 줄이 여럿이면 못 가름) 그 줄, 못 가르면 -1
const blCn=s=>String(s||'').replace(/\s+/g,'').toLowerCase();
function blShipOwn(TX,M){if(M.length<2)return TX.map(()=>-1);const C=M.map(x=>blCn(x.color));
 return TX.map(t=>{const m=blCn(t);if(!m)return -1;let bl=0,B=[];C.forEach((c,i)=>{if(!c||!(m.includes(c)||(m.length>=2&&c.includes(m))))return;if(c.length>bl){bl=c.length;B=[i]}else if(c.length===bl)B.push(i)});return B.length===1?B[0]:-1})}
function blPCData(){if(blPC.data)return blPC.data;const ON=new Set(),SI=new Map();
 orders.forEach(o=>{if(!o.client)return;const k=blNk(o.no);if(k)ON.add(k)});
 sales.forEach(x=>{const k=blNk(x.orderNo);if(!k)return;const l=SI.get(k);if(l)l.push(x);else SI.set(k,[x])});
 return blPC.data={ON,SI,orders:orders.filter(o=>o.client&&!blPC.skip(o.client)),sales:sales.filter(x=>x.client&&!blPC.skip(x.client)),xm:blXmAllRaw(),bills:Object.values(bills)}}
function blAuto0(ym){const PC=blPC?blPCData():null,R={},add=(c,e)=>(R[c]=R[c]||[]).push(e),ON=PC?PC.ON:new Set();
 // 매출 행을 오더번호로 한 번만 묶어 둠 (오더마다 매출 전체를 훑으면 오더×매출×달 수만큼 느려짐)
 const SI=PC?PC.SI:new Map();if(!PC)sales.forEach(x=>{const k=blNk(x.orderNo);if(!k)return;const l=SI.get(k);if(l)l.push(x);else SI.set(k,[x])});
 (PC?PC.orders:orders).forEach(o=>{if(!o.client)return;const sh=finalShips(o).filter(s=>blDate(s.date).slice(0,7)===ym&&+s.qty),k=blNk(o.no);if(k)ON.add(k);
  const SH=sh.map(s=>({id:s.id,date:s.date,qty:+s.qty||0,item:o.item||o.no,orderNo:o.no,memo:s.memo||'',from:s.from||'',dest:s.dest||'',oid:o.id})).sort((a,b)=>a.date.localeCompare(b.date));
  const S=k?SI.get(k)||[]:[];
  const SP=S.length?blSplitBy(o,S):null;
  if(SP){const x=S[0],q=SP.P[ym]||0;if(q>1e-6)add(o.client,{ref:o.id,orderNo:o.no,item:x.item||o.item||o.no,spec:x.color||blSpec(o),unit:o.unit||'YD',qty:q,price:x.sample?0:+x.unitPrice||0,sample:!!x.sample,priceSrc:x.sample?'샘플':'매출 / 청구서',sl:1,split:1,ships:SH,...(q>(SP.D[ym]||0)+1e-6?{oid:o.id,mq:SP.D[ym]||0,oth:Object.fromEntries(Object.entries(SP.D).filter(([m])=>m!==ym))}:{})});
   else if(SH.length)add(o.client,{ref:o.id,shipOnly:1,orderNo:o.no,item:o.item||o.no,ships:SH,lkAll:SP.lk});return}
  if(S.length){const M=S.filter(x=>blSlYm(x,o)===ym);
   // 알림용: 이 달 최종 납품 수량(mq)과 다른 달 납품(oth) — 매출 행 수량이 이 달 출고보다 클 때 어디 납품분인지 보여 줌
   let oth=null;if(M.length){oth={};finalShips(o).forEach(s=>{const m=blDate(s.date).slice(0,7);if(m&&m!==ym&&+s.qty)oth[m]=(oth[m]||0)+(+s.qty)})}const mq=SH.reduce((a,s)=>a+s.qty,0);
   // 출고는 색상(매출 행 색상 ↔ 출고 비고)이 맞는 줄에 붙임. 색상으로 못 가르는 출고는 첫 줄에 두고 shx로 표시 → 그 줄을 빼도 같은 오더 다른 줄이 남아 있으면 출고는 남김(blView)
   const LP=o.procs[o.procs.length-1],own=blShipOwn(SH.map(s=>s.memo||(()=>{const d=(o.dlv||[]).find(r=>r.id===s.id),x=d&&d.src&&LP&&LP.ships.find(y=>y.id===d.src);return x?x.memo:''})()),M);
   M.forEach((x,i)=>add(o.client,{ref:S.length===1?o.id:o.id+'|'+x.id,orderNo:o.no,item:x.item||o.item||o.no,spec:x.color||blSpec(o),unit:o.unit||'YD',qty:+x.qty||0,price:x.sample?0:+x.unitPrice||0,sample:!!x.sample,priceSrc:x.sample?'샘플':'매출 / 청구서',sl:1,ships:SH.filter((s,j)=>own[j]===i||(!i&&own[j]<0)),...(!i&&M.length>1?{shx:SH.filter((s,j)=>own[j]<0)}:{}),oid:o.id,mq,oth}));
   // 이 달 출고는 있는데 이 달 매출 행이 없음 → 출고 내역에만. 어디서 청구되는지 알림용 정보(sIn: 매출 행 달, lkIn: 이 오더가 들어 있는 청구완료 청구서 달)
   if(!M.length&&SH.length){const nc=blNk(o.client),sIn=[...new Set(S.map(x=>blSlYm(x,o)).filter(Boolean))].filter(m=>m!==ym).sort(),lkIn=Object.values(bills).filter(b=>b.locked&&b.frozen&&blNk(b.client)===nc&&(b.frozen.lines||[]).some(l=>blBase(l.ref)===o.id)).map(b=>b.ym).filter((m,i,a)=>a.indexOf(m)===i).sort();
    add(o.client,{ref:o.id,shipOnly:1,orderNo:o.no,item:o.item||o.no,ships:SH,sIn,lkIn})}return}
  // 이 달 발주 · 출고 없음: 줄 없이 '출고 없음' 청구서로만 보이게 하는 자리표(ref 'n:오더'). 삭제 시 제외되어 사라지고 '제외됨'에서 되돌림
  if(!sh.length){if((o.date||'').slice(0,7)===ym)add(o.client,{ref:'n:'+o.id,noShip:1,shipOnly:1,orderNo:o.no,item:o.item||o.no,qty:0,ships:[]});return}
  const p=blPrice(o);add(o.client,{ref:o.id,orderNo:o.no,item:o.item||o.no,spec:blSpec(o),unit:o.unit||'YD',qty:SH.reduce((a,s)=>a+s.qty,0),price:p.price,priceSrc:p.src,ships:SH})});
 (PC?PC.sales:sales).forEach(x=>{if(!x.client||(x.orderNo&&ON.has(blNk(x.orderNo)))||blSlYm(x)!==ym)return;
  add(x.client,{ref:'s:'+x.id,orderNo:x.orderNo,item:x.item||x.fabric||'-',spec:x.color,unit:'YD',qty:+x.qty||0,price:x.sample?0:+x.unitPrice||0,sample:!!x.sample,priceSrc:x.sample?'샘플':'매출 / 청구서',sl:1,ships:[]})});return R}
// ---- 다른 달로 나눈 자동 줄 (청구서 b.xm=[{id,ym:원래 달,ref:원래 ref}]) ----
// 원래 달: 그 줄은 청구에서 빠지고(출고는 그대로) '제외됨'에 'N월로 옮김'으로 보임 → 되돌리기 = 옮기기 취소
// b.ym 달: 같은 매출 행 값 그대로 매출 연동 줄(ref '원래ref|@원래달')로 들어옴 → 매출 관리를 고치면 따라 바뀌고, 자동 계산을 다시 해도 원래 달로 돌아가지 않음
const blXRef=(ref,ym)=>ref+'|@'+ym,blXOf=ref=>{const m=/^(.*)\|@(\d{4}-\d{2})$/.exec(String(ref||''));return m?{ref:m[1],ym:m[2]}:null};
function blXmAll(){return blPC?blPCData().xm:blXmAllRaw()}
function blXmAllRaw(){const R=[];Object.values(bills).forEach(b=>(b.xm||[]).forEach(x=>R.push({...x,key:b.id,tym:b.ym,client:b.client})));return R}
function blXFind(L,ref){return L.find(a=>!a.shipOnly&&a.ref===ref)||(String(ref).includes('|')?null:L.find(a=>!a.shipOnly&&blBase(a.ref)===ref&&L.filter(x=>!x.shipOnly&&blBase(x.ref)===ref).length===1))}
function blAuto(ym){const R=blAuto0(ym),X=blXmAll().filter(x=>x.ym!==x.tym&&(x.ym===ym||x.tym===ym));if(!X.length)return R;
 X.filter(x=>x.ym===ym).forEach(x=>{const a=blXFind(R[x.client]||[],x.ref);if(a&&!a.mvTo)a.mvTo={ym:x.tym,key:x.key,id:x.id,at:x.at}});
 const IN=X.filter(x=>x.tym===ym),S0={};
 IN.forEach(x=>{const S=(S0[x.ym]=S0[x.ym]||blAuto0(x.ym))[x.client]||[],a=blXFind(S,x.ref);if(!a)return;const o=orders.find(o=>o.id===blBase(a.ref));let mq=0;const oth={};
  if(o)finalShips(o).forEach(s=>{const m=blDate(s.date).slice(0,7),q=+s.qty||0;if(!m||!q)return;if(m===ym)mq+=q;else oth[m]=(oth[m]||0)+q});
  (R[x.client]=R[x.client]||[]).push({...a,ref:blXRef(x.ref,x.ym),xFrom:x.ym,xRef:x.ref,ships:[],shx:null,split:0,oid:o?o.id:a.oid,mq,oth})});
 // 이 달 출고만 있던 오더(청구 줄 없는 출고 경고)는 옮겨 온 줄이 그 수량을 채우면 경고 안 냄
 Object.values(R).forEach(L=>L.forEach(a=>{if(!a.shipOnly||!a.sIn)return;const q=L.filter(x=>x.xFrom&&blBase(x.ref)===a.ref).reduce((t,x)=>t+(+x.qty||0),0);if(q&&q+1e-6>=a.ships.reduce((t,s)=>t+s.qty,0))a.sIn=null}));return R}
// 포함 금액: 총액이 기준. 공급가액=총액/1.1(원 반올림), 부가세=총액-공급가액(합이 항상 총액)
function blCalc(l){if(l.vat==='inc'){const tot=won1(l.total),s=won1(tot/1.1);return {sup:s,vat:tot-s,tot}}const s=won1((+l.qty||0)*(+l.price||0)),v=vat10(s);return {sup:s,vat:v,tot:s+v}}
// ---- 여러 장 청구서 ----
const blIsPrim=b=>b.id===blKey(b.ym,b.client);
const blBase=r=>String(r||'').split('|')[0];
function blBill(key){if(bills[key])return bills[key];const ym=key.slice(0,7),c=key.slice(8).replace(/#auto$/,'');return blNormBill({id:key,ym,client:c})}
// 그 달 · 거래처의 자동 줄을 받는 청구서: 기본 청구서(자동 줄 켜짐), 기본 청구서가 자동 줄을 껐으면 '월|거래처#auto'
function blHome(ym,c){const P=blKey(ym,c);return !bills[P]||bills[P].auto?P:P+'#auto'}
function blGroup(ym,c){const H=blHome(ym,c),L=(blPC?blPCData().bills:Object.values(bills)).filter(b=>b.ym===ym&&b.client===c);if(!L.some(b=>b.id===H))L.push(blBill(H));
 return L.sort((a,b)=>(blIsPrim(b)-blIsPrim(a))||a.created.localeCompare(b.created)||a.id.localeCompare(b.id))}
// 자동 줄(ref)이 어느 청구서에 속하는지: 나눈 청구서의 own[]에 있으면 그 청구서 (매출 행이 늘거나 줄어 ref가 '오더' ↔ '오더|매출행'으로 바뀌어도 같은 오더면 따라감), 없으면 기본 청구서
function blOwner(ym,c,ref){const H=blHome(ym,c);let L;
 if(blPC){const k=JSON.stringify([ym,c,H]);if(!blPC.owners.has(k))blPC.owners.set(k,Object.values(bills).filter(b=>b.ym===ym&&b.client===c&&b.id!==H&&!blIsPrim(b)&&b.auto&&b.own.length));L=blPC.owners.get(k)}
 else L=Object.values(bills).filter(b=>b.ym===ym&&b.client===c&&b.id!==H&&!blIsPrim(b)&&b.auto&&b.own.length);
 const x=L.find(b=>b.own.includes(ref))||L.find(b=>b.own.some(r=>blBase(r)===blBase(ref)));return x?x.id:H}
const blLabel=b=>b.label||(blIsPrim(b)?'':/#auto$/.test(b.id)?'자동':'나눔');
// 화면용 청구서 (잠금 시 고정본)
function blView(key,A0){const b=blBill(key),ym=b.ym,client=b.client,Am=A0||blAuto(ym),auto=b.auto?(Am[client]||[]).filter(a=>blOwner(ym,client,a.ref)===key):[],warn=[],ex=[];let lines=[],ships=[];
 if(b.locked&&b.frozen){lines=b.frozen.lines||[];ships=b.frozen.ships||[];const ids=new Set(ships.map(s=>s.id)),extra=auto.flatMap(a=>a.ships).filter(s=>!ids.has(s.id));
  if(extra.length)warn.push({t:`청구완료 후 출고 ${extra.length}건 (${extra.reduce((x,s)=>x+s.qty,0).toLocaleString('ko-KR')}) 미포함`,c:'wn'})}
 else{// 뺀 줄의 색상 못 가른 출고(shx): 같은 오더의 다른 줄이 아직 이 청구서에 남아 있으면 출고 내역에 그대로 둠
  const rmd=a=>{const t=b.lines.find(l=>l.src==='auto'&&l.ref===a.ref);return !!(t&&t.removed)},keepShx=a=>{if(a.shx&&a.shx.length&&auto.some(x=>x!==a&&!x.shipOnly&&x.oid===a.oid&&!rmd(x)))ships.push(...a.shx)};
  auto.forEach(a=>{if(a.mvTo){ships.push(...a.ships);ex.push({id:'mv:'+a.mvTo.id,ref:a.ref,item:a.item,orderNo:a.orderNo,qty:a.qty,why:'mv',to:a.mvTo.ym,at:a.mvTo.at||''});return}const s=b.lines.find(l=>l.src==='auto'&&l.ref===a.ref);if(s&&s.removed&&s.excl){ex.push({id:s.id,ref:a.ref,noShip:!!a.noShip,item:a.item||s.item,orderNo:a.orderNo||s.orderNo,qty:a.shipOnly?a.ships.reduce((x,y)=>x+y.qty,0):a.qty,why:s.excl,at:s.exclAt||''});keepShx(a);return}
   if(a.shipOnly){ships.push(...a.ships);if(a.lkAll){const q=a.ships.reduce((x,y)=>x+y.qty,0);warn.push({t:`청구 줄 없는 출고: ${a.orderNo} ${q.toLocaleString('ko-KR')} — 청구완료 ${a.lkAll.map(blYmTxt).join(', ')}에 이미 포함`,c:'wn2'})}else if(a.sIn&&!a.noShip){const q=a.ships.reduce((x,y)=>x+y.qty,0);warn.push({t:`청구 줄 없는 출고: ${a.orderNo} ${q.toLocaleString('ko-KR')} — 매출은 ${a.sIn.length?a.sIn.map(blYmTxt).join(', '):'날짜 없음'} 청구${a.lkIn.length?` · 청구완료 ${a.lkIn.map(blYmTxt).join(', ')}에 포함`:''}`,c:'wn2'})}return}
   if(s&&s.removed){warn.push({t:`청구서 미포함 출고: ${a.item} ${a.qty.toLocaleString('ko-KR')}`,c:'wn'});keepShx(a);return}
   let L;if(s&&s.edited){L={...s,badge:'m',auto:a};if(s.autoQty!==a.qty||s.autoPrice!==a.price)L.changed=true}else L={id:'a_'+a.ref,src:'auto',ref:a.ref,item:a.item,spec:a.spec,qty:a.qty,price:a.price,vat:'ex',total:0,memo:'',badge:a.sl?'s':'a',auto:a,priceSrc:a.priceSrc,sample:a.sample};
   L.orderNo=a.orderNo;lines.push(L);ships.push(...a.ships)});
  b.lines.filter(l=>b.auto&&l.src==='auto'&&!l.removed&&!auto.some(a=>!a.shipOnly&&a.ref===l.ref)).forEach(l=>{lines.push({...l,badge:'m',gone:true});
   // 수정해 둔 줄인데 지금 데이터로는 이 달 대상이 아님 → 다른 달에서 다시 청구될 수 있음
   const o=orders.find(x=>x.id===blBase(l.ref)),ms=o?[...new Set(sales.filter(x=>blNk(x.orderNo)===blNk(o.no)).map(x=>blSlYm(x,o)).concat(finalShips(o).map(s=>blDate(s.date).slice(0,7))).filter(m=>m&&m!==ym))].sort():[];
   warn.push({t:`이 달 대상 아닌 수정한 줄: ${l.orderNo||l.item} ${(+l.qty||0).toLocaleString('ko-KR')}${ms.length?` — 지금은 ${ms.map(blYmTxt).join(', ')} 매출·출고`:''}`,c:'wn2'})});
  // 청구 수량 > 이 달 출고 (매출 행 하나에 다른 달 납품까지 들어 있음 — 납품 달별 나눔이 꺼진 경우 등)
  {const G=new Map();lines.forEach(l=>{const a=l.auto;if(!a||!a.oth||l.edited)return;const g=G.get(a.oid)||{n:a.orderNo,q:0,mq:a.mq,oth:a.oth};g.q+=+l.qty||0;G.set(a.oid,g)});
   G.forEach((g,oid)=>{const om=Object.keys(g.oth).sort();if(!om.length||g.q<=g.mq)return;const fq=n=>(+n||0).toLocaleString('ko-KR');
    warn.push({t:`청구 ${fq(g.q)} > 이 달 출고 ${fq(g.mq)}: ${g.n} — 다른 달 출고 ${om.map(m=>{const x=bills[blOwner(m,client,oid)];return `${blYmTxt(m)} ${fq(g.oth[m])}${x&&x.locked?' (청구완료)':''}`}).join(', ')}`,c:'wn2'})})}
  b.lines.filter(l=>l.src==='manual').forEach(l=>{lines.push({...l,badge:'u'});if(l.date&&l.qty)ships.push({id:'m_'+l.id,date:l.date,qty:l.qty,item:l.item,orderNo:l.orderNo||'',memo:l.sMemo||'',from:l.sFrom||'',dest:l.sDest||''})});
  (b.ships||[]).forEach(x=>ships.push({...x,bo:1}));
  lines.forEach(l=>{l.c=blCalc(l);if(l.vat==='ex'&&l.qty&&!l.price&&!l.sample)warn.push({t:`단가 없음: ${l.item}`,c:'wn'});if(l.changed)warn.push({t:`자동 값 바뀜 (수정한 줄): ${l.item}`,c:'wn2'})});
  ships.sort((a,b)=>a.date.localeCompare(b.date))}
 lines.forEach(l=>{if(!l.c)l.c=blCalc(l)});blDupWarn(b,lines,warn);
 const T=lines.reduce((a,l)=>({qty:a.qty+(+l.qty||0),sup:a.sup+l.c.sup,vat:a.vat+l.c.vat,tot:a.tot+l.c.tot}),{qty:0,sup:0,vat:0,tot:0});
 return {key,ym,client,b,label:blLabel(b),prim:blIsPrim(b),lines,ships,warn,T,status:b.locked?'done':'todo',empty:!lines.length,excl:ex,allExcl:!b.locked&&!!ex.length&&!lines.length&&!ships.length}}
// ---- 제외(excl): 다른 달에 청구했거나 청구하지 않을 자동 줄. 표시(removed+excl)만 남기고 누락 경고 · 미청구 알림은 안 냄. '제외됨'에서 되돌림 ----
let blAC=null;function blAutoC(ym){if(!blAC){blAC=new Map();queueMicrotask(()=>{blAC=null})}if(!blAC.has(ym))blAC.set(ym,blAuto(ym));return blAC.get(ym)}
function blIsExcl(ym,c,ref){return Object.values(bills).some(b=>b.ym===ym&&b.client===c&&b.lines.some(l=>l.src==='auto'&&l.ref===ref&&l.removed))}
// 중복 의심: 같은 거래처 · 같은 오더가 다른 달 청구서에 수동 줄로 있고, 그 오더의 자동 줄도 살아 있음
function blDupWarn(b,lines,warn){if(blPC)return;const c=b.client,nk=blNk(c),fq=n=>(+n||0).toLocaleString('ko-KR');
 lines.filter(l=>l.src==='auto'&&l.orderNo&&!b.locked).forEach(l=>{const M=[];Object.values(bills).forEach(x=>{if(x.ym===b.ym||blNk(x.client)!==nk)return;x.lines.forEach(m=>{if(m.src==='manual'&&blNk(m.orderNo)===blNk(l.orderNo))M.push({ym:x.ym,qty:m.qty})})});
  if(M.length)warn.push({t:`중복 의심: ${l.orderNo} — ${M.map(m=>`${blYmTxt(m.ym)} 청구서 수동 줄 ${fq(m.qty)}${+m.qty===+l.qty?' (수량 같음)':''}`).join(', ')}`,c:'wn',dup:l.ref})});
 const man=lines.filter(l=>l.src==='manual'&&l.orderNo);if(!man.length)return;
 man.forEach(l=>{const os=orders.filter(o=>blNk(o.no)===blNk(l.orderNo)&&blNk(o.client)===nk);if(!os.length)return;const ms=new Set();
  os.forEach(o=>{finalShips(o).forEach(x=>blDate(x.date)&&ms.add(x.date.slice(0,7)));sales.filter(x=>blNk(x.orderNo)===blNk(o.no)).forEach(x=>{const m=blSlYm(x,o);if(m)ms.add(m)})});ms.delete(b.ym);
  const hit=[...ms].sort().map(m=>{const A=(blAutoC(m)[os[0].client]||[]).filter(a=>!a.shipOnly&&!a.mvTo&&blNk(a.orderNo)===blNk(l.orderNo)&&!blIsExcl(m,os[0].client,a.ref));return A.length?{m,q:A.reduce((x,a)=>x+a.qty,0)}:null}).filter(Boolean);
  if(hit.length)warn.push({t:`중복 의심: ${l.orderNo} — ${hit.map(h=>`${blYmTxt(h.m)} 자동 줄 ${fq(h.q)}${+h.q===+l.qty?' (수량 같음)':''}`).join(', ')}이(가) 아직 청구 대상 (그 청구서에서 [중복 제외])`,c:'wn'})})}
// 자동 줄 제외 표시 넣기: 그 달 · 거래처에서 그 ref를 받는 청구서(T)에. L = [{ref,item,orderNo,qty}]
function blExclPut(T,L,why){const at=new Date().toISOString();L.forEach(l=>{T.lines=T.lines.filter(x=>!(x.src==='auto'&&x.ref===l.ref));T.lines.push(blNormLine({src:'auto',ref:l.ref,removed:true,excl:why||'del',exclAt:at,item:l.item,orderNo:l.orderNo||'',qty:l.qty}))});blRefreeze(T)}
// 이 청구서가 받는 자동 항목 전부(줄 + 출고만 있는 항목) — 잠긴 청구서는 현재 값 기준
function blAutoRefs(key){const b=blBill(key);if(!b.auto)return [];const A=(blAuto(b.ym)[b.client]||[]).filter(a=>!a.mvTo&&blOwner(b.ym,b.client,a.ref)===key);
 return A.filter(a=>{const s=b.lines.find(l=>l.src==='auto'&&l.ref===a.ref);return !(s&&s.removed&&s.excl)}).map(a=>({ref:a.ref,item:a.item||(a.ships&&a.ships[0]&&a.ships[0].item)||'',orderNo:a.orderNo||'',qty:a.shipOnly?a.ships.reduce((x,y)=>x+y.qty,0):a.qty,ships:a.ships.length,shipOnly:!!a.shipOnly}))}
async function blDupExcl(key,ref){const v=blView(key),l=v.lines.find(x=>x.src==='auto'&&x.ref===ref);if(!l)return;if(!await blLockAsk(key,'자동 줄을 제외'))return;blUnlockNow(key);
 blExclPut(blGet(key),[{ref,item:l.item,orderNo:l.orderNo,qty:l.qty}],'dup');save();render();toast(`${l.orderNo} 자동 줄을 ${blYmTxt(v.ym)} 청구에서 제외했어요 — '제외됨'에서 되돌릴 수 있어요`)}
// 제외됨 목록 (key 있으면 그 청구서, 없으면 그 달 전체)
function blExclList(ym,key){return blMonthAll(ym).filter(v=>!key||v.key===key).flatMap(v=>v.excl.map(e=>({...e,key:v.key,client:v.client,label:v.label})))}
function blExclUi(ym,key){const L=blExclList(ym,key);$('dt').textContent=`제외된 자동 줄 — ${blYmTxt(ym)}`;
 $('dbody').innerHTML=`<div style="min-width:560px">
 <table class="blt"><thead><tr><th>거래처</th><th>품명</th><th>오더</th><th class="r">수량</th><th>사유</th><th></th></tr></thead><tbody>${L.map(e=>`<tr><td>${esc(e.client)}${e.label?' · '+esc(e.label):''}</td><td>${esc(e.item)}</td><td>${esc(e.orderNo)}</td><td class="r">${e.noShip?'-':(+e.qty||0).toLocaleString('ko-KR')}</td><td>${e.why==='mv'?esc(e.to.slice(0,4)===ym.slice(0,4)?+e.to.slice(5)+'월':blYmTxt(e.to))+'로 옮김':e.why==='dup'?'중복 제외':'삭제(제외)'}</td><td><button class="blrb" onclick="blExclBack('${esc(ym)}','${esc(key||'')}',[['${esc(e.key)}','${esc(e.id)}']])">되돌리기</button></td></tr>`).join('')||'<tr><td colspan="6" class="muted">제외된 줄이 없습니다.</td></tr>'}</tbody></table></div>`;
 $('dfoot').innerHTML=`${L.length>1?`<button onclick="blExclBack('${esc(ym)}','${esc(key||'')}',${esc(JSON.stringify(L.map(e=>[e.key,e.id])))})">모두 되돌리기</button>`:''}<button class="p" onclick="dlg.close()">닫기</button>`;if(!dlg.open)dlg.showModal()}
async function blExclBack(ym,key,P){const XL=P.map(([,id])=>String(id).startsWith('mv:')?blXmAll().find(x=>x.id===String(id).slice(3)):null).filter(Boolean);if(XL.some(x=>bills[x.key].locked)&&!await blUnlockFor(XL.map(x=>x.key),'되돌리기'))return;
 let n=0;P.forEach(([k,id])=>{if(String(id).startsWith('mv:')){if(blXBack(String(id).slice(3)))n++;return}const b=bills[k];if(!b)return;const i=b.lines.findIndex(l=>l.id===id&&l.excl);if(i>=0){b.lines.splice(i,1);n++}});if(!n)return;save();render();
 if(blExclList(ym,key||'').length)blExclUi(ym,key||'');else dlg.close();toast(`${n}줄을 되돌렸어요 — 다시 청구 대상이에요`)}
function blMonth(ym){return blMonthAll(ym).filter(v=>!v.allExcl)}
function blMonthAll(ym){const A0=blAuto(ym),ks=new Set([...Object.keys(A0).map(c=>blHome(ym,c)),...(blPC?blPCData().bills:Object.values(bills)).filter(b=>b.ym===ym&&(!blPC||!blPC.skip(b.client)||!blPC.names)).map(b=>b.id)]);
 return [...ks].filter(k=>{if(!blPC||!blPC.names)return true;const c=bills[k]?bills[k].client:k.slice(8).replace(/#auto$/,'');return !blPC.skip(c)}).map(k=>blView(k,A0)).map(v=>(v.n=blGroup(ym,v.client).length,v)).filter(v=>!(v.empty&&v.n>1&&!bills[v.key])).sort((a,b)=>a.client.localeCompare(b.client,'ko')||(b.prim-a.prim)||a.b.created.localeCompare(b.b.created))}
function blAllMonths(){const s=new Set(Object.values(bills).map(b=>b.ym));orders.forEach(o=>{if(o.date)s.add(o.date.slice(0,7));o.procs.forEach(p=>p.ships.forEach(x=>blDate(x.date)&&s.add(x.date.slice(0,7))));(o.dlv||[]).forEach(x=>blDate(x.date)&&s.add(x.date.slice(0,7)))});sales.forEach(x=>blDate(x.date)&&s.add(x.date.slice(0,7)));return [...s].filter(x=>/^\d{4}-\d{2}$/.test(x)).sort()}
function blPending(){const cur=blCurYm();return blAllMonths().filter(m=>m<cur).flatMap(m=>blMonth(m)).filter(v=>v.status==='todo'&&v.T.tot>0)}
const blYmTxt=ym=>ym?`${ym.slice(0,4)}년 ${+ym.slice(5)}월`:'';
// 월 고르기: 'YYYY년 M월'을 누르면 연도 ± · 12개월 칸 (청구 내역이 있는 달은 점 표시)
const blHasData=m=>blMonth(m).some(v=>!v.empty);
function blYmNow(){const cur=blCurYm();let m=cur;if(!blHasData(cur)){const L=blAllMonths().filter(blHasData),P=L.filter(x=>x<=cur);m=P.length?P[P.length-1]:L.length?L[L.length-1]:cur}blYm=m;blSel=null;render();if(m!==cur)toast(`이번 달 청구 내역이 없어 가장 최근 달(${blYmTxt(m)})로 왔어요`)}
let blYp=null;
function blYmPickClose(){if(blYp){blYp.remove();blYp=null;document.removeEventListener('mousedown',blYmOut,true);document.removeEventListener('keydown',blYmKey,true)}}
const blYmOut=e=>{if(blYp&&!blYp.contains(e.target)&&e.target.id!=='blym_btn')blYmPickClose()},blYmKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();blYmPickClose()}};
function blYmPick(btn,y){if(blYp&&y==null){blYmPickClose();return}y=y||+blYm.slice(0,4);const has=new Set(blAllMonths().filter(m=>m.startsWith(y+'-')).filter(blHasData)),cur=blCurYm();
 if(!blYp){blYp=document.createElement('div');blYp.id='blymp';document.body.appendChild(blYp);document.addEventListener('mousedown',blYmOut,true);document.addEventListener('keydown',blYmKey,true)}
 const r=(btn||$('blym_btn')).getBoundingClientRect();blYp.style.left=r.left+'px';blYp.style.top=(r.bottom+4)+'px';
 blYp.innerHTML=`<div class="ypy"><button onclick="blYmPick(null,${y-1})" title="이전 해">‹</button><b>${y}년</b><button onclick="blYmPick(null,${y+1})" title="다음 해">›</button></div><div class="ypg">${Array.from({length:12},(_,i)=>{const m=y+'-'+String(i+1).padStart(2,'0');return `<button class="${m===blYm?'on':''}${m===cur?' cur':''}" onclick="blYm='${m}';blSel=null;blYmPickClose();render()">${i+1}월${has.has(m)?'<i></i>':''}</button>`}).join('')}</div><div class="ypf muted">● 청구 내역 있음</div>`}
function blShift(d){const [y,m]=blYm.split('-').map(Number),t=new Date(y,m-1+d,1);blYm=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0');blSel=null;render()}
const BL_BD={a:'<span class="blbd a">자동</span>',s:'<span class="blbd s">매출 연동</span>',m:'<span class="blbd m">수정됨</span>',u:'<span class="blbd u">수동</span>'};
function renderBill(){if(!blYm)blYm=blCurYm();if(blYp)blYmPickClose();const el=$('blv');if(!el)return;if(typeof ubGate==='function'&&ubGate())return;if(blSel&&!(bills[blSel]||blMonth(blSel.slice(0,7)).some(v=>v.key===blSel)))blSel=null;
 if(blSel)blChkSync(blSel);el.innerHTML=blSel?blDetailHTML(blView(blSel)):blListHTML();if(blSel){blSelBar(blSel);blShBar(blSel)}if(typeof crInit==='function')crInit()}
// 같은 달 · 같은 거래처 청구서가 여러 장이면 위에 탭처럼 보여 줌
function blGroupBar(v){const G=blGroup(v.ym,v.client);if(G.length<2)return '';return `<div class="blgrp"><span class="muted">${+v.ym.slice(5)}월 ${esc(v.client)} 청구서 ${G.length}장</span>${G.map(b=>{const x=blView(b.id);return `<button class="${b.id===v.key?'on':''}" onclick="blOpen('${esc(b.id)}')">${esc(b.label||(blIsPrim(b)?'기본':'나눔'))} · ₩${blWon(x.T.tot)}${b.locked?' ✓':''}</button>`}).join('')}</div>`}
function blLineUnit(x){return String((x&&(x.unit||(x.auto&&x.auto.unit)))||'').trim()}
function blQtyMix(L){const u=new Set();L.forEach(v=>(v.lines||[]).forEach(x=>{const s=blLineUnit(x);if(s)u.add(s)}));return u.size>1}
function blListFoot(l){if(!l.length)return '';const S=l.reduce((a,v)=>({qty:a.qty+(+v.T.qty||0),sup:a.sup+v.T.sup,vat:a.vat+v.T.vat,tot:a.tot+v.T.tot}),{qty:0,sup:0,vat:0,tot:0});
 return `<tfoot id="bltf"><tr class="bltot"><td colspan="2">합계 (${l.length}건)</td><td></td><td class="r">${blQtyMix(l)?'':S.qty.toLocaleString('ko-KR')}</td><td class="r">${blWon(S.sup)}</td><td class="r">${blWon(S.vat)}</td><td class="r"><b>₩${blWon(S.tot)}</b></td><td></td><td></td></tr></tfoot>`}
function blListHTML(){const nEx=blExclList(blYm).length,L=blMonth(blYm),_p=new Set(L.map(v=>v.key));[...blLs].forEach(k=>{if(!_p.has(k))blLs.delete(k)});const _n=blLs.size,k=blNk(blF.k),l=L.filter(v=>(!blF.st||v.status===blF.st)&&(!k||blNk([v.client,...v.lines.map(x=>x.item+' '+(x.orderNo||''))].join(' ')).includes(k))),
  T=L.reduce((a,v)=>a+v.T.tot,0),todo=L.filter(v=>v.status==='todo'&&!v.empty).length,done=L.filter(v=>v.status==='done').length,wn=L.filter(v=>v.warn.some(w=>w.c==='wn')).length,pend=blPending();
 return `<div class="blsum"><div><small>${blYmTxt(blYm)} 청구 합계</small><b>₩${blWon(T)}</b></div><div><small>미청구</small><b>${todo}건</b></div><div><small>청구완료</small><b>${done}건</b></div><div><small>누락 경고</small><b${wn?' class="neg"':''}>${wn}건</b></div></div>
 ${pend.length?`<div class="blalert">⚠ 이전 달 미청구 ${pend.length}건: ${pend.slice(0,4).map(v=>`<a href="#" onclick="blYm='${v.ym}';blSel=null;render();return false">${blYmTxt(v.ym)} ${esc(v.client)}</a>`).join(', ')}${pend.length>4?' …':''}</div>`:''}
 <div class="card"><div class="filters"><button onclick="blShift(-1)" title="이전 달">‹</button><button class="blym" id="blym_btn" onclick="blYmPick(this)" title="월 고르기">${blYmTxt(blYm)} ▾</button><button onclick="blShift(1)" title="다음 달">›</button><button onclick="blYmNow()" title="이번 달 (청구 내역이 없으면 가장 최근 청구 내역이 있는 달)">이번 달</button>
 <input id="blk" placeholder="검색" value="${esc(blF.k)}" oninput="blF.k=this.value;render()" style="width:220px"><select id="blst" onchange="blF.st=this.value;render()"><option value="">전체 상태</option><option value="todo"${blF.st==='todo'?' selected':''}>미청구</option><option value="done"${blF.st==='done'?' selected':''}>청구완료</option></select>
 ${nEx?`<a href="#" class="blexl" onclick="blExclUi(blYm,'');return false" title="이 달 청구에서 제외한 자동 줄 — 눌러서 되돌리기">제외됨 ${nEx}</a>`:''}<span style="flex:1"></span><button id="blcp_btn" style="${_n?'':'display:none'}" onclick="blBulkCopy()">복사 (${_n})</button><button id="bldl_btn" class="d" style="${_n?'':'display:none'}" onclick="blBulkDel()">삭제 (${_n})</button><button onclick="xlsxList('bltb','${blYmTxt(blYm)} 청구서','청구서목록_${blYm}.xlsx')">엑셀 저장</button><button onclick="pdfList('bltb','${blYmTxt(blYm)} 청구서','청구서목록_${blYm}.pdf')">PDF 저장</button><button class="p" onclick="blNew()">+ 추가</button></div>
 <div class="tw"><table class="blt" data-rz="bill_list2"><colgroup><col style="width:30px"><col style="width:200px"><col style="width:70px"><col style="width:110px"><col style="width:130px"><col style="width:110px"><col style="width:140px"><col style="width:96px"><col></colgroup><thead><tr><th class="lbcc" data-rzmin="24"><input type="checkbox" id="bl_all" aria-label="전체 선택"${l.length&&l.every(v=>blLs.has(v.key))?' checked':''} onclick="event.stopPropagation();blLsAll(this.checked)"></th><th>거래처</th><th class="c">품목</th><th class="r">수량</th><th class="r">공급가액</th><th class="r">부가세</th><th class="r">총액</th><th class="c">상태</th><th>누락 경고</th></tr></thead>
 <tbody id="bltb">${l.length?l.map(v=>`<tr class="r" data-id="${esc(v.key)}" onclick="blOpen(this.dataset.id)"><td class="lbcc" onclick="event.stopPropagation()"><input type="checkbox" class="blsck" value="${esc(v.key)}"${blLs.has(v.key)?' checked':''} aria-label="청구서 선택" onchange="blLsTick(this.value,this.checked)"></td><td><b>${esc(v.client)}</b>${v.n>1||v.label?` <span class="bllb${v.prim?' p':''}" title="같은 달 ${esc(v.client)} 청구서 ${v.n}장">${esc(v.label||'기본')}</span>`:''}</td><td class="c">${v.lines.length}</td><td class="r">${v.T.qty.toLocaleString('ko-KR')}</td><td class="r">${blWon(v.T.sup)}</td><td class="r">${blWon(v.T.vat)}</td><td class="r"><b>₩${blWon(v.T.tot)}</b></td><td class="c">${v.status==='done'?'<span class="blst d">청구완료</span>':v.empty?'<span class="blst e">출고 없음</span>':'<span class="blst n">미청구</span>'}</td><td>${v.warn.map(w=>`<span class="${w.c}">⚠ ${esc(w.t)}</span>`).join('<br>')}</td></tr>`).join(''):`<tr><td colspan="9" class="muted">${blYmTxt(blYm)} 청구서가 없습니다.</td></tr>`}</tbody>${blListFoot(l)}</table></div></div>`}
// ---- 청구서 목록: 선택 칸 · 복사 · 삭제 (생산 관리 목록과 같은 방식) ----
const blLs=new Set();
function blLsCount(){const n=blLs.size;[['blcp_btn','복사'],['bldl_btn','삭제']].forEach(([id,t])=>{const b=$(id);if(b){b.style.display=n?'':'none';b.textContent=`${t} (${n})`}});
 const all=$('bl_all'),c=[...document.querySelectorAll('#bltb input.blsck')];if(all){const k=c.filter(x=>x.checked).length;all.checked=!!c.length&&k===c.length;all.indeterminate=k>0&&k<c.length}}
function blLsTick(k,on){on?blLs.add(k):blLs.delete(k);blLsCount()}
function blLsAll(on){document.querySelectorAll('#bltb input.blsck').forEach(c=>{c.checked=on;on?blLs.add(c.value):blLs.delete(c.value)});blLsCount()}
const blLsViews=()=>blMonth(blYm).filter(v=>blLs.has(v.key));
// 복사: 고른 청구서마다 같은 달·거래처에 새 수동 청구서(자동 줄 꺼짐 · 미청구). 줄은 보이는 그대로 수동 줄로, 발행 일자·도착지·비고도 복사. 구분명 '<원래 구분명>-복사'(겹치면 -복사2 …)
function blCopyCore(v){const used=new Set(blGroup(v.ym,v.client).map(b=>blLabel(b))),base=(v.label||'기본')+'-복사';let lb=base,k=2;while(used.has(lb))lb=base+(k++);
 const b=blNewSplit(v.ym,v.client,lb,v.b);b.auto=false;b.manual=true;b.memo=v.b.memo;
 b.lines=v.lines.map(l=>blNormLine({src:'manual',item:l.item,spec:l.spec,orderNo:l.orderNo||'',qty:l.qty,price:l.price,vat:l.vat,total:l.total,memo:l.memo,date:l.src==='manual'?l.date:'',sFrom:l.src==='manual'?l.sFrom:'',sDest:l.src==='manual'?l.sDest:'',sMemo:l.src==='manual'?l.sMemo:''}));b.ships=(v.b.ships||[]).map(x=>blNormShip({...x,id:''}));return b}
function blBulkCopy(){const V=blLsViews();if(!V.length)return;V.forEach(blCopyCore);blLs.clear();save();render();toast(`${V.length}건을 복사했습니다`)}
// 삭제: 짧은 확인 → 저장된 청구서는 지우고, 자동 줄(출고 없음 자리표 포함)은 이 달 청구에서 제외('제외됨'에서 되돌림). 한 번 저장 → Ctrl+Z 한 번으로 되돌림
async function blBulkDel(){const V=blLsViews();if(!V.length)return;
 const lk=V.filter(v=>v.b.locked).length,AR=new Map(V.map(v=>[v.key,blAutoRefs(v.key)]));
 if(!await uiConfirm(`청구서 ${V.length}건을 삭제할까요?${lk?`\n(청구완료 ${lk}건 포함)`:''}`,'삭제'))return;
 V.forEach(v=>blRemoveCore(v.key));
 const G=new Map();V.forEach(v=>{const A=AR.get(v.key);if(!A.length)return;const h=blHome(v.ym,v.client);G.set(h,[...(G.get(h)||[]),...A])});G.forEach((A,h)=>blExclPut(blGet(h),A,'del'));
 V.forEach(v=>blLs.delete(v.key));if(V.some(v=>v.key===blSel))blSel=null;
 save();render();toast(`${V.length}건을 삭제했습니다`)}
function blOpen(key){if(typeof ubTab!=='undefined')ubTab='bill';blYm=key.slice(0,7);blSel=key;if(page!=='bill')go('bill');else render()}
function blDetailHTML(v){const lk=v.b.locked,P=blParty(),dest=v.b.dest||v.client;
 return `<div class="blhd"><button data-back onclick="blSel=null;render()">‹ 목록</button><h2>${+v.ym.slice(5)}월 청구내역서 · ${esc(v.client)}</h2>${v.label||blGroup(v.ym,v.client).length>1?`<span class="bllb${v.prim?' p':''}">${esc(v.label||'기본')}</span>`:''}${lk?'<span class="blst d">청구완료</span>':'<span class="blst n">미청구</span>'}${v.b.auto?'':'<span class="blst e" title="이 청구서에는 자동 줄이 들어오지 않아요 (수동 줄만)">수동 청구서</span>'}<span style="flex:1"></span>
 ${lk?`<button onclick="blUnlock('${esc(v.key)}')">잠금 해제</button>`:`<button onclick="blInfo('${esc(v.key)}')">청구서 수정</button>`}${v.prim?'':`<button onclick="blMergeUi('${esc(v.key)}')" title="이 청구서의 줄을 모두 다른 청구서로 합치고 이 청구서는 없앱니다">합치기</button>`}<button onclick="blPreview('${esc(v.key)}')">미리보기</button><button onclick="blXlsx('${esc(v.key)}')">엑셀 저장</button><button onclick="blPDF('${esc(v.key)}')">PDF 저장</button>${lk?'':`<button class="p" onclick="blLock('${esc(v.key)}')">청구완료</button>`}</div>
 ${v.warn.length?`<div class="blalert">${v.warn.map(w=>`<span class="${w.c}">⚠ ${esc(w.t)}${w.dup?` <button class="blrb" onclick="blDupExcl('${esc(v.key)}','${esc(w.dup)}')" title="이 달 청구에서 이 자동 줄을 뺍니다 (되돌릴 수 있음)">중복 제외</button>`:''}</span>`).join('')}</div>`:''}
 ${blGroupBar(v)}<div class="card"><div class="blmeta"><span>세금계산서 발행 일자 <b>${esc(blIssue(v))}</b></span><span>도착지 <b>${esc(dest)}</b></span>${v.b.memo?`<span>비고 <b>${esc(v.b.memo)}</b></span>`:''}${v.excl.length?`<span><a href="#" class="blexl" onclick="blExclUi('${esc(v.ym)}','${esc(v.key)}');return false" title="이 청구서에서 제외한 자동 줄 — 눌러서 되돌리기">제외됨 ${v.excl.length}</a></span>`:''}</div>
 <h3 class="blh3">1. 청구 내역<span id="blselbar" class="blselbar"></span><span style="flex:1"></span><span class="blsec" id="bl_lbtn"></span></h3><div class="tw"><table class="blt" data-rz="bill_lines3"><colgroup><col style="width:34px"><col style="width:200px"><col style="width:120px"><col style="width:80px"><col style="width:90px"><col style="width:110px"><col style="width:100px"><col style="width:120px"><col style="width:150px"><col style="width:130px"></colgroup><thead><tr><th class="c"><input type="checkbox" title="모두 선택" onclick="event.stopPropagation();blTickAll('${esc(v.key)}',this.checked)"${v.lines.length&&v.lines.every(l=>blChk.has(l.id))?' checked':''}></th><th>품명</th><th>오더 · 규격</th><th class="r">수량</th><th class="r">단가</th><th class="r">공급가액</th><th class="r">부가세</th><th class="r">총액</th><th>비고</th><th>구분</th></tr></thead><tbody>
 ${v.lines.map(l=>`<tr class="r" title="클릭하여 수정" onclick="blLnRow('${esc(v.key)}','${esc(l.id)}')"><td class="c" onclick="event.stopPropagation()"><input type="checkbox" data-id="${esc(l.id)}" onchange="blTick('${esc(v.key)}',this.dataset.id,this.checked)"${blChk.has(l.id)?' checked':''}></td><td><b>${esc(l.item)}</b></td><td class="muted">${esc([l.orderNo,l.spec].filter(Boolean).join(' · '))}</td><td class="r${+l.qty<0?' neg':''}">${(+l.qty||0).toLocaleString('ko-KR')}</td><td class="r">${l.vat==='inc'?'<small class="muted">VAT 포함</small>':l.price?'₩'+blWon(l.price):l.sample?'<small class="muted">샘플</small>':'<span class="wn">없음</span>'}</td><td class="r">${blWon(l.c.sup)}</td><td class="r">${blWon(l.c.vat)}</td><td class="r"><b>${blWon(l.c.tot)}</b></td><td>${esc(l.memo)}</td><td>${BL_BD[l.badge]||''}${l.priceSrc==='오더 단가'?' <small class="muted">오더 단가</small>':''}${l.auto&&l.auto.split?' <small class="muted" title="매출 / 청구서의 한 행을 납품한 달별로 나눠 청구 (그 달 납품 수량 × 매출 단가)">납품 달별</small>':''}</td></tr>`).join('')||'<tr><td colspan="10" class="muted">청구 줄이 없습니다.</td></tr>'}
 <tr class="bltot"><td></td><td>합 계</td><td></td><td class="r">${v.T.qty.toLocaleString('ko-KR')}</td><td></td><td class="r">${blWon(v.T.sup)}</td><td class="r">${blWon(v.T.vat)}</td><td class="r">₩${blWon(v.T.tot)}</td><td></td><td></td></tr></tbody></table></div></div>
 <div class="card"><h3 class="blh3">2. 출고 내역<span class="muted" style="font-size:12px;font-weight:normal">생산 관리 최종 납품 · 수동 줄 일자 · 청구서 전용 출고</span><span style="flex:1"></span><span class="blsec" id="bl_sbtn"></span></h3><div class="tw"><table class="blt" data-rz="bill_ships2"><colgroup><col style="width:34px"><col style="width:220px"><col style="width:110px"><col style="width:110px"><col style="width:100px"><col style="width:170px"><col style="width:170px"><col></colgroup><thead><tr><th class="c"><input type="checkbox" id="bl_sall" title="모두 선택" onclick="event.stopPropagation();blShTickAll('${esc(v.key)}',this.checked)"${v.ships.length&&v.ships.every(s=>blSChk.has(s.id))?' checked':''}></th><th>품명</th><th>일자</th><th>오더</th><th class="r">수량</th><th>출고처</th><th>도착지</th><th>비고</th></tr></thead><tbody id="bl_stb">
 ${v.ships.map(s=>`<tr class="r" title="클릭하여 수정" onclick="blShRow('${esc(v.key)}','${esc(s.id)}')"><td class="c" onclick="event.stopPropagation()"><input type="checkbox" data-id="${esc(s.id)}" onchange="blShTick('${esc(v.key)}',this.dataset.id,this.checked)"${blSChk.has(s.id)?' checked':''}></td><td>${esc(s.item)}${s.bo?' <span class="blbd u" title="청구서에만 저장된 출고 (생산 관리에 없음)">청구서 전용</span>':''}</td><td>${esc(s.date)}</td><td>${esc(s.orderNo)}</td><td class="r">${(+s.qty||0).toLocaleString('ko-KR')}</td><td>${esc(s.from||P.name)}</td><td>${esc(s.dest||dest)}</td><td>${esc(s.memo)}</td></tr>`).join('')||'<tr><td colspan="8" class="muted">출고 내역이 없습니다.</td></tr>'}
 <tr class="bltot"><td></td><td>합 계</td><td></td><td></td><td class="r">${v.ships.reduce((a,s)=>a+(+s.qty||0),0).toLocaleString('ko-KR')}</td><td></td><td></td><td></td></tr></tbody></table></div></div>`}
function blIssue(v){if(v.b.issue)return v.b.issue;const [y,m]=v.ym.split('-').map(Number);return ymd(new Date(y,m,0))}
function blGet(key){if(!bills[key])bills[key]=blBill(key);return bills[key]}
// 새 청구서
function blNew(){const cs=[...new Set([...orders.map(o=>o.client),...(typeof contacts!=='undefined'?contacts.map(c=>c.company):[]),...sales.map(s=>s.client)].filter(Boolean))].sort();
 $('dt').textContent='청구서 추가';$('dbody').innerHTML=`<div class="blform"><label>월<input id="bln_ym" type="month" value="${blYm}"></label><label>거래처<input id="bln_c" list="bln_dl"></label><label class="w blck"><input id="bln_man" type="checkbox"> 수동 청구서 (자동 줄 없이 직접 적은 줄만 · 선청구 등)</label><label class="w">구분명 (선택)<input id="bln_lb"></label><datalist id="bln_dl">${cs.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></div>`;
 $('dfoot').innerHTML='<button class="p" onclick="blNewOk()">확인</button><button onclick="dlg.close()">취소</button>';if(!dlg.open)dlg.showModal();setTimeout(()=>$('bln_c').focus(),0)}
function blNewOk(){const ym=$('bln_ym').value,c=$('bln_c').value.trim();if(!/^\d{4}-\d{2}$/.test(ym))return uiAlert('월을 선택하세요.');if(!c)return uiAlert('거래처를 입력하세요.');
 const man=$('bln_man').checked,lb=$('bln_lb').value.trim();let b;if(man){b=blNewSplit(ym,c,lb);b.auto=false}else{b=blGet(blHome(ym,c));if(lb&&!b.label)b.label=lb}b.manual=true;save();dlg.close();blOpen(b.id)}
// 청구서 정보 (발행일 · 도착지 · 비고)
function blInfo(key){const v=blView(key),b=v.b;$('dt').textContent='청구서 수정';
 $('dbody').innerHTML=`<div class="blform"><label class="w">구분명 (선택 · 같은 달 같은 거래처 청구서가 여러 장일 때 구분)<input id="bli_lb" value="${esc(b.label)}" placeholder="${v.prim?'기본':'예: 2차분'}"></label><label>청구 월<input id="bli_ym" type="month" value="${esc(v.ym)}"></label><label class="blck"><input id="bli_au" type="checkbox"${b.auto?' checked':''}> 자동 줄 (매출 / 청구서 · 최종 납품에서 자동으로 채움)</label><label>세금계산서 발행 일자<input id="bli_is" type="date" value="${esc(blIssue(v))}"></label><label>도착지<input id="bli_de" value="${esc(b.dest)}" placeholder="${esc(v.client)}"></label><label class="w">비고<input id="bli_me" value="${esc(b.memo)}"></label></div>`;
 const canDel=bills[key]&&!v.lines.some(l=>l.src==='auto'),nm=v.lines.length;
 $('dfoot').innerHTML=`${canDel?`<button class="d" onclick="blDel('${esc(key)}',${nm})">청구서 삭제</button>`:''}<button class="p" onclick="blInfoOk('${esc(key)}')">확인</button><button onclick="dlg.close()">취소</button>`;if(!dlg.open)dlg.showModal()}
async function blInfoOk(key){const v=blView(key),ym=$('bli_ym').value,au=$('bli_au').checked,is=$('bli_is').value,de=$('bli_de').value.trim(),me=$('bli_me').value.trim(),lb=$('bli_lb')?$('bli_lb').value.trim():v.b.label;
 if(!/^\d{4}-\d{2}$/.test(ym))return uiAlert('청구 월을 고르세요.');const nA=blAutoLines(key).length;let conv=false;
 if((ym!==v.ym||(!au&&v.b.auto))&&nA){const mv=ym!==v.ym,c=await uiChoice(`매출·납품에서 자동으로 들어온 ${nA}줄을 어떻게 할까요?`,mv?[{t:'새 달로 같이 옮기기',c:'p'},{t:'원래 달에 두기'}]:[{t:'지금 숫자로 고정',c:'p'},{t:'이 청구서에서 빼기'}]);if(c<0)return;conv=c===0}
 dlg.close();const b=blGet(key);b.issue=is&&is!==blIssue({...v,b:{...b,issue:''}})?is:'';b.dest=de;b.memo=me;b.label=lb;
 let k=key;if(ym!==v.ym)k=blSetMonth(key,ym,conv,!au&&b.auto);else if(!au&&b.auto)blSetAuto(key,false,conv);if(au&&!bills[k].auto)blSetAuto(k,true);
 save();blSel=k;if(ym!==v.ym)blYm=ym;render();if(ym!==v.ym)toast(`${blYmTxt(ym)}로 옮겼어요`)}
async function blDel(key,n){const b=bills[key];if(b&&b.auto&&!blIsPrim(b)&&blView(key).lines.some(l=>l.src==='auto')){dlg.close();return blMergeUi(key)}if(!await uiConfirm(n?`이 청구서를 줄 ${n}개와 함께 삭제할까요?`:'이 청구서를 삭제할까요?'))return;blRemoveCore(key);blSel=null;save();dlg.close();render()}
// 줄 추가 / 수정
function blLine(key,id,force,ref){const lk0=blBill(key).locked;if(lk0&&!force)return;const v=lk0?blViewLive(key):blView(key);const l=id?v.lines.find(x=>x.id===id)||(ref&&v.lines.find(x=>x.src==='auto'&&x.ref===ref)):null;if(id&&!l)return;if(l)id=l.id;
 const x=l?{...l}:blNormLine({src:'manual'});blDraft={key,id,src:x.src,ref:x.ref,auto:l&&l.auto,unlock:lk0};const man=x.src==='manual';
 $('dt').innerHTML=(l?'청구 줄 수정 ':'청구 줄 추가 ')+(l?BL_BD[l.badge]:BL_BD.u);
 $('dbody').innerHTML=`<div class="blform">${man?`<label>일자 (선택 · 넣으면 출고 내역에도 표시)<input id="bll_date" type="date" value="${esc(x.date)}"></label><label>오더번호 (선택)<input id="bll_ono" value="${esc(x.orderNo||'')}"></label>`:''}<label class="${man?'':'w'}">품명<input id="bll_item" value="${esc(x.item)}"></label>
 <label>규격<input id="bll_spec" value="${esc(x.spec)}"></label><label>부가세<select id="bll_vat" onchange="blCalcUi()"><option value="ex"${x.vat==='ex'?' selected':''}>별도 (10%)</option><option value="inc"${x.vat==='inc'?' selected':''}>포함 금액</option></select></label>
 <label>수량${man?' (빼는 줄은 −)':''}<input id="bll_qty" inputmode="decimal" value="${x.qty||''}" oninput="blCalcUi()"></label><label class="blex">단가<input id="bll_price" inputmode="decimal" value="${x.price||''}" oninput="blCalcUi()"></label><label class="blinc">총액 (VAT 포함)<input id="bll_total" inputmode="decimal" value="${x.total||''}" oninput="blCalcUi()"></label>
 <label class="w">비고<input id="bll_memo" value="${esc(x.memo)}"></label></div><div class="blcalc" id="bll_calc"></div>${l&&l.auto?`<div class="muted" style="font-size:12px;margin-top:6px">자동 값: 수량 ${l.auto.qty.toLocaleString('ko-KR')} · 단가 ${l.auto.price?blWon(l.auto.price):'없음'}${l.auto.priceSrc?' ('+l.auto.priceSrc+')':''}</div>`:''}`;
 const extra=!l?'':man?`<button class="d" onclick="blLineDel()">삭제</button>`:l.badge==='m'?`<button onclick="blLineReset()">자동 값으로 되돌리기</button>`:`<button onclick="blLineRemove()">청구서에서 빼기</button>`;
 $('dfoot').innerHTML=`${extra}<button class="p" onclick="blLineOk()">확인</button><button onclick="dlg.close()">취소</button>`;blCalcUi();if(!dlg.open)dlg.showModal()}
const blNum=id=>{const v=+String($(id).value).replace(/[,\s원₩]/g,'');return isFinite(v)?v:NaN};
function blCalcUi(){const inc=$('bll_vat').value==='inc';document.querySelectorAll('.blform .blex').forEach(e=>e.style.display=inc?'none':'');document.querySelectorAll('.blform .blinc').forEach(e=>e.style.display=inc?'':'none');
 const c=blCalc({vat:inc?'inc':'ex',qty:blNum('bll_qty')||0,price:blNum('bll_price')||0,total:blNum('bll_total')||0});$('bll_calc').innerHTML=`<span>공급가액 ${blWon(c.sup)}</span><span>부가세 ${blWon(c.vat)}</span><b>총액 ₩${blWon(c.tot)}</b>`}
function blLineOk(){blDraftUnlock();const d=blDraft,b=blGet(d.key),q=blNum('bll_qty'),p=blNum('bll_price'),t=blNum('bll_total'),vat=$('bll_vat').value;
 if([q,p,t].some(isNaN))return uiAlert('숫자를 확인하세요.');const item=$('bll_item').value.trim();if(!item)return uiAlert('품명을 입력하세요.');if(vat==='inc'&&!t)return uiAlert('총액을 입력하세요.');
 const o={item,spec:$('bll_spec').value.trim(),qty:q,price:vat==='inc'?0:p,vat,total:vat==='inc'?t:0,memo:$('bll_memo').value.trim()};
 if(d.src==='manual'){o.date=$('bll_date').value;o.orderNo=$('bll_ono').value.trim();const i=b.lines.findIndex(l=>l.id===d.id);if(i>=0)b.lines[i]=blNormLine({...b.lines[i],...o});else b.lines.push(blNormLine({...o,src:'manual'}))}
 else{b.lines=b.lines.filter(l=>!(l.src==='auto'&&l.ref===d.ref));b.lines.push(blNormLine({...o,src:'auto',ref:d.ref,edited:true,autoQty:d.auto?d.auto.qty:0,autoPrice:d.auto?d.auto.price:0}))}
 save();dlg.close();render()}
function blLineReset(){blDraftUnlock();const d=blDraft,b=blGet(d.key);b.lines=b.lines.filter(l=>!(l.src==='auto'&&l.ref===d.ref));save();dlg.close();render()}
async function blLineRemove(){const d=blDraft;if(!await uiConfirm('이 줄을 청구서에서 뺄까요? (누락 경고로 계속 표시됩니다)'))return;blDraftUnlock();const b=blGet(d.key);b.lines=b.lines.filter(l=>!(l.src==='auto'&&l.ref===d.ref));b.lines.push(blNormLine({src:'auto',ref:d.ref,removed:true}));save();dlg.close();render()}
async function blLineDel(){const d=blDraft;if(!await uiConfirm('이 줄을 삭제할까요?'))return;blDraftUnlock();const b=blGet(d.key);b.lines=b.lines.filter(l=>l.id!==d.id);save();dlg.close();render()}
// ---- 나누기 · 옮기기 · 합치기 (공용 핵심: 저장은 부르는 쪽에서 한 번 → Ctrl+Z 한 번으로 되돌림) ----
// 자동 줄은 ref 소속(own[])만 옮기고, 그 줄의 수정/뺀 기록(b.lines의 auto 줄)도 함께 옮김. 수동 줄은 줄 자체를 옮김
function blOwnNow(key){const b=bills[key],v=blView(key);if(!b||blIsPrim(b))return [];const A=(blAuto(v.ym)[v.client]||[]).filter(a=>blOwner(v.ym,v.client,a.ref)===key).map(a=>a.ref);
 return [...new Set([...A,...b.lines.filter(l=>l.src==='auto').map(l=>l.ref)])]}
function blMoveCore(fromKey,toKey,sel){if(fromKey===toKey||!sel.length)return 0;const F=blGet(fromKey),T=blGet(toKey);if(F.ym!==T.ym||F.client!==T.client)throw new Error('같은 달 · 같은 거래처 청구서끼리만 옮길 수 있습니다');
 if(!T.auto&&sel.some(l=>l.src==='auto'))throw new Error('자동 줄이 꺼진 청구서로는 자동 줄을 옮길 수 없습니다 (수동 줄만)');if(!blIsPrim(F))F.own=blOwnNow(fromKey);if(!blIsPrim(T))T.own=blOwnNow(toKey);let n=0;
 sel.forEach(l=>{if(l.src==='auto'&&l.ref){const refs=new Set([l.ref]);F.own=F.own.filter(r=>!refs.has(r));if(!blIsPrim(T)&&!T.own.includes(l.ref))T.own.push(l.ref);
   Object.values(bills).forEach(b=>{if(b!==T&&b.ym===F.ym&&b.client===F.client&&!blIsPrim(b)&&b.own.includes(l.ref))b.own=b.own.filter(r=>r!==l.ref)});
   const mv=F.lines.filter(x=>x.src==='auto'&&x.ref===l.ref);F.lines=F.lines.filter(x=>!mv.includes(x));T.lines=T.lines.filter(x=>!(x.src==='auto'&&x.ref===l.ref)).concat(mv);n++}
  else{const i=F.lines.findIndex(x=>x.id===l.id);if(i>=0){T.lines.push(F.lines.splice(i,1)[0]);n++}}});return n}
function blNewSplit(ym,c,label,from){const P=blKey(ym,c),b=blNormBill({id:P+'#'+uid(),ym,client:c,label,created:new Date().toISOString()});if(from){b.dest=from.dest;b.issue=from.issue}bills[b.id]=b;return b}
function blSplitCore(fromKey,sel,label){const F=blGet(fromKey),b=blNewSplit(F.ym,F.client,label,F);blMoveCore(fromKey,b.id,sel);return b}
// 다른 달 청구서로 나누기: 같은 거래처 그 달의 기본 청구서(구분명을 적으면 그 이름의 청구서, 없으면 새로). 같은 달이면 예전 나누기
function blSplitTo(fromKey,ym,label){const F=blGet(fromKey);if(ym===F.ym)return null;const c=F.client;
 if(label){const x=Object.values(bills).find(b=>b.ym===ym&&b.client===c&&b.label===label);return x?x.id:''}return blHome(ym,c)}
function blSplitXCore(fromKey,sel,ym,label){const F=blGet(fromKey);if(!/^\d{4}-\d{2}$/.test(ym||''))throw new Error('월(YYYY-MM)이 올바르지 않습니다');if(ym===F.ym)return blSplitCore(fromKey,sel,label);
 const c=F.client,tk=blSplitTo(fromKey,ym,label),T=tk?blGet(tk):blNewSplit(ym,c,label,F);sel=sel.filter(l=>!l.gone);
 if(!T.auto&&sel.some(l=>l.src==='auto'))throw new Error('자동 줄이 꺼진 청구서로는 자동 줄을 옮길 수 없습니다 (수동 줄만)');
 if(!blIsPrim(F))F.own=blOwnNow(fromKey);if(!blIsPrim(T)&&tk)T.own=blOwnNow(T.id);const at=new Date().toISOString();let n=0;
 sel.forEach(l=>{if(l.src!=='auto'||!l.ref){const i=F.lines.findIndex(x=>x.id===l.id);if(i>=0){T.lines.push(F.lines.splice(i,1)[0]);n++}return}
  const rec=F.lines.filter(x=>x.src==='auto'&&x.ref===l.ref);F.lines=F.lines.filter(x=>!rec.includes(x));F.own=F.own.filter(r=>r!==l.ref);
  Object.values(bills).forEach(b=>{if(b.ym===F.ym&&b.client===c&&!blIsPrim(b)&&b.own.includes(l.ref))b.own=b.own.filter(r=>r!==l.ref)});
  const xo=blXOf(l.ref);let nr;
  if(xo){const H=Object.values(bills).find(b=>b.ym===F.ym&&b.client===c&&(b.xm||[]).some(x=>x.ym===xo.ym&&x.ref===xo.ref));if(H)H.xm=H.xm.filter(x=>!(x.ym===xo.ym&&x.ref===xo.ref));
   if(xo.ym===ym)nr=xo.ref;else{T.xm.push({id:uid(),ym:xo.ym,ref:xo.ref,at});nr=blXRef(xo.ref,xo.ym)}}
  else{T.xm.push({id:uid(),ym:F.ym,ref:l.ref,at});nr=blXRef(l.ref,F.ym)}
  T.lines=T.lines.filter(x=>!(x.src==='auto'&&x.ref===nr)).concat(rec.map(x=>({...x,ref:nr})));if(!blIsPrim(T)&&!T.own.includes(nr))T.own.push(nr);n++});
 return {b:T,n}}
// 다른 달로 옮긴 줄 되돌리기(옮기기 취소): 그 줄의 수정 기록은 원래 달 청구서로
function blXBack(id){const x=blXmAll().find(x=>x.id===id);if(!x)return false;const T=bills[x.key],r=blXRef(x.ref,x.ym);T.xm=T.xm.filter(e=>e.id!==id);
 const rec=[];Object.values(bills).forEach(b=>{if(b.ym!==x.tym||b.client!==x.client)return;b.own=b.own.filter(o=>o!==r);const m=b.lines.filter(l=>l.src==='auto'&&l.ref===r);if(m.length){rec.push(...m);b.lines=b.lines.filter(l=>!m.includes(l))}});
 if(rec.length){const H=blGet(blOwner(x.ym,x.client,x.ref));H.lines=H.lines.filter(l=>!(l.src==='auto'&&l.ref===x.ref)).concat(rec.map(l=>({...l,ref:x.ref})))}return true}
// 청구서를 없앨 때 다른 달에서 옮겨 온 줄 기록(xm)은 그 달 기본 청구서로 넘김
function blXKeep(b){if(!b||!(b.xm||[]).length)return;const H=blGet(blHome(b.ym,b.client));if(H!==b)H.xm.push(...b.xm);b.xm=[]}
function blMergeCore(key,intoKey){const b=bills[key];if(!b||blIsPrim(b))throw new Error('기본 청구서는 합칠 수 없습니다 (나눈 청구서를 기본 청구서로 합치세요)');const into=intoKey||blKey(b.ym,b.client);
 const v=blView(key);blMoveCore(key,into,v.lines);const T=blGet(into),rest=b.lines.filter(l=>l.src==='auto'&&!T.lines.some(x=>x.src==='auto'&&x.ref===l.ref));T.lines.push(...rest);if(!blIsPrim(T))rest.forEach(l=>{if(!T.own.includes(l.ref))T.own.push(l.ref)});T.ships=[...(T.ships||[]),...(b.ships||[])];T.xm.push(...(b.xm||[]));b.xm=[];if(b.pays&&b.pays.length)T.pays=[...(T.pays||[]),...b.pays];delete bills[key];return into}
// ---- 수동 줄 · 자동 줄 끄기 · 청구 월 옮기기 · 삭제 (공용 핵심, 저장은 부르는 쪽에서) ----
// 잠긴(청구완료) 청구서: 고정본(frozen)의 자동 줄은 그대로 두고 수동 줄만 b.lines 기준으로 다시 맞춤 → 잠금은 유지
const blFz=l=>({id:l.id,src:l.src,ref:l.ref||'',orderNo:l.orderNo||'',item:l.item,spec:l.spec,qty:l.qty,price:l.price,vat:l.vat,total:l.total,memo:l.memo,date:l.date||'',badge:l.badge||(l.src==='manual'?'u':'a'),c:blCalc(l)});
function blRefreeze(b){if(!b.locked||!b.frozen)return;const man=b.lines.filter(l=>l.src==='manual'),F=b.frozen;
 const ka=b.auto?(F.lines||[]).filter(l=>l.src!=='manual'):[],ks=b.auto?(F.ships||[]).filter(x=>!String(x.id).startsWith('m_')):[];
 b.frozen={...F,lines:[...ka,...man.map(l=>blFz({...l,badge:'u'}))],ships:[...ks,...man.filter(l=>l.date&&l.qty).map(l=>({id:'m_'+l.id,date:l.date,qty:l.qty,item:l.item,orderNo:l.orderNo||'',memo:''}))].sort((a,c)=>String(a.date).localeCompare(String(c.date)))}}
// 지금 이 청구서에 보이는 자동 줄 (잠긴 청구서는 고정본)
const blAutoLines=key=>{const b=blBill(key);return b.locked&&b.frozen?(b.frozen.lines||[]).filter(l=>l.src!=='manual'):blView(key).lines.filter(l=>l.src==='auto')};
// 자동 줄 정리: convert=true → 같은 값의 수동 줄로 바꿔 남김(그 출고 내역도 이 청구서 출고 줄로 함께), false → 뺌(그 줄은 자동 줄을 받는 청구서로 감)
// 돌려줌: n=줄 수, ex=수동으로 바꾼 자동 줄(원래 받던 청구서에서 제외할 것), keep=이 청구서에 있던 자동 줄 기록(수정·뺌·제외) 중 넘겨 줄 것
function blDropAuto(b,convert){const A=blAutoLines(b.id),ex=[],XM=b.xm||[],xk=[];b.xm=[];
 if(convert){A.forEach(l=>{b.lines.push(blNormLine({src:'manual',item:l.item,spec:l.spec,orderNo:l.orderNo||'',qty:l.qty,price:l.price,vat:l.vat,total:l.total,memo:l.memo}));const xo=blXOf(l.ref);if(xo&&XM.some(x=>x.ym===xo.ym&&x.ref===xo.ref)){xk.push(xo.ym+'|'+xo.ref);ex.push({ref:xo.ref,ym:xo.ym,item:l.item,orderNo:l.orderNo||'',qty:l.qty})}else if(l.ref)ex.push({ref:l.ref,item:l.item,orderNo:l.orderNo||'',qty:l.qty})});
  const sh=A.flatMap(l=>l.auto&&l.auto.ships||[]);if(sh.length)b.ships=[...(b.ships||[]),...sh.map(x=>blNormShip({...x,id:''}))]}
 const X=new Set(ex.map(e=>e.ym?blXRef(e.ref,e.ym):e.ref)),keep=b.lines.filter(l=>l.src==='auto'&&!X.has(l.ref)),xm=XM.filter(x=>!xk.includes(x.ym+'|'+x.ref));
 b.lines=b.lines.filter(l=>l.src==='manual');b.own=[];if(b.locked&&b.frozen)b.frozen={...b.frozen,lines:(b.frozen.lines||[]).filter(l=>l.src==='manual'),ships:(b.frozen.ships||[]).filter(x=>String(x.id).startsWith('m_'))};return {n:A.length,ex,keep,xm}}
// 뺀 뒤 그 달(ym)에서 자동 줄을 받는 청구서 정리: 수동으로 바꿔 가져간 줄은 거기서 제외(같은 수량이 두 번 청구되지 않게, '제외됨'에서 되돌릴 수 있음), 수정·뺌·제외 기록은 그 청구서로 넘김
function blHandOff(ym,c,r){r.ex.forEach(e=>blExclPut(blGet(blOwner(e.ym||ym,c,e.ref)),[e],'dup'));if((r.xm||[]).length)blGet(blHome(ym,c)).xm.push(...r.xm);
 r.keep.forEach(l=>{const T=blGet(blOwner(ym,c,l.ref));if(!T.lines.some(x=>x.src==='auto'&&x.ref===l.ref))T.lines.push(l)})}
function blSetAuto(key,on,convert){const b=blGet(key);if(b.auto===!!on)return 0;let n=0;
 if(!on){const r=blDropAuto(b,!!convert);b.auto=false;blHandOff(b.ym,b.client,r);n=r.n}
 else{b.auto=true;const H=b.id+'#auto',x=bills[H];if(blIsPrim(b)&&x&&!x.locked&&!x.lines.some(l=>l.src==='manual')){delete bills[H];b.xm.push(...(x.xm||[]))}} // 기본 청구서가 다시 켜면 빈 '#auto' 청구서는 정리
 blRefreeze(b);return n}
// 청구 월 옮기기: convert=false → 자동 줄은 원래 달에 둠. convert=true → 수동 줄로 바꿔 함께 옮기고 원래 달에서는 그 줄을 제외(중복 청구 방지).
// off=true → 자동 줄도 끔(원래 달 정리는 옮긴 뒤에). 새 달에 기본 청구서가 없고 자동 줄이 켜져 있으면 그 달 기본 청구서가 됨, 아니면 그 달의 나눈 청구서
function blSetMonth(key,ym,convert,off){const b=blGet(key);if(!/^\d{4}-\d{2}$/.test(ym))throw new Error('월(YYYY-MM)이 올바르지 않습니다');if(b.ym===ym)return key;
 const y0=b.ym,r=blDropAuto(b,!!convert);if(off)b.auto=false;blRefreeze(b);const P=blKey(ym,b.client);delete bills[key];b.ym=ym;b.id=b.auto&&!bills[P]?P:P+'#'+uid();if(!b.created)b.created=new Date().toISOString();bills[b.id]=b;blHandOff(y0,b.client,r);return b.id}
function blRemoveCore(key){const b=bills[key];if(!b)return false;delete bills[key];blXKeep(b);return true}
// 화면: 줄 고르기 → 나누기 / 옮기기 / 합치기
let blChk=new Set(),blSChk=new Set(),blChkKey='';
function blChkSync(key){if(blChkKey!==key){blChk=new Set();blSChk=new Set();blChkKey=key}}
function blTick(key,id,on){blChkSync(key);on?blChk.add(id):blChk.delete(id);blSelBar(key)}
function blTickAll(key,on){blChkSync(key);const v=blView(key);blChk=new Set(on?v.lines.map(l=>l.id):[]);render()}
function blSelBar(key){const el=$('blselbar');if(!el)return;const v=blView(key),n=v.lines.filter(l=>blChk.has(l.id)).length,g=blGroup(v.ym,v.client).length;
 el.innerHTML=n?`<b>${n}줄 선택</b><button onclick="blSplitUi('${esc(key)}')">나누기 (${n})</button>${g>1?`<button onclick="blMoveUi('${esc(key)}')">옮기기 (${n})</button>`:''}`:'<span class="muted">줄을 골라 다른 청구서로 나누거나 옮길 수 있어요</span>';blSecBtns('l',key,n)}
const blSelLines=key=>blView(key).lines.filter(l=>blChk.has(l.id)).map(l=>({id:l.id,src:l.src,ref:l.ref,item:l.item,orderNo:l.orderNo||'',qty:l.qty,tot:l.c.tot}));
// 잠긴 청구서를 건드릴 때: 확인 후 잠금 해제
async function blUnlockFor(keys,what){const L=[...new Set(keys)].map(k=>bills[k]).filter(b=>b&&b.locked);if(!L.length)return true;
 if(!await uiConfirm(`청구완료로 잠긴 청구서가 있습니다.\n${L.map(b=>'· '+b.client+(b.label?' · '+b.label:'')).join('\n')}\n잠금을 풀고 ${what}할까요? (다시 '청구완료'를 눌러 잠그세요)`))return false;
 L.forEach(b=>{b.locked=false;b.frozen=null;b.lockedAt=''});return true}
// 잠금 풀린 뒤 화면 줄 다시 찾기 (고정본 id ↔ 현재 id: 자동 줄은 ref, 수동 줄은 id)
const blReSel=(key,S)=>blView(key).lines.filter(l=>S.some(x=>x.src==='auto'&&l.src==='auto'?x.ref===l.ref:x.id===l.id));
function blSplitUi(key){const S=blSelLines(key),v=blView(key);if(!S.length)return;$('dt').textContent='청구서 나누기';
 // 고른 자동 줄이 한 오더이고, 그 수량이 다른 달 최종 납품과 같으면 그 달을 바로 고를 수 있게
 const L=v.lines.filter(l=>blChk.has(l.id)),A=L.map(l=>l.auto).filter(Boolean),q=L.reduce((t,l)=>t+(+l.qty||0),0);let sg='';
 if(A.length===L.length&&A.every(a=>a.oth&&a.oid===A[0].oid)){const m=Object.keys(A[0].oth).sort().find(m=>m!==v.ym&&Math.abs(A[0].oth[m]-q)<1e-6);if(m)sg=m}
 $('dbody').innerHTML=`<div class="blform" style="min-width:520px"><div class="w muted" style="font-size:12.5px" id="bls_tx"></div>
 <div class="w"><table class="blt blsp"><thead><tr><th>품명</th><th>오더</th><th class="r">수량</th><th class="r">총액</th></tr></thead><tbody>${S.map(l=>`<tr><td>${esc(l.item)}</td><td>${esc(l.orderNo)}</td><td class="r">${(+l.qty||0).toLocaleString('ko-KR')}</td><td class="r">${blWon(l.tot)}</td></tr>`).join('')}</tbody></table></div>
 <label>청구 월<input id="bls_ym" type="month" value="${esc(v.ym)}" oninput="blSplitTx('${esc(key)}')"></label>${sg?`<label>&nbsp;<button type="button" id="bls_sg" style="width:auto;justify-self:start" onclick="$('bls_ym').value='${sg}';blSplitTx('${esc(key)}')">${+sg.slice(5)}월 출고 ${q.toLocaleString('ko-KR')}</button></label>`:''}
 <label class="w"><span id="bls_lt">새 청구서 구분명 (선택)</span><input id="bls_lb" placeholder="예: 2차분, 샘플, 별도 청구"></label>${v.b.locked?'<div class="w wn">이 청구서는 청구완료로 잠겨 있어 나누면 잠금이 풀립니다.</div>':''}</div>`;
 $('dfoot').innerHTML=`<button class="p" onclick="blSplitOk('${esc(key)}')">나누기</button><button onclick="dlg.close()">취소</button>`;blSplitTx(key);if(!dlg.open)dlg.showModal();setTimeout(()=>$('bls_lb')&&$('bls_lb').focus(),0)}
function blSplitTx(key){const v=blView(key),n=blSelLines(key).length,ym=($('bls_ym')||{}).value||v.ym,x=ym!==v.ym;
 $('bls_tx').textContent=x?`고른 ${n}줄을 ${v.client} ${blYmTxt(ym)} 청구서로 옮깁니다.`:`고른 ${n}줄을 ${v.client} ${+v.ym.slice(5)}월의 새 청구서로 옮깁니다. 나눈 줄은 자동 계산을 다시 해도 원래 청구서로 돌아가지 않아요.`;
 $('bls_lt').textContent=x?'청구서 구분명 (선택)':'새 청구서 구분명 (선택)';if($('bls_sg'))$('bls_sg').classList.toggle('on',x)}
async function blSplitOk(key){const S=blSelLines(key),lb=(($('bls_lb')||{}).value||'').trim(),v=blView(key),ym=($('bls_ym')||{}).value||v.ym;if(!/^\d{4}-\d{2}$/.test(ym))return uiAlert('청구 월을 고르세요.');
 if(ym===v.ym){dlg.close();if(!await blUnlockFor([key],'나누기'))return;const b=blSplitCore(key,blReSel(key,S),lb);blChk=new Set();save();blSel=b.id;render();toast('새 청구서로 나눴어요'+(lb?` (${lb})`:''));return}
 const tk=blSplitTo(key,ym,lb),T=tk&&bills[tk];if(T&&!T.auto&&S.some(l=>l.src==='auto'))return uiAlert(`${blYmTxt(ym)} '${T.label||'기본'}' 청구서는 자동 줄이 꺼져 있어 옮길 수 없어요.`);
 dlg.close();if(!await blUnlockFor([key,tk],'나누기'))return;let r;try{r=blSplitXCore(key,blReSel(key,S),ym,lb)}catch(e){return uiAlert(e.message||String(e))}
 blChk=new Set();save();blYm=ym;blSel=r.b.id;render();toast(`${blYmTxt(ym)} 청구서로 옮겼어요`)}
function blMoveUi(key){const S=blSelLines(key),v=blView(key),G=blGroup(v.ym,v.client).filter(b=>b.id!==key);if(!S.length||!G.length)return;$('dt').textContent='다른 청구서로 옮기기';
 $('dbody').innerHTML=`<div class="blform" style="min-width:420px"><div class="w muted" style="font-size:12.5px">고른 ${S.length}줄을 옮길 청구서를 고르세요.</div><label class="w">옮길 곳<select id="blm_to">${G.map(b=>`<option value="${esc(b.id)}">${esc(b.label||(blIsPrim(b)?'기본 청구서':'나눔'))}${blIsPrim(b)?' (기본)':''}${b.locked?' · 청구완료':''}</option>`).join('')}</select></label></div>`;
 $('dfoot').innerHTML=`<button class="p" onclick="blMoveOk('${esc(key)}')">옮기기</button><button onclick="dlg.close()">취소</button>`;if(!dlg.open)dlg.showModal()}
async function blMoveOk(key){const S=blSelLines(key),to=$('blm_to').value;dlg.close();if(!await blUnlockFor([key,to],'옮기기'))return;let n;try{n=blMoveCore(key,to,blReSel(key,S))}catch(e){return uiAlert(e.message||String(e))}blChk=new Set();save();render();toast(`${n}줄을 옮겼어요`)}
async function blMergeUi(key){const b=bills[key];if(!b)return;const P=blKey(b.ym,b.client),G=blGroup(b.ym,b.client).filter(x=>x.id!==key);let into=P;
 if(G.length>1){const c=await uiChoice('어느 청구서로 합칠까요?',G.map(x=>({t:x.label||(blIsPrim(x)?'기본 청구서':'나눔')})));if(c<0)return;into=G[c].id}
 else if(!await uiConfirm(`'${b.label||'나눔'}' 청구서의 줄을 모두 기본 청구서로 합치고 이 청구서는 없앨까요?`))return;
 if(!await blUnlockFor([key,into],'합치기'))return;blMergeCore(key,into);save();blSel=into;render();toast('청구서를 합쳤어요')}
// ---- 청구 내역 · 출고 내역: 섹션 오른쪽 [추가] [복사 (N)] [삭제 (N)], 줄(합계 제외) 클릭으로 수정 — 동작마다 저장 한 번 → Ctrl+Z 한 번 ----
// 잠긴(청구완료) 청구서: 먼저 확인을 받고(blLockAsk), 실제로 바꿀 때 잠금을 풂(blUnlockNow) → 취소하면 아무것도 안 바뀜
function blViewLive(key){const b=bills[key];if(!b||!b.locked)return blView(key);const s=[b.locked,b.frozen];b.locked=false;b.frozen=null;try{return blView(key)}finally{b.locked=s[0];b.frozen=s[1]}}
async function blLockAsk(key,what){const b=bills[key];if(!b||!b.locked)return true;return await uiConfirm(`이 청구서는 청구완료로 잠겨 있습니다.\n${what}하면 잠금이 풀리고 생산 관리 · 매출 / 청구서의 현재 값으로 다시 계산됩니다. (다시 '청구완료'를 눌러 잠그세요)\n\n계속할까요?`)}
function blUnlockNow(key){const b=bills[key];if(b&&b.locked){b.locked=false;b.frozen=null;b.lockedAt=''}}
function blDraftUnlock(){const d=blDraft;if(d&&d.unlock){blUnlockNow(d.key);d.unlock=false}}
function blSecBtns(kind,key,n){const el=$(kind==='l'?'bl_lbtn':'bl_sbtn');if(!el)return;const f=kind==='l'?'blLn':'blSh',k=esc(key);
 el.innerHTML=`<button onclick="${f}Add('${k}')">추가</button><button onclick="${f}Copy('${k}')"${n?'':' disabled'}>복사${n?` (${n})`:''}</button><button class="d" onclick="${f}Del('${k}')"${n?'':' disabled'}>삭제${n?` (${n})`:''}</button>`}
const blTakeL=(key)=>blView(key).lines.filter(l=>blChk.has(l.id));
// 청구 내역
async function blLnAdd(key){if(!await blLockAsk(key,'줄을 추가'))return;blLine(key,'',true)}
async function blLnRow(key,id){const l=blView(key).lines.find(x=>x.id===id);if(!l)return;if(!await blLockAsk(key,'줄을 수정'))return;blLine(key,l.id,true,l.ref)}
async function blLnEdit(key){const S=blTakeL(key);if(S.length!==1)return;return blLnRow(key,S[0].id)}
async function blLnCopy(key){const S=blTakeL(key);if(!S.length)return;if(!await blLockAsk(key,'줄을 복사'))return;blUnlockNow(key);const b=blGet(key);
 S.forEach(l=>b.lines.push(blNormLine({src:'manual',item:l.item,spec:l.spec,orderNo:l.orderNo||'',qty:l.qty,price:l.price,vat:l.vat,total:l.total,memo:l.memo,date:l.src==='manual'?l.date:'',sFrom:l.sFrom,sDest:l.sDest,sMemo:l.sMemo})));
 blChk=new Set();save();render();toast(`${S.length}줄을 수동 줄로 복사했어요${S.some(l=>l.src!=='manual')?' (자동 · 매출 연동 줄은 같은 값의 수동 줄로 — 같은 금액이 한 번 더 청구돼요)':''}`)}
async function blLnDel(key){const S=blTakeL(key);if(!S.length)return;const lk=!!(bills[key]&&bills[key].locked);
 const man=S.filter(l=>l.src==='manual'),au=S.filter(l=>l.src!=='manual'),sl=au.filter(l=>l.badge==='s'||(l.auto&&l.auto.sl)),gone=au.filter(l=>l.gone),L=[];
 if(man.length)L.push(`· 수동 줄 ${man.length}개: 청구서에서 지워져요${man.some(l=>l.date&&l.qty)?' (일자가 있는 줄은 출고 내역에서도 빠져요)':''}`);
 const live=au.length-gone.length;if(live)L.push(`· 자동 줄 ${live}개${sl.length?` (그중 매출 연동 ${sl.length}개)`:''}: 매출 / 청구서 · 생산 관리(최종 납품) 데이터는 그대로 두고 이 청구서에서만 빼요.\n  매출 / 청구서의 수량 · 단가 · 금액은 바뀌지 않고, 그 출고도 출고 내역에서 빠져요.\n  매출 자체를 없애려면 매출 / 청구서에서, 출고를 없애려면 생산 관리에서 지우세요.`);
 if(gone.length)L.push(`· 원본이 없어진 수정 줄 ${gone.length}개: 저장된 수정 기록을 지워요`);if(lk)L.push('· 청구완료 잠금이 풀려요');
 if(live)L.push(`[삭제 (제외)]: 자동 줄을 이 달 청구에서 제외 — 경고 없이 빠지고 '제외됨'에서 되돌릴 수 있어요 (다른 달에 청구했을 때)\n[미포함 경고로 남기기]: 빠진 줄을 누락 경고로 계속 표시`);
 const ch=await uiChoice(`선택한 줄 ${S.length}개를 삭제할까요?\n\n${L.join('\n')}\n\n(Ctrl+Z로 되돌릴 수 있어요)`,live?[{t:'삭제 (제외)',c:'d'},{t:'미포함 경고로 남기기'}]:[{t:'삭제',c:'d'}]);if(ch<0)return;const exq=live&&ch===0;
 blUnlockNow(key);const b=blGet(key),T=lk?blReSel(key,S.map(l=>({id:l.id,src:l.src,ref:l.ref}))):S;
 T.forEach(l=>{if(l.src==='manual'||l.gone){b.lines=b.lines.filter(x=>x.id!==l.id);return}if(exq){blExclPut(b,[{ref:l.ref,item:l.item,orderNo:l.orderNo,qty:l.qty}],'del');return}b.lines=b.lines.filter(x=>!(x.src==='auto'&&x.ref===l.ref));b.lines.push(blNormLine({src:'auto',ref:l.ref,removed:true}))});
 blChk=new Set();save();render();toast(`${T.length}줄을 삭제했어요${exq?' (자동 줄은 제외 — \'제외됨\'에서 되돌림)':''}`)}
// 출고 내역: 줄마다 원본을 찾아 그 자리에 씀
//  · 오더 출고 = 생산 관리 그 오더의 '최종 납품' 기록(o.dlv) — 최종 납품이 없으면 마지막 공정 출고
//  · 수동 줄 출고('m_'+줄 id) = 청구 내역 수동 줄의 일자 · 수량  · 청구서 전용(b.ships) = 오더 없는 출고 / 수동 청구서
function blShSrc(key,s){const id=String(s.id),b=bills[key];
 if(id.startsWith('m_')){const l=b&&b.lines.find(x=>x.id===id.slice(2)&&x.src==='manual');return l?{t:'m',l,nm:`청구 내역 수동 줄 '${l.item}'`}:{t:'x'}}
 const r0=b&&(b.ships||[]).find(x=>x.id===id);if(r0)return {t:'b',r:r0,nm:'이 청구서의 청구서 전용 출고'};
 for(const o of orders){const r=(o.dlv||[]).find(x=>x.id===id);if(r)return {t:'dlv',o,r,nm:`생산 관리 › ${o.no} 최종 납품`};
  for(const p of o.procs){const r=p.ships.find(x=>x.id===id);if(r)return {t:'proc',o,p,r,nm:`생산 관리 › ${o.no} ${p.name||'공정'} 출고`}}}
 return {t:'x'}}
const blTakeS=key=>blView(key).ships.filter(s=>blSChk.has(s.id));
function blShTick(key,id,on){blChkSync(key);on?blSChk.add(id):blSChk.delete(id);blShBar(key)}
function blShTickAll(key,on){blChkSync(key);blSChk=new Set(on?blView(key).ships.map(s=>s.id):[]);render()}
function blShBar(key){const v=blView(key),n=v.ships.filter(s=>blSChk.has(s.id)).length,all=$('bl_sall');if(all){all.checked=!!v.ships.length&&n===v.ships.length;all.indeterminate=n>0&&n<v.ships.length}blSecBtns('s',key,n)}
const blCliOrders=c=>orders.filter(o=>o.no&&blNk(o.client)===blNk(c));
function blShOrder(key,no){const b=blBill(key);return no?blCliOrders(b.client).find(o=>blNk(o.no)===blNk(no)):null}
async function blShAdd(key){if(!await blLockAsk(key,'출고를 추가'))return;blShDlg(key,null)}
async function blShRow(key,id){const s=blView(key).ships.find(x=>x.id===id);if(!s)return;const src=blShSrc(key,s);if(src.t==='x')return uiAlert('이 출고의 원본(생산 관리 기록 또는 수동 줄)이 없어져 고칠 수 없어요. 청구완료 잠금을 풀면 현재 데이터로 다시 보여요.');
 if(!await blLockAsk(key,'출고를 수정'))return;blShDlg(key,s)}
async function blShEdit(key){const S=blTakeS(key);if(S.length!==1)return;return blShRow(key,S[0].id)}
function blShDlg(key,s){const v=blView(key),b=v.b,P=blParty(),dest0=b.dest||v.client,src=s?blShSrc(key,s):null,ord=src&&(src.t==='dlv'||src.t==='proc');
 const x=s?{date:s.date,item:s.item,orderNo:s.orderNo,qty:s.qty,from:s.from||'',dest:s.dest||'',memo:s.memo||''}:{date:'',item:'',orderNo:'',qty:'',from:'',dest:'',memo:''};
 blDraft={key,ship:s?s.id:'',unlock:!!b.locked};$('dt').textContent=s?'출고 수정':'출고 추가';
 $('dbody').innerHTML=`<div class="blform"><label>일자 *<input id="bsh_d" type="date" value="${esc(x.date)}"></label><label>오더 ${s?(ord?'':'(선택)'):'(선택 · 이 거래처 오더면 생산 관리 최종 납품에 저장)'}<input id="bsh_o" list="bsh_ol" value="${esc(x.orderNo)}"${ord?' disabled':''} oninput="blShHint('${esc(key)}')"></label>
 <label>품명${ord?'':' *'}<input id="bsh_i" value="${esc(x.item)}"${ord?' disabled':''}></label><label>수량 *<input id="bsh_q" inputmode="decimal" value="${x.qty===''?'':x.qty}"></label>
 <label>출고처<input id="bsh_f" value="${esc(x.from)}" placeholder="${esc(P.name)}"></label><label>도착지<input id="bsh_t" value="${esc(x.dest)}" placeholder="${esc(dest0)}"></label><label class="w">비고<input id="bsh_m" value="${esc(x.memo)}"></label>
 <div class="w muted" id="bsh_h" style="font-size:12px"></div>${b.locked?'<div class="w wn">청구완료로 잠긴 청구서예요 — 저장하면 잠금이 풀립니다.</div>':''}</div><datalist id="bsh_ol">${blCliOrders(v.client).map(o=>`<option value="${esc(o.no)}">${esc(o.item||'')}</option>`).join('')}</datalist>`;
 $('dfoot').innerHTML=`<button class="p" onclick="blShOk()">확인</button><button onclick="dlg.close()">취소</button>`;blShHint(key);if(!dlg.open)dlg.showModal()}
function blShHint(key){const h=$('bsh_h');if(!h)return;const d=blDraft,b=blBill(key);let t;
 if(d.ship){const src=blShSrc(key,{id:d.ship});t=`저장 위치: ${src.nm}`+(src.t==='dlv'||src.t==='proc'?' — 품명 · 오더는 생산 관리에서 바꿔요. 일자 · 수량을 바꾸면 청구 내역 자동 줄 수량도 다시 계산돼요 (매출 / 청구서 행이 있는 오더는 매출 수량 기준)':src.t==='m'?' — 같은 줄이라 일자 · 품명 · 오더 · 수량을 바꾸면 청구 내역도 함께 바뀌어요':' — 청구 내역에는 영향 없음')}
 else{const o=blShOrder(key,$('bsh_o').value.trim());if(o&&!$('bsh_i').value.trim())$('bsh_i').value=o.item||o.no;$('bsh_i').disabled=!!(o&&b.auto);
  t=o&&b.auto?`저장 위치: 생산 관리 › ${o.no} 최종 납품 (새 줄) — 청구 내역의 그 오더 자동 줄 수량에 반영돼요 (매출 / 청구서 행이 있는 오더는 매출 수량 기준). 일자의 달 청구서에 들어가요.`
   :o?'저장 위치: 이 청구서의 청구서 전용 출고 — 수동 청구서(자동 줄 꺼짐)라 생산 관리에는 넣지 않아요':'저장 위치: 이 청구서의 청구서 전용 출고 (생산 관리에 없는 출고) — 청구 내역에는 영향 없음'}
 h.textContent=t}
function blDlvPut(o,rec){if(typeof dlvSync==='function')dlvSync(o);if(!o.dlv)o.dlv=[];let at=o.dlv.findIndex(r=>(r.date||'')>(rec.date||''));if(at<0)at=o.dlv.length;o.dlv.splice(at,0,rec);o.updated=now()}
const blFD=(f,d)=>({...(f?{from:f}:{}),...(d?{dest:d}:{})});
function blShOk(){const d=blDraft,key=d.key,date=$('bsh_d').value,q=+String($('bsh_q').value).replace(/[,\s]/g,''),f=$('bsh_f').value.trim(),t=$('bsh_t').value.trim(),m=$('bsh_m').value.trim(),item=$('bsh_i').value.trim(),no=$('bsh_o').value.trim();
 if(!blDate(date))return uiAlert('일자를 입력하세요.');if(!isFinite(q)||!q)return uiAlert('수량을 확인하세요.');
 let where='',id='';
 if(d.ship){const src=blShSrc(key,{id:d.ship});if(src.t==='x')return uiAlert('원본을 찾을 수 없어요.');blDraftUnlock();where=src.nm;id=d.ship;
  if(src.t==='dlv'||src.t==='proc'){const r=src.r;if(r.date!==date||+r.qty!==q)delete r.auto;r.date=date;r.qty=q;r.memo=m;delete r.from;delete r.dest;Object.assign(r,blFD(f,t));src.o.updated=now()}
  else if(src.t==='m'){if(!item)return uiAlert('품명을 입력하세요.');Object.assign(src.l,{date,qty:q,item,orderNo:no,sFrom:f,sDest:t,sMemo:m});const i=blGet(key).lines.indexOf(src.l);blGet(key).lines[i]=blNormLine(src.l)}
  else{if(!item)return uiAlert('품명을 입력하세요.');Object.assign(src.r,blNormShip({...src.r,date,qty:q,item,orderNo:no,from:f,dest:t,memo:m}))}}
 else{const b0=blBill(key),o=blShOrder(key,no);if(!(o&&b0.auto)&&!item)return uiAlert('품명을 입력하세요.');blDraftUnlock();const b=blGet(key);
  if(o&&b.auto){const rec={id:uid(),date,qty:q,memo:m,...blFD(f,t)};blDlvPut(o,rec);id=rec.id;where=`생산 관리 › ${o.no} 최종 납품`}
  else{const r=blNormShip({date,item,orderNo:no,qty:q,from:f,dest:t,memo:m});b.ships.push(r);id=r.id;where='청구서 전용 출고'}}
 save();dlg.close();render();const here=blView(key).ships.some(s=>s.id===id);
 toast(`${d.ship?'수정':'추가'}했어요 → ${where}${here?'':` (일자 ${date.slice(0,7)} · 이 청구서가 아닌 ${blYmTxt(date.slice(0,7))} 청구서에 보여요)`}`)}
async function blShCopy(key){const S=blTakeS(key);if(!S.length)return;const R=S.map(s=>({s,src:blShSrc(key,s)})).filter(x=>x.src.t!=='x');if(!R.length)return uiAlert('원본이 없어진 출고는 복사할 수 없어요.');
 const nO=R.filter(x=>x.src.t==='dlv'||x.src.t==='proc').length,nM=R.filter(x=>x.src.t==='m').length;
 if(nO||nM){const L=[];if(nO)L.push(`· 오더 출고 ${nO}건 → 그 오더의 생산 관리 최종 납품에 같은 줄을 추가 (청구 내역 자동 줄 수량도 늘어요)`);if(nM)L.push(`· 수동 줄 출고 ${nM}건 → 청구 내역 수동 줄째로 복사 (같은 금액이 한 번 더 청구돼요)`);const nB=R.length-nO-nM;if(nB)L.push(`· 청구서 전용 출고 ${nB}건 → 이 청구서에 같은 줄 추가 (청구 내역에는 영향 없음)`);
  if(await uiChoice(`선택한 출고 ${R.length}건을 복사할까요?\n\n${L.join('\n')}${bills[key]&&bills[key].locked?'\n· 청구완료 잠금이 풀려요':''}\n\n(Ctrl+Z로 되돌릴 수 있어요)`,[{t:'복사',c:'p'}])!==0)return}
 else if(!await blLockAsk(key,'출고를 복사'))return;
 blUnlockNow(key);const b=blGet(key);
 R.forEach(({s,src})=>{if(src.t==='dlv'||src.t==='proc')blDlvPut(src.o,{id:uid(),date:src.r.date,qty:+src.r.qty||0,memo:src.r.memo||'',...blFD(src.r.from,src.r.dest)});
  else if(src.t==='m')b.lines.push(blNormLine({...src.l,id:''}));else b.ships.push(blNormShip({...src.r,id:''}))});
 blSChk=new Set();save();render();toast(`출고 ${R.length}건을 복사했어요`)}
async function blShDel(key){const S=blTakeS(key);if(!S.length)return;const R=S.map(s=>({s,src:blShSrc(key,s)})),G={dlv:[],proc:[],m:[],b:[],x:[]};R.forEach(x=>G[x.src.t].push(x));
 const ls=a=>a.slice(0,4).map(x=>`${x.s.orderNo||x.s.item} ${x.s.date} ${(+x.s.qty||0).toLocaleString('ko-KR')}`).join(', ')+(a.length>4?' …':''),L=[];
 if(G.dlv.length)L.push(`· 생산 관리 최종 납품 ${G.dlv.length}건 (${ls(G.dlv)}): 그 오더의 최종 납품 기록에서 지워져요 → 청구 내역 자동 줄 수량도 줄어요 (매출 / 청구서 행이 있는 오더는 매출 수량 기준).${G.dlv.some(x=>x.src.r.src)?' 마지막 공정 출고에서 자동으로 만든 줄은 다시 생기지 않게 표시하고, 공정 출고 기록은 그대로 둬요.':''}`);
 {const E=[...new Set(G.dlv.map(x=>x.src.o))].filter(o=>{const L0=o.procs[o.procs.length-1];return L0&&L0.ships.length&&o.dlv.every(r=>G.dlv.some(x=>x.src.r===r))});
  if(E.length)L.push(`  ※ ${E.map(o=>o.no).join(', ')}: 최종 납품이 모두 지워지면 생산 관리는 마지막 공정 출고를 납품으로 보기 때문에, 그 공정 출고가 출고 내역에 다시 보여요 (공정 출고는 생산 관리에서 지우세요)`)}
 if(G.proc.length)L.push(`· 생산 관리 공정 출고 ${G.proc.length}건 (${ls(G.proc)}): ${[...new Set(G.proc.map(x=>x.src.o.no+' '+(x.src.p.name||'공정')))].join(', ')} 출고 기록이 지워져요`);
 if(G.m.length)L.push(`· 수동 줄 출고 ${G.m.length}건: 그 수동 줄의 일자를 비워 출고 내역에서만 빼요 (청구 내역 줄 · 금액은 그대로)`);
 if(G.b.length)L.push(`· 청구서 전용 출고 ${G.b.length}건: 지워져요`);if(G.x.length)L.push(`· 원본이 없어진 출고 ${G.x.length}건은 건너뛰어요`);
 const nf=typeof ssOf==='function'?[...G.dlv,...G.proc].filter(x=>ssOf(x.s.id)).length:0;if(nf)L.push(`· 첨부된 거래명세서 파일 ${nf}건은 남겨 둬요 (생산 관리 출고 줄의 거래명세서 칸에서 지울 수 있어요)`);
 if(bills[key]&&bills[key].locked)L.push('· 청구완료 잠금이 풀려요');
 if(await uiChoice(`선택한 출고 ${S.length}건을 삭제할까요?\n\n${L.join('\n')}\n\n(Ctrl+Z로 되돌릴 수 있어요)`,[{t:'삭제',c:'d'}])!==0)return;
 blUnlockNow(key);const b=blGet(key);let n=0;
 G.dlv.forEach(({src})=>{const o=src.o,r=src.r;if(r.src)o.dlvSkip=[...new Set([...(o.dlvSkip||[]),r.src])];o.dlv=o.dlv.filter(x=>x!==r);o.updated=now();n++});
 G.proc.forEach(({src})=>{src.p.ships=src.p.ships.filter(x=>x!==src.r);src.o.updated=now();n++});
 G.m.forEach(({src})=>{const i=b.lines.indexOf(src.l);if(i>=0){b.lines[i]=blNormLine({...src.l,date:''});n++}});
 G.b.forEach(({src})=>{b.ships=b.ships.filter(x=>x!==src.r);n++});
 blSChk=new Set();save();render();toast(`출고 ${n}건을 삭제했어요`)}
// 청구완료(잠금) / 해제
async function blLock(key){const v=blView(key);if(v.warn.some(w=>w.c==='wn')&&!await uiConfirm('누락 경고가 있습니다. 그래도 청구완료로 잠글까요?'))return;
 const b=blGet(key);b.locked=true;b.lockedAt=new Date().toISOString();b.frozen={lines:v.lines.map(l=>({id:l.id,src:l.src,ref:l.ref,orderNo:l.orderNo||'',item:l.item,spec:l.spec,qty:l.qty,price:l.price,vat:l.vat,total:l.total,memo:l.memo,badge:l.badge,c:l.c})),ships:v.ships};
 if(!b.issue)b.issue=blIssue(v);save();render();toast('청구완료로 잠갔어요')}
async function blUnlock(key){if(!await uiConfirm('잠금을 해제할까요? 생산 관리의 현재 출고로 다시 계산됩니다.'))return;const b=blGet(key);b.locked=false;b.frozen=null;b.lockedAt='';save();render()}
// 엑셀
async function blXlsx(key){const v=blView(key),P=blParty(),dest=v.b.dest||v.client;if(!A.billXlsx)return uiAlert('데스크톱 앱에서만 사용할 수 있습니다.');
 const d={title:`${+v.ym.slice(5)}월 청구내역서`,client:v.client,issue:blIssue(v),lines:v.lines.map(l=>({item:l.item,spec:l.spec,qty:+l.qty||0,price:l.vat==='inc'?null:+l.price||0,sup:l.c.sup,vat:l.c.vat,tot:l.c.tot,memo:l.vat==='inc'?[l.memo,'VAT 포함'].filter(Boolean).join(' · '):l.memo})),T:v.T,
  ships:v.ships.map(s=>({item:s.item,date:s.date,qty:+s.qty||0,from:s.from||P.name,dest:s.dest||dest,memo:s.memo})),party:P};
 try{const p=await A.billXlsx(d,`청구내역서_${v.ym}_${(v.client+(v.b.label?'_'+v.b.label:'')).replace(/[\\/:*?"<>|]/g,'_')}.xlsx`);if(p)toast('엑셀 저장: '+p)}catch(e){uiAlert('내보내기 실패: '+(e.message||e))}}
function blData(key){const v=blView(key),P=blParty(),dest=v.b.dest||v.client;return {v,d:{title:`${+v.ym.slice(5)}월 청구내역서`,client:v.client,issue:blIssue(v),lines:v.lines.map(l=>({item:l.item,spec:l.spec,qty:+l.qty||0,price:l.vat==='inc'?null:+l.price||0,sup:l.c.sup,vat:l.c.vat,tot:l.c.tot,memo:l.vat==='inc'?[l.memo,'VAT 포함'].filter(Boolean).join(' · '):l.memo})),T:v.T,
  ships:v.ships.map(s=>({item:s.item,date:s.date,qty:+s.qty||0,from:s.from||P.name,dest:s.dest||dest,memo:s.memo})),party:P}}}
// 청구내역서 문서(HTML) — PDF 저장과 미리보기가 같은 것을 씀
function blDoc(key){const {v,d}=blData(key),n=x=>x||x===0?(+x).toLocaleString('ko-KR'):'',P=d.party;
 const body=`<h1>${pE(d.title)}</h1><div class="meta"><b>${pE(d.client)} 귀하</b><span>세금계산서 발행 일자: ${pE(d.issue)}</span></div>
 <h3>1. 청구 내역</h3><table><colgroup><col style="width:26%"><col style="width:11%"><col style="width:10%"><col style="width:13%"><col style="width:11%"><col style="width:13%"><col></colgroup><thead><tr><th>품명</th><th>수량(YD)</th><th>단가</th><th>공급가액</th><th>부가세</th><th>총액</th><th>비고</th></tr></thead><tbody>
 ${d.lines.map(l=>`<tr><td>${pE(l.item+(l.spec?' ('+l.spec+')':''))}</td><td class="r">${l.qty?n(l.qty):''}</td><td class="r">${l.price?n(l.price):''}</td><td class="r">${n(l.sup)}</td><td class="r">${n(l.vat)}</td><td class="r">${n(l.tot)}</td><td>${pE(l.memo)}</td></tr>`).join('')}
 <tr class="t"><td class="c">합 계</td><td class="r">${d.T.qty?n(d.T.qty):''}</td><td></td><td class="r">${n(d.T.sup)}</td><td class="r">${n(d.T.vat)}</td><td class="r">${n(d.T.tot)}</td><td></td></tr></tbody></table>
 <h3>2. 출고 내역</h3><table><colgroup><col style="width:26%"><col style="width:11%"><col style="width:10%"><col style="width:24%"><col style="width:13%"><col></colgroup><thead><tr><th>품명</th><th>일자</th><th>수량(YD)</th><th>출고처</th><th>도착지</th><th>비고</th></tr></thead><tbody>
 ${d.ships.map(s=>`<tr><td>${pE(s.item)}</td><td class="c">${pE(s.date)}</td><td class="r">${n(s.qty)}</td><td class="c">${pE(s.from)}</td><td>${pE(s.dest)}</td><td>${pE(s.memo)}</td></tr>`).join('')}
 <tr class="t"><td class="c">합 계</td><td></td><td class="r">${n(d.ships.reduce((a,s)=>a+s.qty,0))}</td><td></td><td></td><td></td></tr></tbody></table>
 <table class="ft"><tr><td>은 행:</td><td>${pE(P.bank)}</td></tr><tr><td>예 금 주:</td><td>${pE(P.holder)}</td></tr><tr><td>계좌번호:</td><td>${pE(P.account)}</td></tr><tr><td>&nbsp;</td><td></td></tr><tr><td>주 소:</td><td>${pE(P.addr)}</td></tr><tr><td>청 구 인:</td><td>${pE(P.name)}</td></tr><tr><td>대 표:</td><td>${pE(P.ceo)}  (인)</td></tr></table>`;
 return {html:pdfDoc(body,false),name:`청구내역서_${v.ym}_${(v.client+(v.b.label?'_'+v.b.label:'')).replace(/[\\/:*?"<>|]/g,'_')}`}}
async function blPDF(key){const r=blDoc(key);await pdfSave(r.html,r.name+'.pdf')}
async function blPreview(key){const r=blDoc(key);await pdfPreview(r.html,r.name)}
// 설정
function blSettings(){const el=$('bl_card');if(!el)return;const s=typeof defSup==='function'&&defSup()||{},ph={name:s.name,ceo:s.ceo,addr:s.addr};
 el.innerHTML=`<h2>청구서 정보</h2><div class="blform blset">${BL_INFO.map(([k,t])=>`<label class="${k==='addr'?'w':''}">${t}<input id="bls_${k}" value="${esc(billInfo[k]||'')}" placeholder="${esc(ph[k]||'')}" onchange="billInfo['${k}']=this.value.trim();save()"></label>`).join('')}</div>`}
// 조회용 스냅샷
function blSnap(){return blAllMonths().flatMap(m=>blMonthAll(m)).filter(v=>!v.empty||bills[v.key]).map(v=>({id:v.key,label:v.b.label,primary:v.prim,autoLines:v.b.auto,billsForClientMonth:blGroup(v.ym,v.client).length,month:v.ym,client:v.client,status:v.status==='done'?'청구완료':'미청구',locked:!!v.b.locked,issueDate:blIssue(v),
 qty:v.T.qty,supply:v.T.sup,vat:v.T.vat,total:v.T.tot,warnings:v.warn.map(w=>w.t),
 lines:v.lines.map(l=>({lineId:l.id,manual:l.src==='manual',item:l.item,spec:l.spec,orderNo:l.orderNo||'',qty:+l.qty||0,unitPrice:l.vat==='inc'?null:+l.price||0,vatIncluded:l.vat==='inc',supply:l.c.sup,vat:l.c.vat,total:l.c.tot,memo:l.memo,source:{a:'auto',s:'sales',m:'edited',u:'manual'}[l.badge]||''})),
 shipments:v.ships.map(s=>({date:s.date,item:s.item,orderNo:s.orderNo,qty:s.qty})),excluded:v.excl.map(e=>({orderNo:e.orderNo,item:e.item,qty:e.qty,reason:e.why==='dup'?'duplicate':'deleted'})),excludedOnly:v.allExcl,pays:(Array.isArray(v.b.pays)?v.b.pays:[]).map(p=>({id:p.id||'',date:p.date||'',amount:+p.amount||0,memo:p.memo||''})),search:snapS([v.client,v.ym,v.b.label,...v.lines.flatMap(l=>[l.item,l.orderNo,l.spec,l.memo]),...(v.b.pays||[]).map(p=>p.memo)])}))}
(()=>{const s=document.createElement('style');s.textContent=`
.blsum{display:flex;gap:10px;margin-bottom:10px}.blsum>div{flex:1;background:#fff;border-radius:8px;padding:10px 14px;box-shadow:0 1px 3px #0001}.blsum small{color:#777}.blsum b{display:block;font-size:18px;margin-top:2px}
.blalert{background:#fff6f5;border:1px solid #f3c7c3;border-radius:6px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;display:flex;flex-wrap:wrap;gap:6px 16px;color:#a32020}.blalert a{color:#a32020}
.blym{font-size:15px;font-weight:700;align-self:center;padding:3px 8px;min-width:120px;text-align:center;background:none;border:1px solid transparent}.blym:hover{border-color:#ccd;background:#f5f7fa}#blymp{position:fixed;z-index:50;background:#fff;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.18);padding:10px;width:248px}#blymp .ypy{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}#blymp .ypy b{font-size:14px}#blymp .ypg{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}#blymp .ypg button{position:relative;padding:7px 0;font-size:13px}#blymp .ypg button.on{background:#2271b1;color:#fff;border-color:#2271b1}#blymp .ypg button.cur{font-weight:700}#blymp .ypg i{position:absolute;top:3px;right:5px;width:5px;height:5px;border-radius:50%;background:#2e9d5b}#blymp .ypg button.on i{background:#fff}#blymp .ypf{font-size:11px;margin-top:8px}#blymp .ypf:first-letter{color:#2e9d5b}
table.blt{min-width:0;width:100%;table-layout:fixed}table.blt td,table.blt th{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}table.blt .r{text-align:right}table.blt .c{text-align:center}table.blt tr.bltot td,table.blt tfoot td{background:#f5f7fa;font-weight:700}
.blst{font-size:11px;padding:2px 8px;border-radius:10px;font-weight:600;white-space:nowrap}.blst.n{background:#fff1dc;color:#b56a00}.blst.d{background:#e2f5e8;color:#16803c}.blst.e{background:#eef0f3;color:#777}
.wn{color:#c62828;font-size:12px}.wn2{color:#b56a00;font-size:12px}
.blbd{font-size:10.5px;padding:1px 6px;border-radius:8px;font-weight:600}.blbd.a{background:#e3edfb;color:#1f6fd1}.blbd.m{background:#fff1dc;color:#b56a00}.blbd.s{background:#e3f4ea;color:#1e7b45}.blbd.u{background:#efe6fb;color:#6b3fb3}
.blrb{font-size:11px;padding:1px 8px;margin-left:4px}.blform label.blck{flex-direction:row;align-items:center;gap:6px;color:#333;font-size:12.5px}
.bllb{display:inline-block;font-size:11px;font-weight:600;padding:0 7px;border-radius:9px;background:#fdebd9;color:#b0560f;line-height:18px;margin-left:6px;vertical-align:1px}.bllb.p{background:#eef0f3;color:#555}
.blgrp{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:10px}.blgrp button{font-size:12px;padding:3px 10px}.blgrp button.on{background:#2271b1;color:#fff;border-color:#2271b1}
.blexl{font-size:12px;color:#777;background:#f1f1f1;border-radius:9px;padding:1px 8px;text-decoration:none;align-self:center}.blexl:hover{background:#e4e4e4;color:#333}.blh3{display:flex;align-items:center;gap:10px}.blsec{display:inline-flex;gap:6px;font-weight:normal}.blsec button{font-size:12px;padding:3px 12px}.blselbar{display:inline-flex;gap:6px;align-items:center;font-size:12px;font-weight:normal}.blselbar button{font-size:12px;padding:2px 9px}table.blt td input[type=checkbox],table.blt th input[type=checkbox]{margin:0;vertical-align:middle}
.blhd{display:flex;align-items:center;gap:8px;margin-bottom:10px}.blhd h2{font-size:16px;margin:0 6px}
.blmeta{display:flex;gap:20px;color:#555;margin-bottom:10px}.blmeta b{color:#222}#blv h3,#ubv h3{font-size:14px;margin:4px 0 8px}#blv .card,#ubv .card{margin-bottom:10px}
.blform{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;min-width:480px}.blform label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#555}.blform .w{grid-column:span 2}.blform input,.blform select{font-size:13px}
.blset{max-width:720px}.blcalc{background:#f5f7fa;border-radius:6px;padding:8px 10px;margin-top:10px;display:flex;justify-content:space-between;color:#555}`;document.head.appendChild(s)})();
