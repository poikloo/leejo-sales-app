// ===== 요청함: 재고 (stock.update · stock.addRow) =====
// 재고 카테고리(stock.js)의 행을 고치거나 추가. 삭제는 요청으로 할 수 없음.
// 바깥(요청·조회용 파일) 이름은 orderNo, 앱 안의 이름은 ono. 행이 실제로 바뀌면 stkTouch()로 수정 일시를 오늘로.
Object.assign(RQ_T,{'stock.update':'재고 수정','stock.addRow':'재고 행 추가'});
const SR_F=[['orderNo','ono','오더번호'],['name','name','품명'],['name2','name2','품명2'],['fabric','fabric','원단명'],['color','color','색상'],['qty','qty','재고량'],['unit','unit','단위'],['place','place','보관장소'],['memo','memo','비고']];
const SR_OUT=SR_F.map(x=>x[0]),SR_IN=Object.fromEntries(SR_F.map(x=>[x[0],x[1]])),SR_LB=Object.fromEntries(SR_F.map(x=>[x[0],x[2]]));
const SR_ROW=['id','match','set',...SR_OUT],SR_MAX=500;
Object.assign(RQ_KEYS,{'stock.update':['rows',...SR_ROW],'stock.addRow':['row','rows']});
const srPut=(k,v)=>k==='qty'?stkQ(v):v;
// 글자 칸: 문자열(또는 숫자)만. 앞뒤 공백 제거. 빈 칸은 ''
function srText(v,where,it){if(typeof v==='string')return stkS(v);if(typeof v==='number'&&isFinite(v))return stkS(String(v));it.errors.push(`${where}은(는) 문자열이어야 합니다 (빈 칸은 "")`);return undefined}
// 재고량: 숫자(또는 숫자 문자열). ''는 비움
function srQty(v,where,it){if(typeof v==='number'&&isFinite(v))return v;if(typeof v==='string'){if(stkS(v)==='')return '';const n=stkNum(v);if(typeof n==='number')return n}
 it.errors.push(`${where}(재고량) '${typeof v==='object'?JSON.stringify(v):v}'이(가) 숫자가 아닙니다`);return undefined}
const srVal=(k,v,where,it)=>k==='qty'?srQty(v,where,it):srText(v,where,it);
function srStrict(o,allowed,where,it){const x=Object.keys(o).filter(k=>!allowed.includes(k));if(x.length){it.errors.push(`${where}에 모르는 항목 ${x.map(k=>`'${k}'`).join(', ')} — 대상을 찾는 조건일 수 있어 적용하지 않습니다`);return false}return true}
function srLabel(x){return [x.ono,x.name,x.name2,x.fabric,x.color].filter(Boolean).join(' · ')||'(빈 행)'}
// 바꿀 값 {orderNo,…}: 알 수 없는 항목은 경고(무시), 바꿀 항목이 없으면 오류
function srSet(s,where,it){if(!rqObj(s)){it.errors.push(`${where}(바꿀 내용) 객체가 없습니다`);return null}rqExtra(s,SR_OUT,where,it);
 const P={};let bad=false;for(const k of SR_OUT)if(k in s){const v=srVal(k,s[k],`${where}.${k}`,it);if(v===undefined)bad=true;else P[SR_IN[k]]=v}
 if(!bad&&!Object.keys(P).length){it.errors.push(`${where}에 바꿀 항목이 없습니다 (${SR_OUT.join('·')} 중에서)`);bad=true}
 return bad?null:P}
// 대상 행 찾기: id → (있으면) 조건과도 맞는지 확인 / id 없으면 orderNo·품명·… 정확히 같은(앞뒤 공백 무시) 조건으로 하나
function srTarget(r,where,it,taken){const cond={};let bad=false;
 if(r.match!=null){if(!rqObj(r.match)){it.errors.push(`${where}.match는 객체여야 합니다`);return null}if(!srStrict(r.match,SR_OUT,`${where}.match`,it))return null}
 for(const k of SR_OUT){const src=[];if(k in r)src.push([`${where}.${k}`,r[k]]);if(r.match&&k in r.match)src.push([`${where}.match.${k}`,r.match[k]]);
  for(const [w,v] of src){const x=srVal(k,v,w,it);if(x===undefined){bad=true;continue}if(k in cond&&cond[k]!==x){it.errors.push(`${where}: ${SR_LB[k]} 조건이 서로 다릅니다 ('${srPut(k,cond[k])}' / '${srPut(k,x)}')`);bad=true}cond[k]=x}}
 let id='';if(r.id!=null){if(typeof r.id==='string'||typeof r.id==='number')id=stkS(r.id);else{it.errors.push(`${where}.id는 문자열이어야 합니다`);bad=true}}
 if(bad)return null;
 const keys=Object.keys(cond);if(!id&&!keys.length){it.errors.push(`${where}: 대상을 알 수 없습니다 — id, 또는 orderNo(+품명 등) 조건이 필요합니다`);return null}
 let L=stock;if(id){L=stock.filter(x=>x.id===id);if(!L.length){it.errors.push(`${where}: id '${id}'인 재고 행이 없습니다`);return null}}
 const txt=keys.map(k=>`${SR_LB[k]} '${srPut(k,cond[k])}'`).join(', ');
 L=L.filter(x=>keys.every(k=>k==='qty'?x.qty===cond.qty:x[SR_IN[k]]===cond[k]));
 if(!L.length){it.errors.push(id?`${where}: id '${id}' 행이 조건(${txt})과 맞지 않습니다`:`${where}: 조건(${txt})에 맞는 재고 행이 없습니다`);return null}
 if(L.length>1){it.errors.push(`${where}: 조건(${txt})에 ${L.length}개 행이 걸립니다 — 품명·품명2·원단명·색상 등을 더하거나 id로 지정하세요 (${L.slice(0,5).map(x=>`${srLabel(x)} [id ${x.id}]`).join(' / ')}${L.length>5?' …':''})`);return null}
 const x=L[0];if(taken.has(x.id)){it.errors.push(`${where}: 같은 요청에서 이 행(${srLabel(x)})을 두 번 고칩니다`);return null}taken.add(x.id);return x}
const srHead=SR_F.map(x=>x[2]);
const srCell=(k,v)=>{const s=k==='qty'?stkQ(v):v;return s===''?'-':String(s)};
// ---- stock.update ----
function stkUpdate(a,it,ctx){const taken=ctx.stkTaken||(ctx.stkTaken=new Set());let rows;const short=SR_ROW.filter(k=>k in a);
 if('rows' in a){if(short.length)it.errors.push(`rows와 ${short.map(k=>`'${k}'`).join(', ')}를 함께 쓸 수 없습니다 (한 행만이면 rows 없이, 여러 행이면 rows 안에)`);
  if(!Array.isArray(a.rows)||!a.rows.length)it.errors.push('rows는 비어 있지 않은 배열이어야 합니다');else if(a.rows.length>SR_MAX)it.errors.push(`rows는 ${SR_MAX}행까지입니다`);else rows=a.rows}
 else if(!short.length)it.errors.push('rows(여러 행) 또는 id/orderNo와 set(한 행)이 필요합니다');
 else{if(srStrict(a,['type','comment',...SR_ROW],'동작',it))rows=[a]}
 it.summary=`재고 ${rows?rows.length:0}행을 고칩니다`;if(!rows||it.errors.length)return;
 const plan=[];
 rows.forEach((r,i)=>{const w='rows' in a?`rows[${i}]`:'행';if(!rqObj(r)){it.errors.push(`${w}이(가) 객체가 아닙니다`);return}
  if('rows' in a&&!srStrict(r,['comment',...SR_ROW],w,it))return;
  const P=srSet(r.set,`${w}.set`,it),x=srTarget(r,w,it,taken);if(P&&x)plan.push({x,P})});
 if(it.errors.length)return;
 const t0=stockUpdated,T=[];let nrow=0,ncell=0;
 for(const {x,P} of plan){const b={...x};let ch=0;for(const [k,v] of Object.entries(P))if(x[k]!==v){x[k]=v;ch++}
  if(ch){nrow++;ncell+=ch}
  T.push(SR_F.map(([o,k])=>x[k]!==b[k]?`${srCell(o,b[k])} → ${srCell(o,x[k])}`:srCell(o,x[k])))}
 if(!nrow)it.warns.push('모든 행이 이미 그 값입니다 — 바뀌는 것이 없어요');else stkTouch();
 it.summary=`재고 ${plan.length}행을 고칩니다${nrow!==plan.length?` (바뀌는 행 ${nrow}행)`:''}`;
 it.table={head:srHead,rows:T};if(nrow)it.diff=[['수정 일시',t0,stockUpdated]]}
// ---- stock.addRow ----
function stkAddRow(a,it){let rows;
 if('row' in a&&'rows' in a)it.errors.push('row와 rows를 함께 쓸 수 없습니다');
 else if('rows' in a){if(!Array.isArray(a.rows)||!a.rows.length)it.errors.push('rows는 비어 있지 않은 배열이어야 합니다');else if(a.rows.length>SR_MAX)it.errors.push(`rows는 ${SR_MAX}행까지입니다`);else rows=a.rows}
 else if('row' in a)rows=[a.row];else it.errors.push('row(한 행) 또는 rows(여러 행) 객체가 없습니다');
 it.summary=`재고에 ${rows?rows.length:0}행을 추가합니다`;if(!rows||it.errors.length)return;
 const add=[];rows.forEach((r,i)=>{const w='rows' in a?`rows[${i}]`:'row';if(!rqObj(r)){it.errors.push(`${w}이(가) 객체가 아닙니다`);return}rqExtra(r,SR_OUT,w,it);
  const o={};let bad=false;for(const k of SR_OUT)if(k in r){const v=srVal(k,r[k],`${w}.${k}`,it);if(v===undefined)bad=true;else o[SR_IN[k]]=v}
  if(bad)return;if(!SR_F.some(([k,f])=>k!=='unit'&&o[f]!==undefined&&o[f]!==''))it.errors.push(`${w}에 넣을 내용이 없습니다 (${SR_OUT.join('·')} 중에서)`);else add.push(stkNorm({...o,id:uid()}))});
 if(it.errors.length)return;
 add.forEach(n=>{if(stock.some(x=>STK_C.every(([k])=>x[k]===n[k])))it.warns.push(`이미 같은 행이 있습니다 (${srLabel(n)}) — 그래도 추가합니다`)});
 const n0=stock.length,t0=stockUpdated;stock.push(...add);stkTouch();
 it.table={head:srHead,rows:add.map(n=>SR_F.map(([o,k])=>srCell(o,n[k])))};it.diff=[['재고 행 수',`${n0}행`,`${stock.length}행`],['수정 일시',t0,stockUpdated]]}
Object.assign(RQ_H,{'stock.update':stkUpdate,'stock.addRow':stkAddRow});
// ---- 카드에서 고치기(✎) 입력 칸 ----
function stkForm(inp,a){const num=k=>k==='qty'?{t:'n'}:k==='memo'?{w:1}:{};
 const one=(p,r,n)=>{if(!rqObj(r))return '';const m=rqObj(r.match)?r.match:{},s=rqObj(r.set)?r.set:{};
  const f=[];if('id' in r)f.push(inp(p+'id','재고 id'));
  SR_OUT.filter(k=>k in r).forEach(k=>f.push(inp(p+k,'찾을 '+SR_LB[k],num(k))));SR_OUT.filter(k=>k in m).forEach(k=>f.push(inp(p+'match.'+k,'찾을 '+SR_LB[k],num(k))));
  return `<div class="rqer">${n?`<span class="muted">${n}</span>`:''}${f.join('')}</div><div class="rqer">${n?'<span class="muted"></span>':''}${SR_OUT.filter(k=>k in s).map(k=>inp(p+'set.'+k,'바꿀 '+SR_LB[k],num(k))).join('')}</div>`};
 const add=(p,r,n)=>rqObj(r)?`<div class="rqer">${n?`<span class="muted">${n}</span>`:''}${SR_OUT.filter(k=>k in r).map(k=>inp(p+k,SR_LB[k],num(k))).join('')}</div>`:'';
 if(a.type==='stock.addRow')return Array.isArray(a.rows)?a.rows.map((r,j)=>add(`rows.${j}.`,r,j+1)).join(''):add('row.',a.row,0);
 return Array.isArray(a.rows)?a.rows.map((r,j)=>one(`rows.${j}.`,r,j+1)).join(''):one('',a,0)}
