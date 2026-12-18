// ===== TEST REPORT: 시험성적서 원본 PDF 자동 읽기 → 품질 기준 판정 → 원본에 기준·판정 기입해 저장 =====
// t.trp = {memo 표지 메모, res 표지 판정('합격'|'불합격'|'' 자동), sum 요약표 1쪽, st{mk:기입 글자}, jf{mk:true|false 직접 판정}}
let trpC={};// t.id → {P 읽은 결과, b64, name}
const trpB=b64=>{const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
const trpU=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const trpOpt=()=>typeof PDFOPT!=='undefined'?PDFOPT:{isEvalSupported:false};
async function trpParse(b64){return TRP.parse(await TRP.readPdf(pdfjsLib,trpB(b64),trpOpt()))}
const TRP_SCAN='스캔 이미지 PDF라 자동 읽기가 불가해요.\n글자가 들어 있는 시험기관 원본(디지털) PDF를 넣어 주세요.';
const TRP_UNREC='PDF의 글자는 읽었지만 시험결과 표(구분·시험결과 머리글)를 찾지 못했어요.\n아직 지원하지 않는 양식일 수 있어요 — 아래 품질 기준 표에 결과를 직접 입력해 주세요.';
const trpT=t=>(t.trp=t.trp||{memo:'',res:'',sum:false,st:{},jf:{}});
// 연결 기준의 무늬 탭 염색견뢰도(색상별) → 표지 색상과 맞는 색
function trpFast(q,f,color){if(!q)return null;const pats=q.patterns.filter(p=>!p.applies||!f||p.applies.split(/[,·]/).map(s=>gsN(s)).includes(gsN(f.name)));const c=gsN(String(color||'').replace(/^\([A-Z]\)\s*/,''));
 for(const p of pats){if(!p.fast.length)continue;let ci=p.fast.findIndex(x=>gsN(x.color)&&c&&(c.includes(gsN(x.color))||gsN(x.color).includes(c)));if(ci<0&&p.fast.length===1)ci=0;if(ci<0)continue;
  return QS_FAST.map((kind,i)=>({key:`F|${p.id}|${ci}|${i}`,kind,std:p.fast[ci].v[i]}))}return null}
const trpJ=(a,v)=>{if(!a||!v)return null;return qsJudge(a.fast&&!/이상|이하/.test(a.std)?a.std+' 이상':a.std,v)};
// 읽은 블록 × 연결 기준 → 줄마다 {a 기준 연결, v 결과, j 판정}
function trpRows(t,P){const q=t.qs&&qsGet(t.qs.id),f=q&&(q.fabrics.find(x=>x.id===t.qs.fab)||q.fabrics[0]),fast=trpFast(q,f,P.cover.color);
 const out=P.blocks.map(b=>({b,A:f||fast?TRP.assign(b,f?f.rows:[],qsParts,fast):b.rows.map(()=>null)}));
 if(f)out.forEach(({b,A},bi)=>{const lb=tmLb(b);
  // 이 성적서에서 사용자가 항목 이름을 고쳐 다른 줄과 합친 경우 (t.trp.lk) — 연결/해제
  const l1=tmLkGet(t,bi+'|'+tmN(lb)),l0=tmLkGet(t,tmN(lb)),l=l1!==undefined?l1:l0;
  if(l!==undefined){const r=l&&f.rows.find(x=>x.id===l);A.forEach((a,i)=>{if(r){if(!a||a.key!==r.id)A[i]={...(a&&a.key===r.id?a:{}),key:r.id,std:r.std,row:r}}else if(a&&!a.fast)A[i]=null});return}
  });
 return out}
// 결과를 기준 비교 표(t.qs.res)에 넣음. 빈 칸은 채우고, 이전에 자동으로 넣은 값(t.qs.af)이 그대로면 over=true일 때 새 값으로 갱신 — 직접 고친 칸은 건드리지 않음 (trpKept: 건너뛴 칸 수)
let trpKept=0;
function trpFill(t,P,over){trpKept=0;if(!t.qs)return 0;const res=(t.qs.res=t.qs.res||{}),af=(t.qs.af=t.qs.af||{}),G=new Map();let n=0;
 trpRows(t,P).forEach(({b,A})=>A.forEach((a,i)=>{if(!a)return;if(!G.has(a.key))G.set(a.key,[]);G.get(a.key).push({a,x:b.rows[i]})}));
 G.forEach((L,k)=>{let v;if(L.some(e=>e.a.part)){const sp=qsParts(L[0].a.row.std)||{};v=Object.keys(sp).map(p=>{const e=L.find(e=>e.a.part&&e.a.part.toUpperCase()===p);return e?`${p} ${e.x.res}`:''}).filter(Boolean).join(' / ')}
  else if(L.length===1)v=L[0].x.res;else{const ok=e=>e.x.res&&!/^[-–—]$/.test(TRP.nz(e.x.res));const avg=L.find(e=>/^평균/.test(TRP.nz(e.x.sub))&&ok(e));const std0=String(L[0].a.std||'');
   const num=L.filter(e=>ok(e)&&!isNaN(qsNum(e.x.res)));
   // 기준이 '평균'을 요구하면 평균, 아니면 가장 불리한 값(이상 → 최소, 이하 → 최대). 판정 못 하는 글자 값은 예전처럼 불합격 값 → 평균 → 첫 값
   if(avg&&!/개개/.test(std0))v=avg.x.res;else if(num.length){const lo=/이하|미만/.test(std0);v=num.map(e=>e.x.res).sort((p,q)=>(qsNum(p)-qsNum(q))*(lo?-1:1))[0]}else{const bad=L.find(e=>ok(e)&&trpJ(e.a,e.x.res)===false);v=bad?bad.x.res:avg?avg.x.res:(L.find(ok)||L[0]).x.res}}
  if(!v)return;const cur=res[k];
  if(!cur||(over&&af[k]===cur)){if(cur!==v){res[k]=v;if(t.qs.jd)delete t.qs.jd[k];n++}af[k]=v}else if(cur!==v)trpKept++});return n}
// 한눈에 보는 판정: 품질 기준 항목(연결된 줄) 단위로 합격/불합격 집계
function trpVerdict(t,P){if(P.scanned)return {k:'scan',text:'스캔 이미지 — 자동 읽기 불가'};if(!P.blocks.length)return {k:'unrec',text:'표를 인식하지 못함'};
 if(!t.qs||!qsGet(t.qs.id))return {k:'nolink',text:'기준 미연결'};
 const pl=trpPlan(t,P),G=new Map();pl.M.filter(m=>m.key).forEach(m=>{if(!G.has(m.key))G.set(m.key,[]);G.get(m.key).push(m.j)});
 const J=[...G.values()].map(a=>a.includes(false)?false:a.length&&a.every(x=>x===true)?true:null),ok=J.filter(x=>x===true).length,ng=J.filter(x=>x===false).length,un=J.length-ok-ng,extra=pl.M.filter(m=>!m.key).length;
 const ex=extra?` · 기준 없는 ${extra}줄`:'';
 if(!J.length)return {k:'nomatch',text:'기준 항목과 연결된 결과 없음',extra};
 if(ng)return {k:'ng',text:`판정: 불합격 (${ng}건)`+ex,ok,ng,un,n:J.length};
 if(!un)return {k:'ok',text:`판정: 합격 (${ok}/${J.length})`+ex,ok,ng,un,n:J.length};
 return {k:'part',text:`판정: 확인 필요 (${ok}/${J.length} 합격 · 미판정 ${un})`+ex,ok,ng,un,n:J.length}}
const trpVMsg=(v,n)=>v.k==='ng'||v.k==='ok'||v.k==='part'?`${v.text.replace('판정: ','')}${n?` · 품질 기준 ${n}칸 채움`:''}`:v.text;
// 기입 위치·글자·판정
function trpPlan(t,P){const T=trpT(t),M=[],jd=(t.qs&&t.qs.jd)||{};
 trpRows(t,P).forEach(({b,A},bi)=>{const R=b.rows.map((x,i)=>{const a=A[i],mk=`${b.page}:${Math.round(x.y)}${x.cx?':'+x.cx:''}`,j0=a?(a.part&&(a.key+'@'+String(a.part).toUpperCase()) in jd?jd[a.key+'@'+String(a.part).toUpperCase()]:a.key in jd?jd[a.key]:trpJ(a,x.res)):null;return {mk,x,a,j:j0,txt:a?(j0===true&&!a.part&&gsN(a.std)===gsN(x.res)&&!/^[\d.\s]+$/.test(x.res)?'✓':TRP.fmt(a.std,j0,a.fast)):''}});
  // 세부 줄로 나누는 항목(세탁견뢰도 세부 항목 · 내수도 등 여러 번 측정): 줄마다 기준을 기입하고 세부별 기준으로 판정
  if(typeof tmSplitKind==='function'){const G0=new Map();R.forEach(r=>{if(r.a&&!r.a.fast&&!r.a.part){if(!G0.has(r.a.key))G0.set(r.a.key,[]);G0.get(r.a.key).push(r)}});
   G0.forEach(g=>{const kind=tmSplitKind(g.map(r=>({sub:r.x.sub||'',dir:tmDir(r.x.sub)})));if(!kind)return;
    g.forEach(r=>{const std=tmSubStdOf(r.a.std,r.x.sub,kind),j0=r.a.key in jd?jd[r.a.key]:trpJ({...r.a,std},r.x.res);r.sp=1;r.j=j0;r.txt=TRP.fmt(std,j0,r.a.fast)})})}
  const lb=String(b.item||'').replace(/\(.*?\)/g,'').replace(/\s+/g,' ').trim()||b.title;let G;
  // 기입 묶음: 이어진 줄 중 같은 기준 항목(key)·같은 방향(part)·같은 기입 글자끼리 한 번만 기입 — 제시/침지후 같은 묶음은 각자 자기 줄들 옆에
  const gkOf=r=>r.a?r.a.key+'|'+(r.a.part||'')+'|'+r.txt:'';
  const chunks=[];R.forEach(r=>{const c=chunks[chunks.length-1];if(c&&!b.mx&&r.a&&r.txt&&!r.a.part&&!r.sp&&gkOf(c[0])===gkOf(r))c.push(r);else chunks.push([r])});
  G=[];chunks.forEach(C=>{if(C.length>1){const avg=C.find(r=>/^평균/.test(TRP.nz(r.x.sub)));let y;if(avg)y=avg.x.y;else{const n=C.length;y=n%2?C[(n-1)/2].x.y:(C[n/2-1].x.y+C[n/2].x.y)/2}
    const mk=`${b.page}:${Math.round(avg?avg.x.y:C[0].x.y)}`;G.push({mk,y,auto:C[0].txt,j:C.some(r=>r.j===false)?false:C.every(r=>r.j===true)?true:null,label:lb,sub:avg?'평균':'전체',res:avg?avg.x.res:C.map(r=>r.x.res).join(' / '),key:C[0].a.key,y0:C[0].x.y,y1:C[C.length-1].x.y})}
   else{const r=C[0];G.push({mk:r.mk,y:r.x.y,auto:r.txt,j:r.j,label:lb,sub:r.x.sub,res:r.x.res,key:r.a&&r.a.key,sx:r.x.sx,sw:r.x.sw,y0:r.x.y,y1:r.x.y})}});
  G.forEach(g=>{const nm=tmNmOf(t,bi,lb);if(nm)g.label=nm;const st=T.st[g.mk];if(st==null&&!g.key&&!g.auto){const ps=t.trp&&t.trp.ps,v=ps&&(ps[bi+'|'+tmN(lb)]??ps[tmN(lb)]);if(v)g.auto=v}const txt=st!=null?st:g.auto,j=g.mk in T.jf?T.jf[g.mk]:g.j;M.push({...g,bi,page:b.page,x:g.sx!=null?g.sx:b.stdCx,w:g.sw!=null?g.sw:b.stdW,l:g.sx!=null?g.sx-14:(b.colL!=null?b.colL:b.stdL),r:g.sx!=null?g.sx+14:(b.colR!=null?b.colR:(b.pw||595)-24),text:txt,fail:j===false,j,check:txt==='✓'})})});
 const ng=M.filter(m=>m.j===false),filled=M.filter(m=>m.text),auto=ng.length?'불합격':filled.length&&filled.every(m=>m.j===true)?'합격':'';
 const res=T.res||auto,fl=[...new Set(ng.map(m=>m.label+(m.sub&&!/회$|평균/.test(m.sub)&&M.filter(x=>x.bi===m.bi).length>1?`(${m.sub})`:'')))];
 const pg=P.pages[0]||{w:595,h:842},cv=P.cover,my=cv.tblLow&&cv.boxTop&&cv.tblLow>cv.boxTop?(cv.tblLow+cv.boxTop)/2+12:pg.h-435;
 return {M,auto,res,fl,cover:{page:0,result:res,rx:pg.w-65,ry:pg.h-60,memo:T.memo,sum:res==='불합격'?(fl.length?fl.join(', ')+' 불합격':'불합격'):res==='합격'?'합격':'',fail:res==='불합격',mx:pg.w/2,my},
  marks:M.filter(m=>m.text).map(m=>({page:m.page,x:m.x,y:m.y,w:m.w,text:m.text,fail:m.fail,check:m.check}))}}
// ---- 열기 · 읽기 ----
async function trpLoadFile(t){const f=wfFiles.find(x=>x.kind==='tr'&&x.orderId===t.id&&/\.pdf$/i.test(x.name));if(!f||!A.attRead)return null;const b64=await A.attRead('wf',f.path);return b64?{b64,name:f.name}:null}
function trpLink(t,P){if(!t.qs){const g=trCmpGuess(t)||trCmpGuess({name:P.cover.name||''});if(g)t.qs=g}}
// 패널: [PDF 자동 읽기] (over=true: 결과 다시 채움)
async function trpRead(id,over=true){const t=trs.find(x=>x.id===id);if(!t)return;let r=await trpLoadFile(t);
 if(!r){if(!A.trpPick)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');const p=await A.trpPick();if(!p)return;r={b64:p.b64,name:p.name};const P=await trpParse(p.b64);if(P.scanned)return uiAlert(TRP_SCAN);await wfAdd(t.id,[p.path],'tr');trpC[t.id]={P,...r}}
 else{let P;try{P=await trpParse(r.b64)}catch(e){return uiAlert('PDF를 읽지 못했어요: '+e.message)}if(P.scanned){trpC[t.id]={P,...r};trCmpRender();return over?uiAlert(TRP_SCAN):0}trpC[t.id]={P,...r}}
 const P=trpC[t.id].P;trpLink(t,P);const n=trpFill(t,P,over);if(over||n){t.updated=now();save()}trCmpRender();
 if(over){if(!P.blocks.length)return uiAlert(TRP_UNREC);toast(`PDF ${P.blocks.length}개 항목 읽음 · ${trpVMsg(trpVerdict(t,P),n)}${trpKept?` · 직접 고친 ${trpKept}칸은 그대로 둠`:''}`)}}
// 목록: [PDF 불러오기] — 새 성적서(같은 접수번호면 그 행)로 등록 + 기준 비교 열기
async function trpImport(){if(!A.trpPick)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');const p=await A.trpPick();if(!p)return;let P;
 try{P=await trpParse(p.b64)}catch(e){return uiAlert('PDF를 읽지 못했어요: '+e.message)}if(P.scanned)return uiAlert(TRP_SCAN);
 const c=P.cover,nm=String(c.name||'').replace(/^\([A-Z]\)\s*/,'').trim();let t=c.no&&trs.find(x=>trNoKey(x.no)===trNoKey(c.no));
 const labs=[...new Set(trs.map(x=>x.lab).filter(Boolean))],lab=labs.find(l=>gsN(c.text).includes(gsN(l)))||'';
 if(!t){t=normTr({name:nm||c.no||'시험성적서',lab,no:c.no||'',recv:c.recv||'',done:c.done||'',result:'',updated:now()});trs.push(t)}
 else{if(!t.recv&&c.recv)t.recv=c.recv;if(!t.done&&c.done)t.done=c.done;if(!t.name&&nm)t.name=nm}
 if(!wfFiles.some(f=>f.kind==='tr'&&f.orderId===t.id&&f.name===p.name))await wfAdd(t.id,[p.path],'tr');
 trpC[t.id]={P,b64:p.b64,name:p.name};trpLink(t,P);const n=trpFill(t,P,true);trpApplyRes(t,P);t.updated=now();save();trCmpId=t.id;render();trCmpRender();
 if(!P.blocks.length)return uiAlert(TRP_UNREC);toast(`${t.no||t.name} · ${P.blocks.length}개 항목 읽음 · ${trpVMsg(trpVerdict(t,P),n)}${trpKept?` · 직접 고친 ${trpKept}칸은 그대로 둠`:''}`)}
function trpApplyRes(t,P){const pl=trpPlan(t,P);if(pl.res){t.result=pl.res;t.fail=pl.res==='불합격'?pl.fl.join(', '):''}}
// ---- 패널 UI ----
function trpHTML(t){const C=trpC[t.id],has=wfFiles.some(f=>f.kind==='tr'&&f.orderId===t.id&&/\.pdf$/i.test(f.name));
 if(!C){if(has&&!trpBusy[t.id]){trpBusy[t.id]=1;setTimeout(()=>trpRead(t.id,false).catch(()=>{}).finally(()=>delete trpBusy[t.id]),0)}
  return `<div class="trp"><div class="qsbar"><b>성적서 PDF</b><button onclick="trpRead('${t.id}')">PDF 자동 읽기</button></div></div>`}
 if(C.P.scanned)return `<div class="trp"><div class="qsbar"><b>성적서 PDF</b><span class="trpv scan">스캔 이미지 PDF라 자동 읽기가 불가해요</span><button onclick="trpRead('${t.id}')">다른 PDF</button></div><div class="trph">글자가 들어 있는 시험기관 원본(디지털) PDF를 넣으면 품질 기준 표가 자동으로 채워지고 합격/불합격이 판정돼요.</div></div>`;
 const T=trpT(t),pl=trpPlan(t,C.P),v=trpVerdict(t,C.P),ox=j=>j===true?'<span class="cmpo">O</span>':j===false?'<span class="cmpx">X</span>':'<small class="muted">-</small>';
 const rows=pl.M.map((m,i)=>{const pv=i>0&&pl.M[i-1].bi===m.bi;return `<tr class="${m.j===false?'x':''}"><td class="l">${pv?'':esc(m.label)}</td><td class="l">${esc(m.sub||'')}</td><td>${esc(m.res)}</td><td><input data-mk="${esc(m.mk)}" value="${esc(m.text)}" oninput="trpSt(this)"></td><td style="cursor:pointer" title="판정 바꾸기" onclick="trpJf('${t.id}','${esc(m.mk)}')">${ox(m.j)}${m.mk in T.jf?'<sup class="jdm">•</sup>':''}</td></tr>`}).join('');
 return `<div class="trp"><div class="qsbar"><b>성적서 PDF</b><small class="muted">${esc(C.name||'')}</small><span style="flex:1"></span><button onclick="trpRead('${t.id}')">다시 읽기</button></div>
</div>`}
// 기준 기입 PDF 저장 쪽 도구 (표지 메모 · 표지 판정 · 요약표 · 저장) — 통합 표 아래에 표시
function trpFoot(t){const C=trpC[t.id];if(!C||C.P.scanned||!C.P.blocks||!C.P.blocks.length)return '';const T=trpT(t),pl=trpPlan(t,C.P);
 return ` <div class="trpo"><input id="trp_memo" placeholder="표지 메모" value="${esc(T.memo)}" oninput="trpMemo(this)"><select id="trp_res" onchange="trpRes(this)"><option value="">자동${pl.auto?' ('+pl.auto+')':''}</option><option${T.res==='합격'?' selected':''}>합격</option><option${T.res==='불합격'?' selected':''}>불합격</option></select><label><input type="checkbox" id="trp_sum"${T.sum?' checked':''} onchange="trpT(trs.find(x=>x.id==='${t.id}')).sum=this.checked;save()">요약표 1쪽</label></div>
 <div class="trpo"><button class="p" onclick="trpPreview('${t.id}')">미리보기</button><button class="p" onclick="trpSave('${t.id}')">기준 기입 PDF 저장</button></div>`}
const trpBusy={};
function trpCur(){return trs.find(x=>x.id===trCmpId)}
function trpSt(inp){const t=trpCur();if(!t)return;const T=trpT(t),C=trpC[t.id],mk=inp.dataset.mk,m=C&&trpPlan({...t,trp:{...T,st:{}}},C.P).M.find(x=>x.mk===mk);if(m&&inp.value===m.auto)delete T.st[mk];else T.st[mk]=inp.value;save()}
function trpJf(id,mk){const t=trs.find(x=>x.id===id);if(!t)return;const T=trpT(t),c=mk in T.jf?T.jf[mk]:undefined;if(c===undefined)T.jf[mk]=true;else if(c===true)T.jf[mk]=false;else delete T.jf[mk];save();trCmpRender()}
function trpMemo(inp){const t=trpCur();if(!t)return;trpT(t).memo=inp.value;save()}
function trpRes(sel){const t=trpCur();if(!t)return;trpT(t).res=sel.value;save()}
// 요약표 1쪽 (HTML → PDF)
function trpSumHTML(t,pl,P){const c=P.cover,q=t.qs&&qsGet(t.qs.id),f=q&&(q.fabrics.find(x=>x.id===t.qs.fab)||q.fabrics[0]);
 return `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:14mm}body{font-family:'Malgun Gothic','맑은 고딕',sans-serif;font-size:11px;color:#111}h1{font-size:18px;margin:0 0 8px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 6px}th{background:#eef1f5}.r{color:#c0392b;font-weight:bold}.o{color:#1e4fa0;font-weight:bold}.res{float:right;font-size:18px;border:2px solid;padding:2px 10px}</style></head><body>
 <h1>시험성적서 기준 비교 <span class="res ${pl.res==='불합격'?'r':'o'}">${esc(pl.res||'-')}</span></h1>
 <table style="margin-bottom:10px"><tr><th style="width:90px">접수번호</th><td>${esc(c.no||t.no)}</td><th style="width:90px">시료명</th><td>${esc(c.name||t.name)}</td></tr><tr><th>접수일</th><td>${esc(c.recv||t.recv)}</td><th>발행일</th><td>${esc(c.done||t.done)}</td></tr><tr><th>색상</th><td>${esc(c.color||'')}</td><th>품질 기준</th><td>${esc(q?q.name+(f?' / '+f.name:''):'')}</td></tr>${pl.cover.memo?`<tr><th>메모</th><td colspan="3">${esc(pl.cover.memo)}</td></tr>`:''}</table>
 <table><thead><tr><th>항목</th><th>구분</th><th>시험결과</th><th>기준</th><th style="width:40px">판정</th></tr></thead><tbody>${pl.M.map(m=>`<tr><td>${esc(m.label)}</td><td>${esc(m.sub||'')}</td><td>${esc(m.res)}</td><td>${esc(m.text)}</td><td style="text-align:center" class="${m.j===false?'r':'o'}">${m.j===true?'O':m.j===false?'X':'-'}</td></tr>`).join('')}</tbody></table>
 ${pl.fl.length?`<p class="r">불합격: ${esc(pl.fl.join(', '))}</p>`:''}</body></html>`}
async function trpSave(id){const t=trs.find(x=>x.id===id),C=t&&trpC[id];if(!C||C.P.scanned)return;if(!A.trpStamp)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');
 const pl=trpPlan(t,C.P),plan={cover:pl.cover,marks:pl.marks},front=trpT(t).sum?trpSumHTML(t,pl,C.P):null;let out;
 try{out=await A.trpStamp(C.b64,plan,{front})}catch(e){return uiAlert('PDF를 만들지 못했어요: '+(e.message||e))}
 const nm=(C.name||'시험성적서.pdf').replace(/\.pdf$/i,'')+'_기준.pdf',p=await A.trpSaveAs(out,nm);if(!p)return;
 if(pl.res){t.result=pl.res;t.fail=pl.res==='불합격'?pl.fl.join(', '):''}t.updated=now();save();render();trCmpRender();toast('저장했어요')}

// 미리보기: 저장될 PDF와 똑같이 기준을 기입한 결과를 창으로 보여 줌 (저장 안 함)
async function trpPreview(id){const t=trs.find(x=>x.id===id),C=t&&trpC[id];if(!C||C.P.scanned)return;if(!A.trpStamp)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');
 const pl=trpPlan(t,C.P),front=trpT(t).sum?trpSumHTML(t,pl,C.P):null;let out;
 try{out=await A.trpStamp(C.b64,{cover:pl.cover,marks:pl.marks},{front})}catch(e){return uiAlert('PDF를 만들지 못했어요: '+(e.message||e))}
 let d=document.getElementById('trpvw');if(!d){d=document.createElement('dialog');d.id='trpvw';d.className='trpvw';document.body.appendChild(d)}
 d.innerHTML='<div class="dh"><span>미리보기</span><button data-back onclick="this.closest(&quot;dialog&quot;).close()">✕</button></div><div class="pvb" id="trpvwb"></div>';
 if(!d.open)d.showModal();
 d.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();d.close()}};
 try{const doc=await pdfjsLib.getDocument({...trpOpt(),data:trpB(out)}).promise,box=document.getElementById('trpvwb'),W=Math.max(300,box.clientWidth-24);
  for(let n=1;n<=doc.numPages;n++){const pg=await doc.getPage(n),v1=pg.getViewport({scale:1}),sc=W/v1.width,vp=pg.getViewport({scale:sc*(window.devicePixelRatio||1)});
   const cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;cv.style.width=Math.round(v1.width*sc)+'px';box.appendChild(cv);await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise}
  doc.destroy()}catch(e){uiAlert('미리보기를 만들지 못했어요: '+(e.message||e))}}
