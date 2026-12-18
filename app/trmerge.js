// ===== TEST REPORT 기준 비교: 성적서 PDF(기준 기입) 표 + 품질 기준 판정 표 → 하나의 표 =====
// 항목 이름: 품질 기준 이름으로 표시. 같은 시험의 다른 이름(별칭)은 trpcore.js TR_ALIAS 한 곳에서 관리.
// 경사/위사(건/습)는 항상 줄을 나눔. 저장은 기존처럼 한 칸에 "경 x / 위 y" (호환) — 방향별 직접 판정만 t.qs.jd['행id@경']
const tmN=s=>String(s||'').toLowerCase().replace(/\s+/g,'');
const tmAlias=(a,b)=>typeof TRP!=='undefined'&&TRP.aliasSame?TRP.aliasSame(a,b):false;
const tmAlU=(a,b)=>typeof TRP!=='undefined'&&TRP.aliasUser?TRP.aliasUser(a,b):false;
const TM_DIR={경:'경사방향',위:'위사방향',건:'건조',습:'습윤'};
const tmDir=s=>{const k=typeof TRP!=='undefined'&&TRP.dk?TRP.dk(s):'';return TM_DIR[k]?k:''};
const tmDivLbl=d=>{const k=tmDir(d);return k&&/^(경사?|위사?)\s*(방향)?$/.test(String(d||'').trim())?TM_DIR[k]:(d&&d!=='-'?d:'')};
// "경 1700 / 위 1400" 또는 한쪽만 "경 1700"
const tmPV=v=>{const sp=qsParts(v);if(sp)return sp;const s=String(v||'').trim(),m=s.match(QS_PT);return m?{[qsPK(m[1])]:s.slice(m[0].length).trim()}:null};
const tmJoin=(ps,o)=>ps.map(p=>o[p]?p+' '+o[p]:'').filter(Boolean).join(' / ');
// 기준 한 줄 판정 (등급 숫자만 = 이상)
const tmJ1=(std,v)=>{if(!v)return null;std=String(std||'').trim();return /^(-?\d+(?:\.\d+)?)(\s*[-~]\s*\d+(?:\.\d+)?)?$/.test(std)||/급/.test(std)&&!/이상|이하/.test(std)?qsJudge1(std.replace(/급/g,'').trim()+' 이상',v):qsJudge1(std,v)};
// 읽은 PDF 줄: {bi,label,sub,res,key,dir,mk,text,j,fast}
function tmPdf(t){const C=typeof trpC!=='undefined'?trpC[t.id]:null;if(!C||!C.P||C.P.scanned||!C.P.blocks||!C.P.blocks.length)return {C,L:[]};
 const T=trpT(t),pl=trpPlan(t,C.P),jd=(t.qs&&t.qs.jd)||{},L=[];
 trpRows(t,C.P).forEach(({b,A},bi)=>{const lb=String(b.item||'').replace(/\(.*?\)/g,'').replace(/\s+/g,' ').trim()||b.title;
  b.rows.forEach((x,i)=>{const a=A[i],mk=b.page+':'+Math.round(x.y)+(x.cx?':'+x.cx:'');
   const m=pl.M.find(m=>m.bi===bi&&m.mk===mk)||pl.M.find(m=>m.bi===bi&&m.sub===x.sub&&m.res===x.res)||pl.M.find(m=>m.bi===bi&&m.y0!=null&&x.y<=m.y0+0.5&&x.y>=m.y1-0.5)||pl.M.find(m=>m.bi===bi&&(!a||!m.key||m.key===a.key))||pl.M.find(m=>m.bi===bi);
   const ap=a&&a.part?String(a.part).toUpperCase():'';
   const dir=(TM_DIR[ap]?ap:'')||tmDir(x.sub);
   const j0=a?(a.key in jd?jd[a.key]:trpJ(a,x.res)):null;
   L.push({bi,label:lb,sub:x.sub||'',res:x.res||'',key:a?a.key:'',dir,mk:m?m.mk:mk,text:m?m.text:'',j:m?(m.mk in T.jf?T.jf[m.mk]:j0):j0,fast:!!(a&&a.fast),std:a?a.std:'',used:0,grp:a&&a.grp||'',ali:!!(a&&a.row&&!tmN(lb).includes(tmN(a.row.item).replace(/\(.*?\)/g,''))&&tmAlias(a.row.item,lb)&&!tmAlU(a.row.item,lb))})})});
 return {C,L,pl}}
const tmMarks=ls=>{const o=[],s=new Set();ls.forEach(l=>{if(l.mk&&!s.has(l.mk)){s.add(l.mk);o.push(l)}});return o};
const tmPdfRes=ls=>{const v=[...new Set(ls.map(l=>l.res).filter(x=>x&&!/^[-–—]$/.test(String(x).trim())))];return v.join(' / ')};
const tmMine=(r,L)=>L.filter(l=>!l.used&&(l.key===r.id||(!l.key&&!l.fast&&(tmN(l.label)===tmN(r.item)||tmAlias(l.label,r.item)))));
// 방향별로 나눌지: 기준이 "경 … / 위 …", 저장 결과가 "경 x / 위 y", 또는 PDF에 경사·위사가 따로 있을 때
function tmDirs(r,stored,mine){const sp=qsParts(r.std),pv=tmPV(stored),pd=[...new Set(mine.map(l=>l.dir).filter(Boolean))];
 if(sp)return Object.keys(sp);if(pv&&Object.keys(pv).length>1)return Object.keys(pv);if(pd.length>1)return pd;return null}
// 세부 줄로 나눌 종류: 'meas' 여러 번 측정(1~N회·평균, 제시상태(1)…) · 'sub' 세부 항목(세탁견뢰도 변퇴색·오염 …) · '' 나누지 않음
const tmAvg=s=>/^평균/.test(tmN(s));
const tmMeas=s=>{const n=tmN(s);return tmAvg(n)||/^\(?\d+\)?(회|회차|번째)?$/.test(n)||/^(제시상태|원상태|초기)\(?\d+\)?$/.test(n)};
function tmSplitKind(mine){if(mine.length<2||mine.some(l=>l.dir))return '';
 const ss=mine.map(l=>tmN(l.sub));if(ss.some(x=>!x||x==='-'||/^\([a-z]\)$/.test(x)))return '';
 if(new Set(ss).size<2)return '';
 if(ss.every(tmMeas))return ss.some(tmAvg)||ss.filter(x=>/\d/.test(x)).length>=2?'meas':'';
 if(ss.some(tmMeas))return '';
 return 'sub'}
const tmSK=(r,l)=>r.id+'@s:'+tmN(l.sub);
// 기준이 "변퇴색 4급 이상, 오염 3급 이상" · "평균 100 이상, 개개값 90 이상"처럼 세부별로 나뉜 경우 그 세부 줄의 기준
function tmSubStdOf(std,sub,kind){std=String(std||'').trim();
 const P=std.split(/\s*(?:[,，](?!\d{3}(?!\d))|[;·]|\/)\s*/).filter(Boolean);if(P.length<2)return std;
 const n=tmN(sub).replace(/[()]/g,''),strip=(p,re)=>p.replace(re,'').trim()||p;
 if(kind==='meas'){const avg=P.find(p=>/평균/.test(p)),ind=P.find(p=>/개개|개별|각각|최저|최소/.test(p));
  if(tmAvg(n))return avg?strip(avg,/^.*?평균값?\s*[:：]?\s*/):std;
  if(!avg&&!ind&&P.some(p=>/[가-힣]/.test(p)))return std;
  return ind?strip(ind,/^.*?(개개값?|개별값?|각각|최저|최소)\s*[:：]?\s*/):std}
 const hit=P.find(p=>{const m=tmN(p).match(/^(변퇴색|변퇴|오염도?)/);if(!m)return false;
  if(/^변퇴/.test(m[1]))return /^변퇴/.test(n);
  const rest=tmN(p).replace(/^오염도?/,'').replace(/\d.*$/,'');return /^오염/.test(n)&&(!rest||n.includes(rest))});
 if(hit)return strip(hit,/^\s*(변퇴색|변퇴|오염도?)\s*(\([^)]*\)\s*)?([가-힣]+\s+)?(?=[\d±])/);
 const h2=P.find(p=>n&&tmN(p).startsWith(n));return h2?h2.replace(/^\s*\S+\s*/,'').trim()||std:std}
function tmRows(t){const q=t.qs&&t.qs.id&&qsGet(t.qs.id),f=q&&(q.fabrics.find(x=>x.id===t.qs.fab)||q.fabrics[0]),Q=t.qs||{},res=Q.res||{},jd=Q.jd||{},rm=Q.rm||{};
 const {C,L}=tmPdf(t),out=[],linked=!!q;
 if(f)f.rows.forEach(r=>{
  const mine=tmMine(r,L);mine.forEach(l=>l.used=1);
  const S=trSubs(t,r),dirs=tmDirs(r,res[r.id],mine);
  if(dirs){const sp=qsParts(r.std),pv=tmPV(res[r.id]);
   dirs.forEach(p=>{const ls=mine.filter(l=>l.dir===p),jk=r.id+'@'+p,std=sp&&sp[p]!=null?sp[p]:r.std;
    let v=pv&&pv[p]!=null?pv[p]:'';
    if(!v&&!pv&&res[r.id]&&ls.length&&tmN(res[r.id])===tmN(tmPdfRes(ls)))v=res[r.id];
    if(!v&&!res[r.id]&&ls.length)v=tmPdfRes(ls);
    if(!v&&!pv&&ls.length)v=tmPdfRes(ls);
    const j=jk in jd?jd[jk]:tmJ1(std,v);
    out.push({item:r.item,div:[r.div&&r.div!=='-'&&!tmDir(r.div)?r.div:'',TM_DIR[p]||p].filter(Boolean).join(' · '),pdf:tmPdfRes(ls),std,unit:r.unit,val:v,k:r.id,p,edit:1,jk,manual:jk in jd,marks:tmMarks(ls),j,memo:jk,memoV:rm[jk]||'',method:r.method})});
   mine.filter(l=>!l.dir).forEach(l=>{l.used=0});
   return}
  const kind=!S.length?tmSplitKind(mine):'';
  if(kind){const seen={};
   mine.forEach(l=>{const sk=tmSK(r,l);seen[sk]=(seen[sk]||0)+1;const k=seen[sk]>1?sk+'#'+seen[sk]:sk,std=tmSubStdOf(r.std,l.sub,kind);
    const v=res[k]||(l.res&&!/^[-–—]$/.test(String(l.res).trim())?l.res:'');
    const j=k in jd?jd[k]:tmJ1(std,v);
    out.push({item:r.item,div:[r.div&&r.div!=='-'?r.div:'',String(l.sub||'').trim()].filter(Boolean).join(' · '),pdf:l.res,std,unit:r.unit,val:v,k,edit:1,jk:k,manual:k in jd,marks:tmMarks([l]),j,memo:k,memoV:rm[k]||'',method:r.method,sp:1})});
   return}
  if(!S.length||res[r.id]||r.id in jd){let v=res[r.id]||'',j=trJ(t,r);
   // 방향 없는 항목: 저장된 결과가 없으면(품질 기준 수정·재연결로 행 id가 바뀐 경우 등) PDF 결과를 보여 주고 그 값으로 판정
   if(!v&&!(r.id in jd)&&mine.length){const pv=tmPdfRes(mine);if(pv){v=pv;j=qsJudge(r.std,v)}}
   out.push({item:r.item,div:tmDivLbl(r.div),pdf:tmPdfRes(mine),std:r.std,unit:r.unit,val:v,k:r.id,edit:1,jk:r.id,manual:r.id in jd,marks:tmMarks(mine),j,memo:r.id,memoV:rm[r.id]||'',method:r.method})}
  S.forEach(x=>{const sj=trJS(t,r,x),ss=trSubStd(r,x),d=tmDir(x.part)||tmDir(x.label),ls=d?mine.filter(l=>l.dir===d):[];
   out.push({item:r.item,div:d?TM_DIR[d]:x.label,pdf:tmPdfRes(ls),std:ss,unit:r.unit,val:res[x.k]||'',k:x.k,edit:1,jk:x.k,manual:x.k in jd,marks:tmMarks(ls),j:sj,memo:x.k,memoV:rm[x.k]||'',method:'',sub:1})})});
 // 염색견뢰도(무늬 탭)에 연결된 PDF 줄 — 기준 기입 칸을 위해 표시
 const FG=new Map();L.filter(l=>!l.used&&l.fast).forEach(l=>{l.used=1;if(!FG.has(l.key))FG.set(l.key,[]);FG.get(l.key).push(l)});
 FG.forEach((ls,key)=>{const l=ls[0],a=key.split('|'),p=q&&q.patterns.find(x=>x.id===a[1]),c=p&&p.fast[+a[2]],nm=String(QS_FAST[+a[3]]||'').replace(' ','')+(c&&p.fast.length>1?' ('+c.color+')':'');
  const std=l.std?(/이상|이하/.test(l.std)?l.std:l.std+' 이상'):'';
  out.push({item:c?nm:l.label,div:[...new Set(ls.map(x=>x.sub).filter(Boolean))].join(' · '),pdf:tmPdfRes(ls),std,unit:'급',val:res[key]||'',k:key,edit:linked,jk:key,manual:key in jd,marks:tmMarks(ls),j:key in jd?jd[key]:(res[key]&&std?qsJudge(std,res[key]):l.j),memo:key,memoV:rm[key]||'',method:''})});
 // 기준에 없는 PDF 줄: 같은 항목·같은 구분끼리 한 줄
 const G=new Map();L.filter(l=>!l.used).forEach(l=>{const g=l.bi+'|'+l.sub;if(!G.has(g))G.set(g,[]);G.get(g).push(l)});
 G.forEach(ls=>{const l=ls[0],J=ls.map(x=>x.j),pk=tmPk(l),T=t.trp||{},mk=tmMarks(ls),ps=(T.ps||{})[pk.slice(2)]??(T.ps||{})[tmN(l.label)];
  out.push({item:l.label,div:l.dir?TM_DIR[l.dir]:l.sub,pdf:tmPdfRes(ls),std:'',unit:'',val:(T.px||{})[pk.slice(2)]??tmPdfRes(ls),edit:0,marks:mk,j:J.includes(false)?false:J.length&&J.every(x=>x===true)?true:null,pdfOnly:1,pk,bi:l.bi,lb:l.label,pst:mk.length?'':(ps||'')})});
 out.forEach(r=>{const T=t.trp||{},nk=r.pdfOnly?r.pk:'r:'+r.k+(r.p?'@'+r.p:'');r.nk=nk;r.dk=r.pdfOnly?r.pk:'r:'+r.k+(r.p?'@'+r.p:'');
  const ni=(T.nm||{})[nk]??(r.p?(T.nm||{})['r:'+r.k]:undefined);if(ni)r.item=ni;const dv=(T.dv||{})[r.dk];if(dv!=null)r.div=dv;
  if(r.pdfOnly){r.jid='X|'+r.pk;return}const why=[];
  const ls=r.sp?L.filter(l=>r.marks.some(m=>m.mk===l.mk)&&tmN(l.res)===tmN(r.pdf)):L.filter(l=>r.k&&(l.key===r.k)&&(!r.p||l.dir===r.p));
  if(ls.some(l=>l.ali))why.push('이름이 달라 비슷한 항목으로 연결');
  const vals=[...new Set(ls.filter(l=>!/^평균/.test(tmN(l.sub))).map(l=>tmN(l.res)).filter(v=>v&&!/^[-–—]$/.test(v)))];
  if(vals.length>1&&!r.p)why.push('결과 값이 여러 개');
  if(r.std&&!r.val&&!r.pdf)why.push('기준은 있는데 결과 없음');
  if(r.val&&r.pdf&&!r.p&&tmN(r.val)!==tmN(r.pdf)&&!vals.includes(tmN(r.val))&&vals.length)why.push('결과와 시험결과가 다름');
  r.unc=why.join(' · ')});
 return {rows:out,C,q,f}}
function tmHTML(t){const {rows,q}=tmRows(t);
 const L=rows.filter(r=>!r.pdfOnly),ok=L.filter(r=>r.j===true).length,ng=L.filter(r=>r.j===false).length,pend=L.length-ok-ng;
 const sum=L.length?'총 '+L.length+'항목 · 합격 '+ok+' · 불합격 '+ng+(pend?' · 미입력 '+pend:'')+(ng?' → 불합격':pend?'':' → 합격'):'';
 const ox=j=>j===true?'<span class="cmpo">O</span>':j===false?'<span class="cmpx">X</span>':'';
 const ta=(attrs,v,tip)=>'<textarea rows="1" class="tmt" '+attrs+(tip?' title="'+esc(tip)+'"':'')+'>'+esc(v)+'</textarea>';
 const nm=(cls,key,v,fn)=>'<textarea rows="1" class="tmt '+cls+'" data-nk="'+esc(key)+'" onchange="'+fn+'(this)" oninput="tmGrow(this)">'+esc(v)+'</textarea>';
 let prev=null;
 const body=rows.map(r=>{const same=r.item===prev;prev=r.item;
  const resC=r.edit?ta('data-k="'+esc(r.k)+'"'+(r.p?' data-p="'+r.p+'"':'')+' oninput="trCmpIn(this);tmGrow(this)"','',r.pdf).replace('></textarea>','>'+esc(r.val)+'</textarea>')
   :r.pdfOnly?ta('data-pk="'+esc(r.pk)+'" oninput="tmPx(this);tmGrow(this)"',r.val,''):'';
  const mk=r.marks.map(m=>ta('data-mk="'+esc(m.mk)+'" oninput="trpSt(this);tmGrow(this)"',m.text,r.std||'')).join('')
   ||(r.pdfOnly?ta('data-ps="'+esc(r.pk)+'" oninput="tmPs(this);tmGrow(this)"',r.pst||'',''):'')
   // 성적서에 결과가 없는 품질 기준 줄: 기준 칸에 품질 기준 값을 보여 줌
   ||(!r.pdfOnly&&r.std&&String(r.std).trim()!=='-'&&typeof TRP!=='undefined'&&TRP.fmt?'<textarea rows="1" class="tmt" readonly>'+esc(TRP.fmt(r.std,r.j,false)||r.std)+'</textarea>':'');
  const canJ=r.edit||r.marks.length;
  return '<tr class="'+(r.j===false?'x':'')+(r.sub?' sub':'')+(r.unc?' tmu':'')+'"'+(r.unc?' title="'+esc(r.unc)+'"':'')+'>'+'<td class="l">'+nm('tmn',r.nk,r.item,'tmName')+'</td><td class="l">'+nm('tmd',r.dk,r.div||'','tmDiv')+'</td>'+
   '<td>'+resC+'</td><td class="tmmk">'+mk+'</td><td>'+esc(r.unit||'')+'</td>'+
   '<td data-j="'+esc(r.jk||'')+'"'+(canJ?' style="cursor:pointer" onclick="tmJ(this)" data-jk="'+esc(r.jk&&r.edit?r.jk:'')+'" data-mks="'+esc(r.marks.map(m=>m.mk).join('|'))+'"':'')+'>'+ox(r.j)+(r.manual?'<sup class="jdm">•</sup>':'')+'</td>'+
   '<td>'+(r.edit&&r.memo?'<input data-m="'+esc(r.memo)+'" value="'+esc(r.memoV)+'" oninput="trCmpMemo(this)">':'')+'</td><td class="l">'+(same?'':esc(r.method||''))+'</td></tr>'}).join('');
 setTimeout(tmGrowAll,0);
 return (typeof trpHTML==='function'?trpHTML(t):'')+(sum?'<div class="cmpsum '+(ng?'ng':!pend?'ok':'')+'" id="tc_sum">'+sum+'</div>':'')+
 '<div class="cmpwrap"><table class="qst cmpt trmg" data-rz="tr_mg2"><colgroup><col style="width:100px"><col style="width:90px"><col style="width:150px"><col style="width:190px"><col style="width:56px"><col style="width:42px"><col style="width:100px"><col style="width:110px"></colgroup>'+
 '<thead><tr><th>항목</th><th>구분</th><th>결과</th><th>기준</th><th>단위</th><th>판정</th><th>비고</th><th>시험방법</th></tr></thead><tbody>'+(body||'<tr><td colspan="8">'+(q?'시험항목이 없어요':'연결된 품질 기준이 없어요')+'</td></tr>')+'</tbody></table></div>'+
 (typeof trpFoot==='function'?trpFoot(t):'')}
// 결과·기준 칸: 내용에 맞춰 높이 자동
function tmGrow(el){if(!el)return;el.style.height='auto';el.style.height=(el.scrollHeight+2)+'px'}
function tmGrowAll(){document.querySelectorAll('#trcmp table.trmg textarea.tmt').forEach(tmGrow)}
// 방향별 결과 입력 → 기존 저장 형식 유지 ("경 x / 위 y", 기준이 방향별이 아니면 가장 불리한 값)
function tmSetPart(t,r,p,v){const res=(t.qs.res=t.qs.res||{}),sp=qsParts(r.std),old=tmPV(res[r.id]);
 const ls=tmPdf(t).L.filter(l=>l.key===r.id||(!l.key&&(tmN(l.label)===tmN(r.item)||tmAlias(l.label,r.item))));
 const dirs=sp?Object.keys(sp):(tmDirs(r,res[r.id],ls)||[p]),o={};
 dirs.forEach(d=>{o[d]=old&&old[d]!=null?old[d]:''});
 if(!res[r.id])dirs.forEach(d=>{if(!o[d])o[d]=tmPdfRes(ls.filter(l=>l.dir===d))});
 else if(!old&&dirs.length===1)o[dirs[0]]=res[r.id];
 o[p]=v;let nv;
 if(sp)nv=tmJoin(dirs,o);
 else{const vals=dirs.map(d=>o[d]).filter(Boolean);if(!vals.length)nv='';else if(vals.every(x=>!isNaN(qsNum(x)))){const lo=/이하|미만/.test(r.std);nv=vals.slice().sort((a,b)=>(qsNum(a)-qsNum(b))*(lo?-1:1))[0]}else nv=tmJoin(dirs,o)}
 if(nv)res[r.id]=nv;else delete res[r.id];if(t.qs.jd){delete t.qs.jd[r.id];delete t.qs.jd[r.id+'@'+p]}}
// 판정 누르기: 자동 → O → X → 자동
function tmJ(td){const t=trs.find(x=>x.id===trCmpId);if(!t)return;const jk=td.dataset.jk,mks=(td.dataset.mks||'').split('|').filter(Boolean);let nv;
 if(jk&&t.qs){const jd=(t.qs.jd=t.qs.jd||{});const c=jk in jd?jd[jk]:undefined;nv=c===undefined?true:c===true?false:undefined;if(nv===undefined)delete jd[jk];else jd[jk]=nv;if(!Object.keys(jd).length)delete t.qs.jd;
  if(mks.length){const T=trpT(t);mks.forEach(m=>{if(nv===undefined)delete T.jf[m];else T.jf[m]=nv})}}
 else if(mks.length){const T=trpT(t),c=mks[0] in T.jf?T.jf[mks[0]]:undefined;nv=c===undefined?true:c===true?false:undefined;mks.forEach(m=>{if(nv===undefined)delete T.jf[m];else T.jf[m]=nv})}
 save();trCmpRender()}
// ===== 항목·구분 이름 직접 수정 · 이름이 같은 줄끼리 합치기 =====
// t.trp.nm{키:항목 이름} · t.trp.dv{키:구분} · t.trp.lk{PDF 항목 이름:기준 행 id | '' 해제} · t.trp.px{PDF 키:결과} · t.trp.ps{PDF 키:기준}
// 키: 기준 행 'r:행id' (방향별 'r:행id@경') · 기준에 없는 PDF 줄 'p:블록|이름'
const tmLb=b=>String(b.item||'').replace(/\(.*?\)/g,'').replace(/\s+/g,' ').trim()||b.title;
const tmLkGet=(t,k)=>{const L=t.trp&&t.trp.lk;return L&&k in L?L[k]:undefined};
const tmUserAl=(a,b)=>typeof TRP!=='undefined'&&TRP.aliasUser?TRP.aliasUser(a,b):false;
const tmMap=(t,k)=>{const T=t.trp||{};return T[k]&&typeof T[k]==='object'?T[k]:(trpT(t)[k]={})};
const tmPk=l=>'p:'+l.bi+'|'+tmN(l.label);
// 요약표·불합격 표시용 이름: 사용자가 고친 이름 → 없으면 연결된 기준 행 이름
function tmNmOf(t,bi,lb){const nm=(t.trp&&t.trp.nm)||{},pk='p:'+bi+'|'+tmN(lb);if(nm[pk])return nm[pk];
 try{const C=trpC[t.id];if(!C)return '';const {A}=trpRows(t,C.P)[bi]||{};const a=(A||[]).find(a=>a&&!a.fast&&a.row);if(!a)return '';
  if(nm['r:'+a.key])return nm['r:'+a.key];return tmN(a.row.item)!==tmN(lb)?a.row.item:''}catch(e){return ''}}
// 기준에 없는 PDF 줄: 결과·기준 직접 입력
function tmPx(inp){const t=trpCur();if(!t)return;const M=tmMap(t,'px'),k=inp.dataset.pk.slice(2),v=inp.value.trim();if(v)M[k]=v;else delete M[k];save()}
function tmPs(inp){const t=trpCur();if(!t)return;const M=tmMap(t,'ps'),k=inp.dataset.pk.slice(2);M[k]=inp.value.trim();save()}
function tmDiv(inp){const t=trpCur();if(!t)return;tmMap(t,'dv')[inp.dataset.nk]=inp.value.trim();save()}
const tmAliasSet=(from,to)=>{if(!from||!to||tmN(from)===tmN(to))return;if(typeof feeSettings==='undefined')return;const M=(feeSettings.trAlias=feeSettings.trAlias&&typeof feeSettings.trAlias==='object'?feeSettings.trAlias:{});
 // 반대 방향 기록이 있으면 정리
 Object.keys(M).forEach(k=>{if(tmN(k)===tmN(to)&&tmN(M[k])===tmN(from))delete M[k]});M[from]=to};
// 항목 이름 수정: 다른 줄과 같은 이름이 되면 합침 (인식된 결과 → 기준 행의 결과, 기준·단위·시험방법은 기준 행 유지)
function tmName(inp){const t=trs.find(x=>x.id===trCmpId);if(!t)return;const nk=inp.dataset.nk,nv=inp.value.replace(/\s+/g,' ').trim();
 const {rows}=tmRows(t),me=rows.find(r=>r.nk===nk)||rows.find(r=>!r.pdfOnly&&r.nk.replace(/@.*$/,'')===nk);
 if(!me){trCmpRender();return}
 const old=me.item;if(!nv||tmN(nv)===tmN(old)){trCmpRender();return}
 const NM=tmMap(t,'nm'),LK=tmMap(t,'lk'),base=nk.replace(/@.*$/,'');
 const grp=r=>r.pdfOnly?r.pk:'r:'+r.k;
 const others=rows.filter(r=>grp(r)!==grp(me)&&tmN(r.item)===tmN(nv));
 const setNm=(r,v)=>{if(r.pdfOnly)NM[r.pk]=v;else{NM['r:'+r.k]=v;Object.keys(NM).forEach(k=>{if(k.startsWith('r:'+r.k+'@'))delete NM[k]})}};
 const clearNm=r=>{if(r.pdfOnly)delete NM[r.pk];else{delete NM['r:'+r.k];Object.keys(NM).forEach(k=>{if(k.startsWith('r:'+r.k+'@'))delete NM[k]})}};
 let merged=false;
 if(others.length){
  const stdR=!me.pdfOnly?me:others.find(r=>!r.pdfOnly),pdfR=me.pdfOnly?me:others.find(r=>r.pdfOnly);
  if(stdR&&pdfR){
   const pdfName=pdfR.lb||pdfR.item,lk=pdfR.bi+'|'+tmN(pdfName);
   LK[lk]=stdR.k;LK[tmN(pdfName)]=stdR.k;
   // 결과: 기준 행 결과가 비어 있으면 인식된(또는 입력한) 결과로 채움
   if(t.qs){const res=(t.qs.res=t.qs.res||{}),pv=pdfR.val||pdfR.pdf;if(!res[stdR.k]&&pv){res[stdR.k]=pv;if(t.qs.af)delete t.qs.af[stdR.k]}}
   // 기준 기입: PDF 줄에 직접 적은 기준이 있으면 그 줄 기입 칸으로
   const ps=(t.trp&&t.trp.ps)||{};const psv=ps[pdfR.pk.slice(2)];if(psv){const T=trpT(t);pdfR.marks.forEach(m=>{if(T.st[m.mk]==null)T.st[m.mk]=psv})}
   tmAliasSet(pdfName,stdR.item);
   // 표시 이름: 사용자가 적은 이름
   if(tmN(nv)===tmN(stdR.item))clearNm(stdR);else setNm(stdR,nv);
   delete NM[pdfR.pk];merged=true}}
 if(!merged){setNm(me,nv);
  // 기준 행 이름을 다른 이름으로 고침 → 그 이름을 별칭으로 기억 (원래 이름 ← 고친 이름)
  if(!me.pdfOnly){const q=t.qs&&qsGet(t.qs.id),f=q&&(q.fabrics.find(x=>x.id===t.qs.fab)||q.fabrics[0]),r0=f&&f.rows.find(x=>x.id===me.k);if(r0&&tmN(nv)===tmN(r0.item))clearNm(me);else if(r0)tmAliasSet(nv,r0.item)}
  else tmAliasSet(old,nv)}
 save();trCmpRender()}
