// ===== 요청함: 미수금 (receivable.add · receivable.addPay · receivable.updatePay) =====
// 직접 입력 미수금(receivables[])과 청구완료 청구서(bills[].pays)에 입금을 넣음. 저장은 ubNormRcv · ubNormPay · save()(미리보기는 사본).
// 거래처 이름은 (주)·㈜·주식회사 접두어와 공백을 무시하고 비교. 요청의 company는 접두어 없이 적음.
Object.assign(RQ_T,{'receivable.add':'미수금 추가','receivable.addPay':'미수금 입금','receivable.updatePay':'미수금 입금 수정'});
Object.assign(RQ_KEYS,{'receivable.add':['company','invoiceDate','qty','unit','amount','paid','pays','memo','item','linkToBill'],'receivable.addPay':['id','company','invoiceDate','amount','pay'],'receivable.updatePay':['id','company','invoiceDate','amount','payId','match','set']});

const urCl=s=>ubClKey(s).replace(/\s+/g,'').toLowerCase();
const urSameCl=(a,b)=>urCl(a)===urCl(b);
const urLb=(t)=>`${t.client} · ${t.date} · ${ubWon(t.total)}원`;
const urPayLb=(p,i)=>`${p.date||'날짜 미상'} ${ubWon(p.amount)}원${p.memo?' · '+p.memo:''}`;

function urLockedBills(){
 return Object.values(bills).filter(b=>b&&b.locked&&b.frozen).map(b=>{
  const r=ubBillRow(b,b.frozen.lines,false,ymd(new Date()));
  return r?{kind:'bill',id:b.id,b,r,client:r.client,date:r.date,total:r.total,pays:b.pays||[]}:null}).filter(Boolean)}
function urMans(){
 return receivables.map(x=>{const r=ubFin({...x},ymd(new Date()));return {kind:'man',id:x.id,x,r,client:x.client,date:x.date,total:x.total,pays:x.pays||[]}})}
function urAll(){return [...urLockedBills(),...urMans()]}
function urMatch(L,co,dt,amt){return L.filter(t=>urSameCl(t.client,co)&&t.date===dt&&(amt==null||t.total===amt))}

function urPaysOf(a,it){
 if(a.paid!=null&&a.pays!=null){it.errors.push("paid와 pays를 함께 적을 수 없습니다 — 하나만 쓰세요");return null}
 if(a.paid!=null){
  const n=rqN(a.paid);
  if(isNaN(n)||n<0){it.errors.push('paid는 0 이상의 숫자여야 합니다');return null}
  return n? [ubNormPay({date:'',amount:n})]:[]}
 if(a.pays==null)return [];
 if(!Array.isArray(a.pays)){it.errors.push('pays는 {date, amount, memo} 배열이어야 합니다');return null}
 const out=[];
 a.pays.forEach((p,i)=>{
  if(!rqObj(p)){it.errors.push(`pays[${i}]가 객체가 아닙니다`);return}
  rqExtra(p,['date','amount','memo'],`pays[${i}]`,it);
  const amt=rqN(p.amount);
  if(p.amount==null||p.amount===''||isNaN(amt)||amt===0){it.errors.push(`pays[${i}].amount(입금액)가 없거나 0입니다`);return}
  if(amt<0){it.errors.push(`pays[${i}].amount는 양수여야 합니다`);return}
  let d='';
  if(p.date!=null&&p.date!==''){const x=rqDate(p.date,`pays[${i}].date`,it,false);if(x==null)return;d=x}
  out.push(ubNormPay({date:d,amount:amt,memo:p.memo!=null?String(p.memo):''}))});
 return it.errors.length?null:out}

function urPayOne(a,it){
 if(!rqObj(a.pay)){it.errors.push('pay{date, amount, memo} 객체가 없습니다');return null}
 rqExtra(a.pay,['date','amount','memo'],'pay',it);
 const amt=rqN(a.pay.amount);
 if(a.pay.amount==null||a.pay.amount===''||isNaN(amt)||amt===0){it.errors.push('pay.amount(입금액)가 없거나 0입니다');return null}
 if(amt<0){it.errors.push('pay.amount는 양수여야 합니다');return null}
 let d='';
 if(a.pay.date!=null&&a.pay.date!==''){const x=rqDate(a.pay.date,'pay.date',it,false);if(x==null)return null;d=x}
 return ubNormPay({date:d,amount:amt,memo:a.pay.memo!=null?String(a.pay.memo):''})}

function urOver(t,extra,it){
 const cur=(t.pays||[]).reduce((s,p)=>s+(+p.amount||0),0),add=(extra||[]).reduce((s,p)=>s+(+p.amount||0),0),tot=+t.total||0;
 if(cur+add>tot)it.warns.push(`입금액 합계 ${ubWon(cur+add)}원이 청구금액 ${ubWon(tot)}원보다 큽니다 (기존 ${ubWon(cur)}원 + 이번 ${ubWon(add)}원)`)}

function urPushPays(t,pays){
 if(t.kind==='man'){t.x.pays=[...ubPayList(t.x.pays),...pays];return t.x.pays}
 const b=t.b||blGet(t.id);b.pays=[...ubPayList(b.pays),...pays];return b.pays}

function urFindDup(co,dt,amt){
 const bills=urMatch(urLockedBills(),co,dt,amt),mans=urMatch(urMans(),co,dt,amt);
 return {bills,mans,all:[...bills,...mans]}}

function urFindTarget(a,it){
 const id=rqS(a.id),co=rqS(a.company);
 if(id){
  const m=receivables.find(x=>x.id===id);
  if(m){if((co&&!urSameCl(co,m.client))||(a.invoiceDate&&rqS(a.invoiceDate)!==m.date))it.warns.push(`id '${id}'의 미수금은 '${m.client} · ${m.date}'입니다 (적은 company/invoiceDate와 다름 — id 기준으로 처리)`);return {kind:'man',id:m.id,x:m,client:m.client,date:m.date,total:m.total,pays:m.pays||[]}}
  const b=bills[id]||Object.values(bills).find(x=>x&&x.id===id);
  if(b){
   if(!(b.locked&&b.frozen)){it.errors.push(`id '${id}' 청구서는 청구완료(잠금) 상태가 아니라 입금을 넣을 수 없습니다`);return null}
   const r=ubBillRow(b,b.frozen.lines,false,ymd(new Date()));
   if(!r){it.errors.push(`id '${id}' 청구서에 청구 금액이 없습니다`);return null}
   if((co&&!urSameCl(co,r.client))||(a.invoiceDate&&rqS(a.invoiceDate)!==r.date))it.warns.push(`id '${id}'의 청구서는 '${r.client} · ${r.date}'입니다 (적은 company/invoiceDate와 다름 — id 기준으로 처리)`);
   return {kind:'bill',id:b.id,b,r,client:r.client,date:r.date,total:r.total,pays:b.pays||[]}}
  it.errors.push(`id '${id}'인 미수금·청구완료 청구서를 찾을 수 없습니다`);return null}
 const dt=a.invoiceDate==null||a.invoiceDate===''? '':rqDate(a.invoiceDate,'invoiceDate',it,true);
 if(!co){it.errors.push('id 또는 company+invoiceDate(찾기)가 없습니다');return null}
 if(!dt)return null;
 let L=urAll().filter(t=>urSameCl(t.client,co)&&t.date===dt);
 let amt=null;
 if(a.amount!=null&&a.amount!==''){amt=rqN(a.amount);if(isNaN(amt)){it.errors.push('amount는 숫자여야 합니다');return null}L=L.filter(t=>t.total===ubNum(amt))}
 if(!L.length){it.errors.push(`'${co}' · ${dt}${amt!=null?' · '+ubWon(ubNum(amt))+'원':''}에 맞는 미수금·청구완료 청구서가 없습니다`);return null}
 if(L.length>1){it.errors.push(`'${co}' · ${dt}${amt!=null?' · '+ubWon(ubNum(amt))+'원':''}에 맞는 대상이 ${L.length}건입니다 — id 또는 amount로 골라 주세요 (${L.map(t=>t.id).join(', ')})`);return null}
 return L[0]}

function urAdd(a,it){
 const co=rqS(a.company),dt=rqDate(a.invoiceDate,'invoiceDate',it,true),amt=rqN(a.amount),pays=urPaysOf(a,it);
 if(!co)it.errors.push('company(거래처)가 없습니다');
 if(a.amount==null||a.amount===''||isNaN(amt)||ubNum(amt)<=0)it.errors.push('amount(출고금액, 부가세 포함)가 없거나 0입니다');
 if(a.qty!=null&&a.qty!==''&&ubQtyN(a.qty)==='')it.errors.push('qty(수량)는 숫자여야 합니다');
 if(a.unit!=null&&typeof a.unit!=='string'&&typeof a.unit!=='number')it.errors.push('unit(단위)는 문자열이어야 합니다');
 if(a.linkToBill!=null&&typeof a.linkToBill!=='boolean')it.errors.push('linkToBill는 true/false여야 합니다');
 if(a.memo!=null&&typeof a.memo!=='string'&&typeof a.memo!=='number')it.errors.push('memo는 문자열이어야 합니다');
 if(a.item!=null&&typeof a.item!=='string'&&typeof a.item!=='number')it.errors.push('item은 문자열이어야 합니다');
 const total=ubNum(amt),qty=ubQtyN(a.qty),unit=a.unit==null?'':String(a.unit).trim(),item=a.item==null?'':String(a.item).trim(),memo=a.memo==null?'':String(a.memo).trim();
 it.summary=`'${co||'?'}' · ${dt||'?'} · ${isNaN(amt)?'?':ubWon(total)+'원'} 미수금을 추가합니다`;
 if(it.errors.length||pays==null||!dt)return;
 const dup=urFindDup(co,dt,total);
 if(dup.bills.length>1){it.errors.push(`같은 거래처·일자·금액의 청구완료 청구서가 ${dup.bills.length}건이라 어느 것에 연결할지 모릅니다 (${dup.bills.map(t=>t.id).join(', ')})`);return}
 if(dup.mans.length>1){it.errors.push(`같은 거래처·일자·금액의 직접 미수금이 ${dup.mans.length}건이라 어느 것에 연결할지 모릅니다 (${dup.mans.map(t=>t.id).join(', ')})`);return}
 if(dup.bills.length&&dup.mans.length){it.errors.push(`같은 거래처·일자·금액의 청구완료 청구서(${dup.bills[0].id})와 직접 미수금(${dup.mans[0].id})이 함께 있습니다 — 중복이니 입금은 receivable.addPay로 넣어 주세요`);return}
 const hit=dup.bills[0]||dup.mans[0],link=a.linkToBill!==false;
 if(hit){
  const who=hit.kind==='bill'?`청구완료 청구서 '${urLb(hit)}' (${hit.id})`:`직접 미수금 '${urLb(hit)}' (${hit.id})`;
  it.warns.push(`이미 같은 거래처·일자·금액의 ${who}이(가) 있어 직접 미수금으로는 추가하지 않습니다`);
  if(pays.length&&link){
   it.summary=`기존 ${hit.kind==='bill'?'청구서':'미수금'} '${urLb(hit)}'에 입금 ${pays.length}건을 연결합니다`;
   it.warns.push(hit.kind==='bill'?'입금을 그 청구서에 연결합니다 (linkToBill: false 로 건너뛸 수 있습니다)':'입금을 그 미수금에 연결합니다 (linkToBill: false 로 건너뛸 수 있습니다)');
   urOver(hit,pays,it);
   const after=urPushPays(hit,pays);
   it.diff=[['대상','',urLb(hit)+(hit.kind==='bill'?' · 청구서':' · 직접')],['입금 연결','',pays.map(urPayLb).join(' / ')],['입금 합계',ubWon((hit.pays||[]).reduce((s,p)=>s+p.amount,0)),ubWon(after.reduce((s,p)=>s+p.amount,0))]];
   return}
  it.summary=`이미 있는 ${hit.kind==='bill'?'청구서':'미수금'} '${urLb(hit)}'과 같아 건너뜁니다`;
  it.skip=true;
  it.diff=[['기존','',urLb(hit)+(hit.kind==='bill'?' · 청구서':' · 직접')]];
  if(pays.length)it.warns.push('입금을 연결하려면 적용 전 카드에서 linkToBill을 켜 두세요 (기본은 연동)');
  return}
 const row=ubNormRcv({client:co,date:dt,item,qty,unit,total,memo,pays,created:new Date().toISOString()});
 receivables.push(row);
 urOver({total,pays:[]},pays,it);
 it.summary=`'${co}' · ${dt} · ${ubWon(total)}원 미수금을 추가합니다`;
 it.diff=[['거래처','',co],['계산서일자','',dt],['출고금액','',ubWon(total)+'원'],['수량','',ubQtyTxt(row)||'-'],['품목/내역','',item||'-'],['비고','',memo||'-'],['입금','',pays.length?pays.map(urPayLb).join(' / '):'없음']].filter(r=>r[2]!=='-'||r[0]==='입금')}

function urAddPay(a,it){
 const pay=urPayOne(a,it),t=urFindTarget(a,it);
 it.summary=t?`'${urLb(t)}'에 ${pay?ubWon(pay.amount)+'원':''} 입금을 추가합니다`:`미수금·청구서에 입금을 추가합니다`;
 if(it.errors.length||!pay||!t){
  if(!t&&!it.errors.some(e=>/찾을 수 없|없습니다|건입니다|잠금/.test(e))){}
  return}
 urOver(t,[pay],it);
 const before=(t.pays||[]).reduce((s,p)=>s+p.amount,0);
 urPushPays(t,[pay]);
 it.diff=[['대상','',urLb(t)+(t.kind==='bill'?' · 청구서':' · 직접')],['id','',t.id],['입금일','',pay.date||'날짜 미상'],['입금액','',ubWon(pay.amount)+'원'],['비고','',pay.memo||'-'],['입금 합계',ubWon(before),ubWon(before+pay.amount)]].filter(r=>r[2]!=='-'||r[0]!=='비고')}


function urPaysRef(t){
 if(t.kind==='man'){t.x.pays=ubPayList(t.x.pays);t.pays=t.x.pays;return t.x.pays}
 const b=t.b||blGet(t.id);b.pays=ubPayList(b.pays);t.pays=b.pays;t.b=b;return b.pays}

function urPayMatch(p,m,it){
 if('amount' in m&&m.amount!=null&&m.amount!==''){const n=rqN(m.amount);if(isNaN(n)){it.errors.push('match.amount는 숫자여야 합니다');return false}if(p.amount!==ubNum(n))return false}
 if('date' in m){const d=rqDate(m.date,'match.date',it,false);if(d==null)return false;if((p.date||'')!==d)return false}
 if('memo' in m&&m.memo!=null){if(String(p.memo||'')!==String(m.memo))return false}
 return true}

function urFindPay(t,a,it){
 const list=urPaysRef(t),pid=rqS(a.payId);
 if(pid){const hits=list.filter(p=>p.id===pid);if(!hits.length){it.errors.push(`payId '${pid}'인 입금이 없습니다`);return null}if(hits.length>1){it.errors.push(`payId '${pid}'인 입금이 ${hits.length}건입니다`);return null}return hits[0]}
 if(!rqObj(a.match)){it.errors.push('payId 또는 match{amount, date, memo}가 없습니다');return null}
 rqExtra(a.match,['amount','date','memo'],'match',it);
 const has=('amount' in a.match&&a.match.amount!=null&&a.match.amount!=='')||('date' in a.match)||('memo' in a.match&&a.match.memo!=null);
 if(!has){it.errors.push('match{amount, date, memo} 중 찾을 조건이 없습니다');return null}
 const hits=list.filter(p=>urPayMatch(p,a.match,it));
 if(it.errors.length)return null;
 if(!hits.length){it.errors.push('조건에 맞는 입금이 없습니다');return null}
 if(hits.length>1){it.errors.push(`조건에 맞는 입금이 ${hits.length}건입니다 — payId로 골라 주세요`);return null}
 return hits[0]}

function urUpdatePay(a,it){
 const t=urFindTarget(a,it);
 if(!rqObj(a.set))it.errors.push('set{date, amount, memo} 객체가 없습니다');
 else{rqExtra(a.set,['date','amount','memo'],'set',it);if(!('date' in a.set||'amount' in a.set||'memo' in a.set))it.errors.push('set{date, amount, memo} 중 바꿀 항목이 없습니다')}
 it.summary=t?`'${urLb(t)}'의 입금을 수정합니다`:'미수금·청구서의 입금을 수정합니다';
 if(it.errors.length||!t||!rqObj(a.set))return;
 const pay=urFindPay(t,a,it);
 if(it.errors.length||!pay)return;
 const before={date:pay.date||'',amount:pay.amount,memo:pay.memo||''};
 let date=before.date,amount=before.amount,memo=before.memo;
 if('date' in a.set){const d=rqDate(a.set.date,'set.date',it,false);if(d==null)return;date=d}
 if('amount' in a.set){const n=rqN(a.set.amount);if(a.set.amount==null||a.set.amount===''||isNaN(n)||n===0){it.errors.push('set.amount(입금액)가 없거나 0입니다');return}if(n<0){it.errors.push('set.amount는 양수여야 합니다');return}amount=ubNum(n)}
 if('memo' in a.set)memo=a.set.memo==null?'':String(a.set.memo);
 if(it.errors.length)return;
 const sum0=(t.pays||[]).reduce((s,p)=>s+(+p.amount||0),0),sum1=sum0-before.amount+amount;
 if(sum1>(+t.total||0))it.warns.push(`입금액 합계 ${ubWon(sum1)}원이 청구금액 ${ubWon(t.total)}원보다 큽니다 (기존 ${ubWon(sum0)}원 → ${ubWon(sum1)}원)`);
 pay.date=date;pay.amount=amount;pay.memo=memo;
 it.summary=`'${urLb(t)}'의 입금을 수정합니다`;
 it.diff=[['대상',urLb(t)+(t.kind==='bill'?' · 청구서':' · 직접'),urLb(t)+(t.kind==='bill'?' · 청구서':' · 직접')],['id',t.id,t.id],['입금 id',pay.id,pay.id],['입금일',before.date||'날짜 미상',date||'날짜 미상'],['입금액',ubWon(before.amount)+'원',ubWon(amount)+'원'],['비고',before.memo||'-',memo||'-'],['입금 합계',ubWon(sum0),ubWon(sum1)]]}

Object.assign(RQ_H,{'receivable.add':urAdd,'receivable.addPay':urAddPay,'receivable.updatePay':urUpdatePay});
