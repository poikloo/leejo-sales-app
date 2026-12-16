// ===== 외주작업의뢰서 (생산 오더 + 공정 기준) =====
let owReqs=[],owEd=null;
// 결재란 직함: 의뢰서마다 저장(sign), 마지막으로 저장한 구성이 다음 의뢰서 기본값(owSign). 예전 의뢰서(sign 없음)는 owSign으로 출력
const OW_SIGN_DEF=['담당','과장','부장','상무','사장'],OW_SIGN_MAX=7;
const owSignClean=a=>Array.isArray(a)?a.map(x=>String(x==null?'':x).trim()).slice(0,OW_SIGN_MAX):null;
let owSign=OW_SIGN_DEF.slice();
const owSignOf=r=>r&&Array.isArray(r.sign)&&r.sign.length?r.sign:owSign;
const OW_TERMS='* 생산자의 귀책사유로 납기지연시 발생되는 문제점은 생산자의 책임으로 한다.\n* 제품하자시 발생되는 문제점은 생산자의 부담으로 하며 명시되어 있지않은 사항은 일반상관례에 준한다.\n* (주의) 제품출고 즉시 거래명세서를 작성 FAX 및 접수를 확인해야 한다.\n* 송장발송지연으로 인하여 당사전산등록 및 임가공료 누락에 유의 요망.';
const OW_ROWS=8;
function normOw(x){x=x&&typeof x==='object'?x:{};const s=k=>String(x[k]??'');
 return {id:String(x.id||uid()),orderId:s('orderId'),processId:s('processId'),date:s('date'),to:s('to'),liNo:s('liNo'),poNo:s('poNo'),origin:s('origin'),manager:s('manager'),due:s('due'),ref:s('ref'),dest:s('dest'),item:s('item'),procType:s('procType'),
  lines:(Array.isArray(x.lines)?x.lines:[]).map(l=>({color:String(l&&l.color||''),qty:+(l&&l.qty)||0,unit:String(l&&l.unit||'YD'),memo:String(l&&l.memo||'')})),
  notes:s('notes'),info:s('info'),remarks:s('remarks'),mark:x.mark==null?'별도발송\n\nMADE IN KOREA':s('mark'),terms:x.terms==null?OW_TERMS:s('terms'),supplierId:s('supplierId'),sup:x.sup&&typeof x.sup==='object'?x.sup:null,sign:(a=>a&&a.length?a:null)(owSignClean(x.sign)),fs:owFsClean(x.fs),lb:owLbClean(x.lb),updated:s('updated')}}
function owLbClean(f){const o={};if(f&&typeof f==='object')for(const k in f){if(k in OW_LB&&typeof f[k]==='string'&&f[k]!==OW_LB[k])o[k]=f[k]}return o}
const OW_LB={liNo:'LI NO.',origin:'원발주처',due:'납기일',dest:'납품처',poNo:'PO NO.',manager:'담당자',ref:'참조',item:'품명',procType:'가공구분',color:'COLOR',qty:'수량',unit:'단위',memo:'비고',notes:'작업, 주의 사항',total:'TOTAL',remarks:'비 고',mark:'SHIPPING MARK',gwh:'귀하',sign:'결재'};
function owFsClean(f){const o={};if(f&&typeof f==='object')for(const k in f){const v=+f[k];if(v>=5&&v<=30)o[k]=Math.round(v*2)/2}return o}
const owSignLoad=r=>{const s=r&&!Array.isArray(r)?owSignClean(r.owSign):null;if(s&&s.length)owSign=s};
const owLoad=r=>{const a=r&&!Array.isArray(r)?r.outsourceRequests:null;owReqs=Array.isArray(a)?a.filter(x=>x&&typeof x==='object').map(normOw):[];owSign=OW_SIGN_DEF.slice();owSignLoad(r)};
const owPayload=()=>({outsourceRequests:owReqs,owSign});
function owImport(raw){if(raw&&!Array.isArray(raw)&&Array.isArray(raw.outsourceRequests)){owReqs=raw.outsourceRequests.map(normOw);owSignLoad(raw)}owEd=null}
const owFor=(oid,pid)=>owReqs.filter(r=>r.orderId===oid&&r.processId===pid).sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
function owPrefill(o,i){const p=o.procs[i],pr=o.procs[i-1],nx=o.procs[i+1],last=[...owReqs].sort((a,b)=>(b.updated||'').localeCompare(a.updated||''))[0],d=defSup();
 const notes=[pr&&pr.vendor?`원단 출처: ${pr.vendor}${pr.name?' ('+pr.name+')':''}`:'',p.shrink!=null&&!isRaw(p)?`가공 축: ${p.shrink}%`:''].filter(Boolean).join('\n');
 return normOw({orderId:o.id,processId:p.id,date:ymd(new Date()),to:p.vendor,liNo:o.no,origin:o.client,due:o.due||'',dest:nx?nx.vendor:'',item:[o.item,o.fabric].filter(Boolean).join(' / '),procType:p.name,
  lines:o.lines.map(l=>({color:l.color,qty:l.qty,unit:l.unit,memo:''})),notes,info:last?last.info:'',manager:last?last.manager:'',supplierId:d?d.id:'',sup:d?supSnap(d):null,sign:owSign.slice()})}
function owNew(oid,pid){const o=orders.find(x=>x.id===oid),i=o?o.procs.findIndex(p=>p.id===pid):-1;if(i<0)return;owEd=owPrefill(o,i);owEd._new=true;go('outwork');$('content').scrollTop=0}
function owOpen(id){const r=owReqs.find(x=>x.id===id);if(!r)return;owEd=JSON.parse(JSON.stringify(r));if(!owEd.sign)owEd.sign=owSign.slice();go('outwork');$('content').scrollTop=0}
function owChip(oid,pid){const l=owFor(oid,pid);l.length?owOpen(l[0].id):owNew(oid,pid)}
function owList(){const o=$('owl'),q=$('owk').value.trim().toLowerCase(),fc=$('owc'),cv=fc.value,cs=[...new Set(orders.map(o=>o.client).filter(Boolean))];fc.innerHTML='<option value="">전체 거래처</option>'+cs.map(c=>`<option>${esc(c)}</option>`).join('');fc.value=cv;
 let l=orders.filter(x=>(!cv||x.client===cv)&&(!q||[x.no,x.item,x.fabric,x.color,x.client,...x.procs.flatMap(p=>[p.name,p.vendor])].join(' ').toLowerCase().includes(q)));lsBar('outwork');l=lsSort('outwork',l,o=>o);
 o.innerHTML=l.length?l.map(x=>`<tr${x.delivered?' class="dlv"':''}><td><b>${esc(x.no)}</b></td><td>${esc(x.client)}</td><td>${tag(x)}${esc(x.item)}${x.fabric?`<br><small class="muted">${esc(x.fabric)}</small>`:''}</td><td>${x.lines.map(l=>`<div class="ln">${esc(l.color)||'-'}</div>`).join('')}</td><td style="text-align:right">${x.lines.map(l=>`<div class="ln">${num(l.qty)} ${esc(l.unit)}</div>`).join('')}${x.lines.length>1&&!x.mixedUnit?`<div class="ln tot">계 ${num(x.qty)} ${esc(x.unit)}</div>`:''}</td>
  <td><div class="owf">${x.procs.map((p,i)=>{const n=owFor(x.id,p.id).length;return `${i?'<span class="arr">→</span>':''}<button class="owv${n?' has':''}" style="--c:${pcol(i)}" title="${esc(p.name)} · ${n?'의뢰서 '+n+'건 (열기)':'새 의뢰서 작성'}" onclick="owChip('${x.id}','${p.id}')">${esc(p.vendor||p.name||'(업체 없음)')}</button>`}).join('')||'<small class="muted">공정 없음</small>'}</div></td></tr>`).join(''):'<tr><td colspan="6">생산 오더가 없습니다. 생산 관리에서 오더를 먼저 등록하세요.</td></tr>'}
function renderOutwork(){$('owl_wrap').style.display=owEd?'none':'';$('owe_wrap').style.display=owEd?'':'none';$('ptitle').textContent=owEd?'외주작업의뢰서 › '+(owEd.liNo||owEd.poNo||'새 의뢰서')+(owEd.to?' · '+owEd.to:''):'외주작업의뢰서';owEd?owEditor():owList()}
const owIn=(k,lab,ph='',cls='')=>`<label class="${cls}">${lab}<input value="${esc(owEd[k])}" placeholder="${esc(ph)}" oninput="owEd['${k}']=this.value"></label>`;
const owTa=(k,lab,rows,ph='',cls='w')=>`<label class="${cls}">${lab}<textarea rows="${rows}" placeholder="${esc(ph)}" oninput="owEd['${k}']=this.value">${esc(owEd[k])}</textarea></label>`;
function owEditor(){edMark(owEd);const e=owEd,o=orders.find(x=>x.id===e.orderId),pi=o?o.procs.findIndex(p=>p.id===e.processId):-1,p=pi>=0?o.procs[pi]:null;
 $('owe_wrap').innerHTML=`<div class="card"><div style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><button data-back onclick="owBack()">◀ 목록</button>${o?`<span class="muted">연결: <b>${esc(o.no)}</b>${p?` · <span style="color:${pcol(pi)};font-weight:bold">${pi+1}. ${esc(p.name)} / ${esc(p.vendor)}</span>`:''}</span> <button class="mini" onclick="pv='${o.id}';owEd=null;go('prod')">오더 보기</button>`:''}<span style="flex:1"></span>${e._new?'':`<button class="d" onclick="owDel()">삭제</button>`}<button onclick="owOut('preview')">미리보기</button><button onclick="owOut('print')">인쇄</button><button onclick="owOut('xlsx')">엑셀 저장</button><button onclick="owOut('pdf')">PDF 저장</button><button class="p" onclick="owSave()">저장</button></div>
 <div class="ows-wrap">${owSheet(e,true)}</div></div>`;
 $('owe_wrap').querySelectorAll('textarea').forEach(t=>{if(!t.closest('.mk')&&!t.classList.contains('vt'))owGrow(t)});owFit();owFitMR();owFitLB($('owe_wrap'));owFsU.length=0;owFsR.length=0;owFsHide()}
function owFit(){const w=$('owe_wrap').querySelector('.ows-wrap'),s=w&&w.querySelector('.ows');if(!w||!s)return;s.style.zoom='';const a=w.clientWidth-20;if(s.offsetWidth>a)s.style.zoom=(a/s.offsetWidth).toFixed(4)}
if(!window._owFitR){window._owFitR=1;addEventListener('resize',()=>{if(typeof owEd!=='undefined'&&owEd)owFit()})}
function owSgHTML(){const a=owEd.sign||(owEd.sign=owSign.slice()),n=a.length;return a.map((t,i)=>`<span class="sgc"><input value="${esc(t)}" oninput="owEd.sign[${i}]=this.value">${n>1?`<button type="button" title="삭제" onclick="owSgDel(${i})">✕</button>`:''}</span>`).join('')+(n<OW_SIGN_MAX?`<button type="button" class="sga" title="추가" onclick="owSgAdd()">+</button>`:'')}
function owSgRe(){const b=$('owsg');if(b)b.innerHTML=owSgHTML()}
function owSgDel(i){if(owEd.sign.length>1){owEd.sign.splice(i,1);owSgRe()}}
function owSgAdd(){if(owEd.sign.length<OW_SIGN_MAX){owEd.sign.push('');owSgRe();const l=[...document.querySelectorAll('#owsg input')].pop();if(l)l.focus()}}
// COLOR 줄 순서 바꾸기 (저장 버튼을 눌러야 저장됨)
function owMvLineTo(from,to){if(arrMove(owEd.lines,from,to))owEditor()}
function owTot(e){const u=(e.lines[0]||{}).unit||'YD';return `${num(e.lines.filter(l=>l.unit===u).reduce((a,l)=>a+(+l.qty||0),0))} ${u}`}
function owTotUpd(){const t=$('owtot');if(t)t.textContent=owTot(owEd).split(' ')[0]}
// 보내는 회사: 자유 입력. 등록된 공급자 이름과 같으면 그 공급자 정보를, 다르면 이름만 저장
function owSupName(r){const S=r.sup||supSnap(sups.find(x=>x.id===r.supplierId)||defSup());return S&&S.name||''}
function owSupType(v){const x=sups.find(y=>(y.name||'').trim()===String(v).trim()&&String(v).trim());if(x){owEd.supplierId=x.id;owEd.sup=supSnap(x)}else{owEd.supplierId='';owEd.sup={name:String(v)}}}
async function owBack(){if(!edDirty(owEd)||await uiConfirm('저장하지 않은 변경 내용은 사라집니다. 목록으로 돌아갈까요?')){owEd=null;render()}}
function owClean(e){const r=normOw(e);r.lines=r.lines.filter(l=>l.color.trim()||l.qty||l.memo.trim());r.updated=now();return r}
function owSave(){const r=owClean(owEd),i=owReqs.findIndex(x=>x.id===r.id);if(r.sign)owSign=r.sign.slice();if(i>=0)owReqs[i]=r;else owReqs.push(r);owEd=JSON.parse(JSON.stringify(r));save();render();toast('저장했습니다')}
async function owDel(){if(!await uiConfirm('이 외주작업의뢰서를 삭제할까요?'))return;owReqs=owReqs.filter(x=>x.id!==owEd.id);owEd=null;save();render();toast('삭제했습니다')}


// ===== 외주작업의뢰서 양식 (예시 양식의 칸 위치·크기를 pt 단위로 옮김) — 미리보기·인쇄·PDF와 작성 화면이 같은 코드를 씀 =====
const OW_CSS=`
@page{size:A4 portrait;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
.ows{position:relative;width:194.48mm;height:281.77mm;margin:0;background:#fff;color:#000;font-family:"Malgun Gothic","맑은 고딕","Noto Sans CJK KR",sans-serif;font-size:9.4pt;line-height:1.2;overflow:hidden}
.ows .ab{position:absolute}
.ows .logo{left:0;top:11.35mm;width:22.22mm;height:9.02mm;background:#003975;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
.ows .logo b{font-family:Arial,"Malgun Gothic",sans-serif;font-size:10.5pt;letter-spacing:.3pt;font-weight:bold;border-top:.6pt solid #fff;border-bottom:.6pt solid #fff;padding:.4pt 1.5pt}
.ows .logo i{font-style:normal;font-size:3.6pt;align-self:flex-end;margin-right:2.2mm;margin-top:.3pt}
.ows h1.tt{position:absolute;left:0;right:0;top:17.6mm;margin:0;text-align:center;font-size:27pt;font-weight:bold;letter-spacing:9pt;text-indent:9pt;color:#003975;line-height:1.15}
.ows .rcp{left:.14mm;top:37.6mm;width:38.95mm;height:7.3mm;border-bottom:.8pt solid #000;display:flex;align-items:center;justify-content:center;font-size:11.9pt}
.ows .gwh{left:39.8mm;top:38.9mm;font-size:11.9pt}
.ows .dt{left:30mm;top:48.3mm;width:64mm;height:6mm;display:flex;align-items:center;justify-content:center;font-size:10.2pt}
.ows table{border-collapse:collapse;table-layout:fixed;width:auto;min-width:0}
.ows .sg{right:0;top:37.85mm;width:65.62mm;min-width:0;height:16.3mm}
.ows .sg td{border:.8pt solid #000;text-align:center;vertical-align:middle;padding:0;font-size:7.7pt;overflow:hidden}
.ows .sg td.lb{font-size:8.5pt;line-height:1.3}
.ows .sg tr.sn td{height:7.06mm}
.ows .sg tr.sb td{height:9.24mm}
.ows .sg .sgx{position:absolute;top:-.2mm;right:.1mm;border:0;background:transparent;padding:0;font-size:7pt;line-height:1;color:#8a94a3;cursor:pointer}
.ows .sg td.rel{position:relative}
.ows .sga{right:-.4mm;top:32.4mm;border:.6pt solid #9aa3ad;background:#fff;border-radius:2px;padding:0 4px;font-size:8pt;line-height:1.4;cursor:pointer}
.ows .tb{left:0;width:194.48mm}
.ows .t1{top:55.46mm;height:16.33mm}
.ows .t2{top:71.79mm}
.ows .t2 tr.it td{border-top:none}
.ows td{border:.8pt solid #000;padding:0 1mm;text-align:center;vertical-align:middle;overflow:hidden;word-break:keep-all;overflow-wrap:normal}
.ows td.lb{padding:0;white-space:nowrap}
.ows .pv,.ows td.lb>span,.ows .gwh>span{white-space:pre-wrap}
.ows .lbi{white-space:pre-wrap;overflow:hidden}
.ows td.vm>span.pv{display:block}
.ows.ed .ft{display:flex;align-items:flex-start;gap:1mm}
.ows.ed .ft textarea{font-weight:bold;font-size:10.2pt;text-align:right;width:70mm}
.ows.ed .ft select.supsel{width:6mm;font-weight:normal;font-size:8pt;color:#555}
.ows td.tl{text-align:left;vertical-align:top;padding:1mm 1.2mm}
.ows .t1 tr{height:8.17mm}
.ows .t1 td.sm{font-size:8.5pt}
.ows .t1 td.mr{font-size:8pt;padding:0 .4mm}
.ows .t1 td.mr textarea,.ows .t1 td.mr .nt{white-space:pre;word-break:normal;text-align:center}
.ows .t1 td.dst,.ows .t1 td.dst input{font-size:11.9pt}
.ows .t2 tr.it{height:8.4mm}
.ows .t2 tr.ch{height:6.42mm}
.ows .t2 tr.cb{height:51.79mm}
.ows .t2 tr.tt2 td{height:5.5mm;border-top:2.4pt double #000}
.ows .t2 tr.inf td{height:29.99mm}
.ows .t2 tr.bh{height:6.67mm}
.ows .t2 tr.bb td{height:54.18mm}
.ows .t2 tr.tm td{height:15.07mm;font-size:6.8pt;line-height:1.42;padding:.4mm 1mm;vertical-align:top;text-align:left}
.ows b.it{font-weight:bold}
.ows .cb td,.ows .bb td,.ows .inf td{vertical-align:top}
.ows .cl{display:grid;grid-template-columns:38% 22.8% 16.6% 22.6%;align-items:start;min-height:5.6mm;position:relative}
.ows .cl>div{padding:.6mm .8mm;text-align:center;min-width:0;word-break:break-all}
.ows .clh{min-height:0}
.ows .cl.clm{align-items:center;height:100%;min-height:0}
.ows .cl.clm>div{padding:0 .8mm}
.ows .lines{padding-top:4mm}
.ows .nt{white-space:pre-wrap;word-break:break-all;text-align:left}
.ows .inf .nt{line-height:1.75}
.ows .mk{display:flex;align-items:center;justify-content:center;text-align:center;position:absolute;inset:0;font-size:12pt;line-height:1.5;white-space:pre-wrap}
.ows .ft{right:6.5mm;top:257.4mm;font-size:10.2pt;font-weight:bold}
.ows .hin{position:absolute;left:1.5mm;bottom:1mm;display:flex;gap:2mm;align-items:center}
.ows .hin button{border:.6pt solid #9aa3ad;background:#fff;border-radius:2px;padding:0 4px;font-size:8pt;line-height:1.5;cursor:pointer;color:#1d2327}
.ows .cl .dsh{position:absolute;left:-.2mm;top:1.2mm;padding:0 1px;font-size:8pt}
.ows .cl .lx{position:absolute;right:.2mm;top:.5mm;border:0;background:transparent;padding:0 1px;font-size:8pt;line-height:1;color:#8a94a3;cursor:pointer}
.ows.ed input,.ows.ed textarea,.ows.ed select{font:inherit;color:inherit;text-align:inherit;border:0;border-radius:2px;background:transparent;padding:0;margin:0;width:100%;min-width:0;outline:none;box-shadow:none}
.ows.ed input.lbi,.ows.ed textarea.lbi{text-align:center;font-weight:inherit}
.ows .sg td.lb :is(input,textarea).lbi.vt{writing-mode:vertical-rl;text-orientation:upright;height:100%;width:100%;letter-spacing:1pt}
.ows .gwh :is(input,textarea).lbi{width:3.2em;font-size:11.9pt}
.ows.ed input:hover,.ows.ed textarea:hover,.ows.ed select:hover{background:#f3f7fc}
.ows.ed input:focus,.ows.ed textarea:focus,.ows.ed select:focus{background:#fffbe6;box-shadow:inset 0 0 0 1px #2271b1}
.ows td.vm,.ows td{position:relative}
.ows td.vm>textarea,.ows td:not(.tl):not(.mr) > textarea:not(.lbi){position:absolute;left:1mm;right:1mm;top:50%;transform:translateY(-50%);width:auto}
.ows td.vm>b,.ows td>b.it{display:block}
.ows.ed textarea{display:block;resize:none;overflow:hidden;white-space:pre-wrap;line-height:inherit}
.ows.ed select{text-align-last:center}
.ows.ed input[type=date]{text-align:center;font-size:9pt}
.ows.ed input[type=date]::-webkit-calendar-picker-indicator{padding:0;margin:0 0 0 1px;width:11px}
.ows.ed .rcp :is(input,textarea){font-size:11.9pt;text-align:center}
.ows.ed .dt input{font-size:10.2pt}
.ows.ed .sg :is(input,textarea){text-align:center;font-size:7.7pt}
.ows.ed .cl textarea,.ows.ed .cl input,.ows.ed .cl select{text-align:center}
.ows.ed td.tl textarea{text-align:left}
.ows.ed .tm textarea{text-align:left;height:100%}
.ows.ed .mk textarea{text-align:center;font-size:12pt;height:100%}
.ows.ed .ft select{font-weight:bold;font-size:10.2pt;text-align-last:right;width:auto;max-width:80mm}
.ows.ed .warn{margin-left:2mm}
.ows-wrap{overflow:hidden;padding:10px;background:#e9ecf1;border-radius:6px}
.owfsb{position:fixed;display:none;gap:2px;z-index:99998;background:#fff;border:1px solid #c3c4c7;border-radius:4px;padding:1px;box-shadow:0 1px 4px rgba(0,0,0,.15)}.owfsb button{border:0;background:#fff;padding:1px 6px;font-size:11px;line-height:1.4;border-radius:3px}.owfsb button:hover{background:#eef3fa}
.ows-wrap .ows{margin:0 auto;box-shadow:0 1px 6px rgba(0,0,0,.18)}
`;
const owKoDate=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));return m?`${m[1]}년 ${+m[2]}월 ${+m[3]}일`:String(s||'')};
const owGrow=el=>{el.style.height='auto';el.style.height=el.scrollHeight+'px'};
function owSheet(r,ed){const S=r.sup||supSnap(sups.find(x=>x.id===r.supplierId)||defSup())||{},E=v=>esc(v),br=v=>E(v).replace(/\r?\n/g,'<br>'),u=(r.lines[0]||{}).unit||'YD';
 const sg=owSignOf(r),n=sg.length,tot=num(r.lines.filter(l=>l.unit===u).reduce((a,l)=>a+(+l.qty||0),0));
 // 값 칸: 작성 화면이면 같은 자리에 입력칸
 const F=k=>{const v=r.fs&&r.fs[k];return v?` style="font-size:${v}pt"`:''};
 // 항목 이름(라벨): 의뢰서마다 lb{키:글자}로 바꿈, 비우면 기본 글자
 const LV=k=>{const v=r.lb&&r.lb[k];return v!=null&&v!==''?v:OW_LB[k]};
 const LB=k=>ed?`<textarea class="lbi${k==='sign'?' vt':''}" rows="1" data-fk="lb.${k}"${F('lb.'+k)} oninput="(owEd.lb||(owEd.lb={}))['${k}']=this.value;if(!this.classList.contains('vt'))owGrow(this);owFitLBIn(this)">${E(LV(k))}</textarea>`:`<span${F('lb.'+k)}>${k==='sign'&&LV(k)===OW_LB.sign?'결<br>재':E(LV(k)).replace(/\r?\n/g,'<br>')}</span>`;
 const inp=k=>ed?`<textarea data-fk="${k}"${F(k)} rows="1" oninput="owEd['${k}']=this.value;owGrow(this)">${E(r[k])}</textarea>`:`<span class="pv"${F(k)}>${br(r[k])}</span>`;
 const ta=k=>ed?`<textarea data-fk="${k}"${F(k)} rows="1" oninput="owEd['${k}']=this.value;owGrow(this)">${E(r[k])}</textarea>`:`<div class="nt"${F(k)}>${br(r[k])}</div>`;
 const date=(k,ko)=>ed?`<input data-fk="${k}"${F(k)} type="date" value="${E(r[k])}" oninput="owEd['${k}']=this.value">`:`<span${F(k)}>${E(ko?owKoDate(r[k]):r[k])}</span>`;
 const lines=r.lines.map((l,i)=>ed?`<div class="cl" ${dsRow('ow',i)}>${dsH('ow',i,'owMvLineTo',[],r.lines.length)}<div><textarea data-fk="L${i}.color"${F('L'+i+'.color')} rows="1" oninput="owEd.lines[${i}].color=this.value;owGrow(this)">${E(l.color)}</textarea></div><div><input data-fk="L${i}.qty"${F('L'+i+'.qty')} inputmode="numeric" value="${l.qty?num(l.qty):''}" oninput="this.value=fmtN(this.value);owEd.lines[${i}].qty=+this.value.replace(/,/g,'')||0;owTotUpd()"></div><div><select data-fk="L${i}.unit"${F('L'+i+'.unit')} onchange="owEd.lines[${i}].unit=this.value;owTotUpd()">${[...new Set([...UNITS,l.unit])].map(x=>`<option${x===l.unit?' selected':''}>${x}</option>`).join('')}</select></div><div><textarea data-fk="L${i}.memo"${F('L'+i+'.memo')} rows="1" oninput="owEd.lines[${i}].memo=this.value;owGrow(this)">${E(l.memo)}</textarea></div><button type="button" class="lx" title="삭제" onclick="owEd.lines.splice(${i},1);owEditor()">✕</button></div>`
  :`<div class="cl"><div class="pv"${F('L'+i+'.color')}>${br(l.color)}</div><div${F('L'+i+'.qty')}>${l.qty?num(l.qty):''}</div><div${F('L'+i+'.unit')}>${l.qty||l.color?E(l.unit):''}</div><div class="pv"${F('L'+i+'.memo')}>${br(l.memo)}</div></div>`).join('');
 const sgHead=sg.map((t,i)=>`<td class="rel">${ed?`<textarea data-fk="sign.${i}"${F('sign.'+i)} rows="1" oninput="owEd.sign[${i}] =this.value;owGrow(this)">${E(t)}</textarea>`:`<span class="pv"${F('sign.'+i)}>${br(t)}</span>`}${ed&&n>1?`<button type="button" class="sgx" title="삭제" onclick="owSgDel(${i})">✕</button>`:''}</td>`).join('');
 const sup=ed?`<textarea data-fk="supplier" rows="1"${F('supplier')} oninput="owSupType(this.value);owGrow(this)">${E(owSupName(r))}</textarea><select class="supsel" tabindex="-1" title="등록된 공급자" onchange="if(this.value){const x=sups.find(y=>y.id===this.value);if(x){owSupType(x.name);const t=this.previousElementSibling;t.value=x.name;owGrow(t)}}this.selectedIndex=0"><option value="">▾</option>${sups.filter(s=>s.name).map(s=>`<option value="${s.id}">${E(s.name)}</option>`).join('')}</select>`:`<span class="pv"${F('supplier')}>${br(owSupName(r))}</span>`;
 const cg='<colgroup><col style="width:6.724%"><col style="width:13.32%"><col style="width:8.323%"><col style="width:11.539%"><col style="width:6.905%"><col style="width:17.209%"><col style="width:11.83%"><col style="width:24.15%"></colgroup>';
 return `<div class="ows${ed?' ed':''}">
<div class="logo ab"><b>LEEJO</b><i>1991</i></div>
<h1 class="tt">작업의뢰서</h1>
<div class="rcp ab">${inp('to')}</div><div class="gwh ab">${LB('gwh')}</div>
<div class="dt ab">${date('date',true)}</div>
<table class="sg ab"${ed?' id="owsg"':''}><colgroup><col style="width:10.38%"><col span="${n}"></colgroup><tr class="sn"><td rowspan="2" class="lb">${LB('sign')}</td>${sgHead}</tr><tr class="sb">${sg.map(()=>'<td></td>').join('')}</tr></table>${ed&&n<OW_SIGN_MAX?'<button type="button" class="sga ab" title="추가" onclick="owSgAdd()">+</button>':''}
<table class="tb t1 ab">${cg}
<tr><td class="lb">${LB('liNo')}</td><td>${inp('liNo')}</td><td>${LB('origin')}</td><td>${inp('origin')}</td><td class="sm">${LB('due')}</td><td>${date('due',false)}</td><td rowspan="2">${LB('dest')}</td><td rowspan="2" class="dst"><b>${inp('dest')}</b></td></tr>
<tr><td class="lb">${LB('poNo')}</td><td>${inp('poNo')}</td><td>${LB('manager')}</td><td class="mr vm">${ta('manager')}</td><td class="sm">${LB('ref')}</td><td class="mr vm">${ta('ref')}</td></tr>
</table>
<table class="tb t2 ab">${cg}
<tr class="it"><td class="lb">${LB('item')}</td><td colspan="4"><b class="it">${inp('item')}</b></td><td>${LB('procType')}</td><td colspan="2"><b class="it">${inp('procType')}</b></td></tr>
<tr class="ch"><td colspan="6"><div class="cl clh"><div>${LB('color')}</div><div>${LB('qty')}</div><div>${LB('unit')}</div><div>${LB('memo')}</div></div></td><td colspan="2">${LB('notes')}</td></tr>
<tr class="cb"><td colspan="6" style="padding:0;position:relative"><div class="lines"${ed?' id="owlines"':''}>${lines}</div>${ed?`<div class="hin"><button type="button" onclick="owEd.lines.push({color:'',qty:0,unit:(owEd.lines[owEd.lines.length-1]||{}).unit||'YD',memo:''});owEditor()">+ 추가</button>${r.lines.length>OW_ROWS?`<span class="warn">COLOR가 ${OW_ROWS}줄을 넘으면 칸이 늘어나요</span>`:''}</div>`:''}</td><td colspan="2" rowspan="3" class="tl">${ta('notes')}</td></tr>
<tr class="tt2"><td colspan="6" style="padding:0"><div class="cl clm"><div>${LB('total')}</div><div${ed?' id="owtot"':''}>${tot}</div><div>${E(u)}</div><div></div></div></td></tr>
<tr class="inf"><td colspan="6" class="tl">${ta('info')}</td></tr>
<tr class="bh"><td colspan="6">${LB('remarks')}</td><td colspan="2">${LB('mark')}</td></tr>
<tr class="bb"><td colspan="6" class="tl">${ta('remarks')}</td><td colspan="2" rowspan="2" style="position:relative"><div class="mk"${ed?'':F('mark')}>${ed?`<textarea data-fk="mark"${F('mark')} oninput="owEd.mark=this.value">${E(r.mark)}</textarea>`:br(r.mark)}</div></td></tr>
<tr class="tm"><td colspan="6">${ta('terms')}</td></tr>
</table>
<div class="ft ab">${sup}</div>
</div>`}
// 항목 이름 칸이 좁아 글자가 넘치면 칸 안에 들어오도록 글자 크기를 줄임
function owFitLB(root){const cx=owFitLB.cx||(owFitLB.cx=document.createElement('canvas').getContext('2d'));root.querySelectorAll('.lbi, td > span, .gwh > span, .clh > div > span, .clm > div > span').forEach(el=>{const td=el.parentElement;if(!td||el.classList.contains('vt'))return;const fk=el.dataset.fk;if(fk&&!fk.startsWith('lb.'))return;if(!fk&&el.tagName!=='SPAN')return;
 const base=parseFloat(el.dataset.fs0||'')||parseFloat(getComputedStyle(el).fontSize);el.dataset.fs0=base;let f=base,n=0;
 const cs=getComputedStyle(td),avail=td.clientWidth-parseFloat(cs.paddingLeft||0)-parseFloat(cs.paddingRight||0)-2;
 const txt=el.tagName==='INPUT'||el.tagName==='TEXTAREA'?el.value:(el.textContent||'');
 const over=()=>{const c=getComputedStyle(el);cx.font=c.fontStyle+' '+c.fontWeight+' '+c.fontSize+' '+c.fontFamily;const w=Math.max(...txt.split(/\r?\n/).map(t=>cx.measureText(t).width));return w>avail||el.scrollHeight>td.clientHeight+1};
 el.style.fontSize=base+'px';while(over()&&f>4&&n++<40){f-=0.5;el.style.fontSize=f+'px'}})}
function owFitLBIn(el){if(el&&el.classList&&el.classList.contains('lbi')){delete el.dataset.fs0;owFitLB(el.parentElement)}}
function owHTML(r){return '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><title>외주작업의뢰서</title><style>'+OW_CSS+'@page{margin:7.62mm}</style></head><body>'+owSheet(r,false)+'<script>('+owFitLB.toString()+')(document)<\/script></body></html>'}
async function owOut(mode){const r=owClean(owEd),fs=v=>String(v||'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'').replace(/\s+/g,' ').trim().replace(/[. ]+$/,''),nm=[(r.date||ymd(new Date())).replace(/-/g,''),'외주작업의뢰서',fs(r.to)].filter(Boolean).join('_');
 try{if(mode==='pdf'){const p=await A.stmtPDF(owHTML(r),nm+'.pdf');if(p)toast('PDF 저장: '+p)}else if(mode==='preview'){await A.stmtPreview(owHTML(r),nm)}else if(mode==='xlsx'){const p=await A.owXlsx({vendor:r.to,date:r.date,liNo:r.liNo,client:r.origin,due:r.due,dest:r.dest,poNo:r.poNo,manager:r.manager,ref:r.ref,item:r.item,procName:r.procType,sign:owSignOf(r),lines:r.lines.map(l=>({color:l.color,qty:l.qty||'',unit:l.unit,note:l.memo})),shrink:'',src:'',work:r.notes,notes:r.info,memo:r.remarks,mark:r.mark,terms:r.terms,lb:r.lb||{}},r.sup||supSnap(defSup()),nm+'.xlsx');if(p)toast('엑셀 저장: '+p)}
  else await A.stmtPrint(owHTML(r))}catch(e){uiAlert('출력 실패: '+(e.message||e))}}
(function(){const st=document.createElement('style');st.textContent=OW_CSS;document.head.appendChild(st)})();
// 글자 크기: 입력칸에 포커스가 있으면 작은 A− / A+ (또는 Ctrl+Shift+, / .)로 그 칸의 글자 크기를 0.5pt씩 바꿈. 의뢰서마다 fs{칸:pt}로 저장되어 미리보기·인쇄·PDF에도 적용
let owFsEl=null,owFsBarEl=null;const owFsU=[],owFsR=[];
function owFsBar(){if(owFsBarEl)return owFsBarEl;const b=document.createElement('div');b.className='owfsb';b.innerHTML='<button type="button" data-d="-0.5">A−</button><button type="button" data-d="0.5">A+</button>';b.addEventListener('mousedown',e=>e.preventDefault());b.addEventListener('click',e=>{const t=e.target.closest('button');if(t)owFsStep(+t.dataset.d)});document.body.appendChild(b);return owFsBarEl=b}
function owFsShow(el){owFsEl=el;const b=owFsBar(),r=el.getBoundingClientRect();b.style.display='flex';const w=b.offsetWidth;b.style.left=Math.max(4,Math.min(innerWidth-w-4,r.right-w))+'px';b.style.top=Math.max(4,r.top-b.offsetHeight-2)+'px'}
function owFsHide(){if(owFsBarEl)owFsBarEl.style.display='none';owFsEl=null}
function owFsStep(d){const el=owFsEl;if(!el||!owEd||!el.isConnected)return;const k=el.dataset.fk,fs=owEd.fs||(owEd.fs={});
 const cur=fs[k]||Math.round(parseFloat(getComputedStyle(el).fontSize)*72/96*2)/2,nx=Math.min(30,Math.max(5,Math.round((cur+d)*2)/2));if(nx===cur)return;
 owFsU.push({k,prev:fs[k],val:el.value});owFsR.length=0;fs[k]=nx;el.style.fontSize=nx+'pt';if(el.classList.contains('lbi')){delete el.dataset.fs0;owFitLB(el.parentElement)}if(el.tagName==='TEXTAREA'&&!el.closest('.mk')&&!el.classList.contains('vt'))owGrow(el);owFsShow(el)}
function owFsUndo(redo){const from=redo?owFsR:owFsU,to=redo?owFsU:owFsR,a=from[from.length-1];if(!a||!owEd)return false;
 const el=[...document.querySelectorAll('#owe_wrap [data-fk]')].find(x=>x.dataset.fk===a.k);if(!redo&&el&&el.value!==a.val)return false;
 from.pop();to.push(a);const fs=owEd.fs||(owEd.fs={});if(redo)fs[a.k]=a.next;else{a.next=fs[a.k];if(a.prev==null)delete fs[a.k];else fs[a.k]=a.prev}
 if(el){el.style.fontSize=fs[a.k]?fs[a.k]+'pt':'';if(el.tagName==='TEXTAREA'&&!el.closest('.mk')&&!el.classList.contains('vt'))owGrow(el);if(owFsEl===el)owFsShow(el)}return true}
document.addEventListener('focusin',e=>{const t=e.target;if(t instanceof Element&&t.matches('#owe_wrap .ows.ed [data-fk]'))owFsShow(t)}); 
document.addEventListener('focusout',e=>{const t=e.target;if(t instanceof Element&&t.matches('#owe_wrap .ows.ed [data-fk]'))setTimeout(()=>{if(owFsEl===t&&document.activeElement!==t)owFsHide()},0)});
document.addEventListener('keydown',e=>{if(!owEd||!document.querySelector('#owe_wrap .ows.ed'))return;const k=e.key.toLowerCase();
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&!e.altKey&&(e.code==='Comma'||e.code==='Period')){if(owFsEl){e.preventDefault();e.stopImmediatePropagation();owFsStep(e.code==='Comma'?-0.5:0.5)}return}
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&(k==='z'||k==='y')){const redo=k==='y'||e.shiftKey;if(owFsUndo(redo)){e.preventDefault();e.stopImmediatePropagation()}}},true);
// 담당자·참조: 이름 1줄 + 전화번호 1줄이 되도록 칸에 넘치면 글자 크기를 줄임
function owFitMR(){document.querySelectorAll('#owe_wrap .ows td.mr, .ows td.mr').forEach(td=>{const el=td.querySelector('textarea,.nt');if(!el)return;const fk=el.dataset&&el.dataset.fk;if(fk&&owEd&&owEd.fs&&owEd.fs[fk]&&el.tagName==='TEXTAREA')return;let f=parseFloat(getComputedStyle(el).fontSize),n=0;while(el.scrollWidth>el.clientWidth+1&&f>7&&n++<20){f-=0.5;el.style.fontSize=f+'px'}})}
