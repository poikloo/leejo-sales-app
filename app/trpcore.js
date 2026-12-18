// ===== 시험성적서 디지털 원본 PDF: 글자 좌표로 표지·시험항목 읽기 · 품질 기준 연결 · 기준 기입 위치 계산 =====
// 화면(렌더러)과 테스트(node) 양쪽에서 씀 — 다른 전역에 기대지 않음. 좌표는 PDF 사용자 공간(y는 아래에서 위로)
(function(G){
const nz=s=>String(s||'').replace(/\s+/g,'');
const T=s=>String(s||'').replace(/\s+/g,' ').trim();
const SP=0.5;
const join=its=>{let t='',pv=null;its.forEach(i=>{if(pv&&i.x-(pv.x+(pv.w||0))>=SP&&!/\s$/.test(t)&&!/^\s/.test(i.str)&&!(/[\d.]$/.test(t)&&/^[\d.]/.test(i.str)))t+=' ';t+=i.str;pv=i});return T(t)};
// pdf.js 글자 조각 → 줄 (같은 y ±tol, x 순). 조각 사이 틈이 gap보다 크면 띄어쓰기
function toLines(items,tol=2.5,gap=2.5){const L=[];
 items.filter(i=>i&&String(i.str||'').trim()).slice().sort((a,b)=>b.y-a.y||a.x-b.x).forEach(i=>{let l=L.find(x=>Math.abs(x.y-i.y)<=tol);if(!l){l={y:i.y,items:[]};L.push(l)}l.items.push(i)});
 L.forEach(l=>{l.items.sort((a,b)=>a.x-b.x);l.text=join(l.items);l.x0=l.items[0].x;const e=l.items[l.items.length-1];l.x1=e.x+(e.w||0);l.h=Math.max(...l.items.map(i=>i.h||8))});
 return L.sort((a,b)=>b.y-a.y)}
// 줄 → 덩어리(틈 > g)
function segs(l,g=8){const S=[];let c=null;l.items.forEach(i=>{if(c&&i.x-c.x1<=g){c.items.push(i);c.x1=Math.max(c.x1,i.x+(i.w||0))}else{c={x0:i.x,x1:i.x+(i.w||0),items:[i]};S.push(c)}});
 S.forEach(s=>{s.text=join(s.items)});return S}
// 위치 범위 [a,b) 안의 글자만 이어 붙임
const span=(l,a,b)=>join(l.items.filter(i=>{const c=i.x+(i.w||0)/2;return c>=a&&c<b}));
const ymd=s=>{const m=String(s||'').match(/(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);return m?`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`:''};
// "3 100" → "3,100" (천 단위가 띄어 찍힌 숫자)
const val=s=>{s=T(s);return /^\d{1,3}( \d{3})+(\.\d+)?$/.test(s)?s.replace(/ /g,','):s};
const COVER_K={'제목':'title','시료':'sample','시료명':'name','품명':'name','제출처':'to','시료번호':'sampleNo','로트번호':'lot','색상':'color','제시혼용률':'mix','시험결과':'result'};
function parseCover(pg){const L=toLines(pg.items),m={},H=pg.h;let tblLow=null,boxTop=null,coverX=188;
 const lab=L.find(l=>/^(시료명|품명)/.test(nz(span(l,0,188))));if(lab){const s=segs(lab);if(s.length>1)coverX=(s[0].x1+s[1].x0)/2}
 L.forEach(l=>{const n=nz(l.text);let k;
  if(!m.no&&(k=l.text.match(/No\s*\.\s*:?\s*([A-Z0-9][A-Z0-9\s-]{5,})/i)))m.no=nz(k[1]);
  if((k=n.match(/접수일(?:자)?[:：]?(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/)))m.recv=ymd(k[1]);
  if((k=n.match(/(?:발행일|발급일)(?:자)?[:：]?(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/)))m.done=ymd(k[1]);
  const lk=nz(span(l,0,coverX)),key=COVER_K[lk];if(key&&!m[key]){const v=span(l,coverX,1e4);if(v){m[key]=v;tblLow=tblLow==null?l.y:Math.min(tblLow,l.y)}}
  if(/^(확인|작성자)/.test(n)&&l.y<(tblLow??H)&&(boxTop==null||l.y>boxTop))boxTop=l.y+(l.h||8)+8});
 m.tblLow=tblLow;m.boxTop=boxTop;m.text=L.map(l=>l.text).join('\n');return m}
// 결과 쪽: 제목줄 · (시험방법) · [구분|시험결과|기준] 머리글 · (A) · 데이터 줄 · 주)
// '기준' 칸이 없는 성적서(방염시험 등)는 [구분 | 시험결과]까지만 있음
const isHdr=l=>{const n=nz(l.text);return /구분/.test(n)&&/시험결과/.test(n)&&/(기준|시험결과)$/.test(n)};
// 시험결과 아래 2단 머리글: (1단) 잔염시간(s) | 탄화길이(cm) → (2단) 경사 | 위사 | 경사 | 위사
const DIRX=/^(경사?|위사?|경방향|위방향|건|습|종방향|횡방향|MD|CD|TD|길이방향?|세로방향?|웨일|폭방향?|가로방향?|코스|warp|weft|wale|course)$/i;
const rightItems=(l,a)=>l.items.filter(i=>i.x+(i.w||0)/2>=a);
const dirSegs=(l,a)=>{const it=rightItems(l,a);if(it.length<2)return null;const S=segs({items:it},8);return S.length>=2&&S.every(s=>DIRX.test(nz(s.text)))?S:null};
const numOf=s=>{const m=String(s||'').replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return m?+m[0]:NaN};
// 기준 칸 없는 블록 마무리: 2단 머리글이면 지표(잔염시간·탄화길이…)별 블록 + 칸마다 평균(없으면 가장 큰 값) 한 줄씩. 아니면 시험결과 오른쪽에 기준 자리를 잡음
function finNo(c,pw){const rows=c.rows;
 if(c.cols&&c.cols.length&&rows.length){const num=rows.filter(r=>r.cells&&r.cells.some(x=>!isNaN(numOf(x.v))));const avg=num.find(r=>/^평균/.test(nz(r.sub)));
  const M=(c.mc||[]).map(s=>({c:(s.x0+s.x1)/2,text:s.text})),G=[];
  c.cols.forEach((k,ci)=>{let mi=0;if(M.length)M.forEach((m,i)=>{if(Math.abs(m.c-k.xc)<Math.abs(M[mi].c-k.xc))mi=i});let g=G.find(x=>x.mi===mi);if(!g){g={mi,rows:[]};G.push(g)}
   let r,v;if(avg){r=avg;v=avg.cells[ci].v}else{r=num.reduce((b,x)=>!b||numOf(x.cells[ci].v)>numOf(b.cells[ci].v)?x:b,null);v=r&&r.cells[ci].v}
   if(!r||!v)return;g.rows.push({y:r.y,h:r.h,sub:k.text,res:val(v),std:'',sx:k.sx,sw:22,cx:Math.round(k.xc),mx:1})});
  return G.filter(g=>g.rows.length).map(g=>{const mt=M.length?M[g.mi].text:'',mm=mt.match(/^(.*?)\s*\((.*)\)\s*$/),met=T(mm?mm[1]:mt),unit=mm?T(mm[2]):'',ti=String(c.title||'').replace(/,.*$/,'').trim();
   const sx=g.rows.reduce((a,r)=>a+r.sx,0)/g.rows.length;
   return {...c,item:met?T(ti+' '+met):c.item,metric:met,unit:unit||c.unit,mx:true,stdCx:sx,stdW:22,stdL:sx-11,stdR:sx+11,rows:g.rows}})}
 // 일반: 시험결과 칸 글자 바로 오른쪽(없으면 쪽 오른쪽)에 기준 기입
 const re=Math.max(0,...rows.map(r=>r.rx||0));const cx=Math.min(pw-38,(re||pw-110)+26);
 return [{...c,stdCx:cx,stdL:cx-14,stdR:cx+14,stdW:28}]}
function parseResults(pg,pi){const H=pg.h,L=toLines(pg.items).filter(l=>H-l.y>=55&&H-l.y<=775),B=[];let pend=[],cur=null,lastY=0,pitch=0;
 const end=()=>{if(cur){if(cur.nostd)B.push(...finNo(cur,pg.w));else B.push(cur);cur=null}};
 L.forEach((l,li)=>{const n=nz(l.text);
  if(isHdr(l)){end();const S=segs(l),f=re=>S.find(s=>re.test(nz(s.text)));
   let sd=f(/^구분$/),sr=f(/^시험결과$/),ss=f(/^기준$/);
   if(!ss){const it=l.items.filter(i=>/기|준/.test(i.str));if(it.length)ss={x0:it[0].x,x1:it[it.length-1].x+(it[it.length-1].w||0)}}
   if(!sr){const it=l.items.filter(i=>/[시험결과]/.test(i.str)&&(!ss||i.x<ss.x0));if(it.length)sr={x0:it[0].x,x1:it[it.length-1].x+(it[it.length-1].w||0)}}
   const nostd=!ss;
   const sc=ss?(ss.x0+ss.x1)/2:511,rc=sr?(sr.x0+sr.x1)/2:351,dc=sd?(sd.x0+sd.x1)/2:151,cA=sd?Math.min((dc+rc)/2,dc+Math.max(60,dc-72)+6):(dc+rc)/2,cB=nostd?1e4:sr&&ss?(sr.x1+ss.x0)/2:(rc+sc)/2,cR=Math.min(pg.w-20,sc+(sc-cB));
   const meth=[...pend].reverse().find(x=>/^\(/.test(x.text)&&!x.fn),hd=[];{let i=meth?pend.indexOf(meth):pend.length,below=meth||l;const lim=meth?18:30;
    for(let j=i-1;j>=0&&hd.length<2;j--){const x=pend[j];if(x.fn||/^주\)/.test(nz(x.text))||x.y-below.y>lim)break;hd.unshift(x);below=x}}
   const title=hd.map(x=>x.text).join(' ');let item=title,unit='';const k=title.lastIndexOf(',');if(k>0){item=T(title.slice(0,k));unit=T(title.slice(k+1))}
   lastY=l.y;cur={page:pi,title,item,unit,method:meth?meth.text.replace(/^\(|\)$/g,''):'',hy:l.y,stdCx:sc,stdL:cB,stdR:cR,stdW:cR-cB,colL:cB+2,colR:pg.w-24,pw:pg.w,cA,cB,rows:[],nostd};pend=[];return}
  if(cur&&cur.nostd){
   if(/^\([A-Z]\)(\([A-Z]\))*$/.test(n)){lastY=l.y;return}
   if(/^주\)/.test(n)){end();l.fn=1;pend=[l];return}
   const gap=lastY-l.y,nx=L.slice(li+1,li+3),head=nx.some(isHdr)&&(/^\(/.test(nz(nx[0]&&nx[0].text))||isHdr(nx[0]||{text:''})||gap>Math.max(24,pitch*1.6));
   if(head||/기록완료|이하여백|^-.*-$/.test(n)||(cur.rows.length&&gap>Math.max(30,pitch*2.2))){end();pend=[l];return}
   const rt=rightItems(l,cur.cA);
   if(!rt.length){if(cur.rows.length){end();pend=[l];return}lastY=l.y;return}// 맨 왼쪽 '시험결과' 같은 소제목 줄은 건너뜀
   const ds=!cur.cols&&!cur.rows.length&&dirSegs(l,cur.cA);
   if(ds){const xs=ds.map(s=>(s.x0+s.x1)/2),pw2=xs.length>1?(xs[xs.length-1]-xs[0])/(xs.length-1):60;
    cur.cols=ds.map((s,i)=>{const xc=xs[i],lo=i?(xs[i-1]+xc)/2:xc-pw2/2,hi=i<xs.length-1?(xc+xs[i+1])/2:xc+pw2/2;return {xc,lo,hi,text:T(s.text),sx:0}});
    cur.mc=cur.mcand?segs({items:rightItems(cur.mcand,cur.cA)},8):null;lastY=l.y;return}
   if(!cur.cols&&!cur.rows.length&&!rt.some(i=>/\d/.test(i.str))){cur.mcand=l;lastY=l.y;return}// 지표 머리글(잔염시간(s) …)
   const sub=cur.cols?span(l,0,cur.cols[0].lo):span(l,0,cur.cA);
   if(cur.cols){const cells=cur.cols.map(k=>{const it=l.items.filter(i=>{const c=i.x+(i.w||0)/2;return c>=k.lo&&c<k.hi});return {v:join(it),x1:it.length?Math.max(...it.map(i=>i.x+(i.w||0))):0}});
    if(!cells.some(x=>x.v)){lastY=l.y;return}
    cur.cols.forEach((k,ci)=>{const lim=k.hi-6;k.sx=Math.max(k.sx||0,Math.min(cells[ci].x1+14,lim))||k.sx});
    if(cur.rows.length&&!pitch)pitch=lastY-l.y;
    cur.rows.push({y:l.y,h:l.h||8,sub,res:'',std:'',cells});lastY=l.y;return}
   const res=span(l,cur.cA,1e4);if(!res){lastY=l.y;return}
   const rx=Math.max(...rt.map(i=>i.x+(i.w||0)));if(cur.rows.length&&!pitch)pitch=lastY-l.y;
   cur.rows.push({y:l.y,h:l.h||8,sub,res:val(res),std:'',rx});lastY=l.y;return}
  if(cur){if(/^\(([A-Z])\)(\([A-Z]\))*$/.test(n)&&!span(l,0,cur.cA)){lastY=l.y;return}
   if(/^주\)/.test(n)){end();l.fn=1;pend=[l];return}
   const sub=span(l,0,cur.cA),res=span(l,cur.cA,cur.cB),gap=lastY-l.y,nx=L.slice(li+1,li+3);
   // 다음 블록 제목(긴 제목이 시험결과 칸까지 걸침) · '시험결과 기록 완료' · 큰 줄 간격 → 표 끝
   const head=nx.some(isHdr)&&(/^\(/.test(nz(nx[0]&&nx[0].text))||isHdr(nx[0]||{text:''})||gap>Math.max(24,pitch*1.6));
   if(!res||head||/기록완료|이하여백|^-.*-$/.test(n)||(cur.rows.length&&gap>Math.max(30,pitch*2.2))){end();pend=[l];return}
   if(cur.rows.length&&!pitch)pitch=gap;
   cur.rows.push({y:l.y,h:l.h||8,sub,res:val(res),std:span(l,cur.cB,1e4)});lastY=l.y;return}
  const pv=pend[pend.length-1];if(/^주\)/.test(n)||pv&&pv.fn&&pv.y-l.y<=14&&!/^\(/.test(n))l.fn=1;pend.push(l);if(pend.length>6)pend.shift()});
 end();return B}
// pages: [{w,h,items:[{str,x,y,w,h}]}]
// scanned: 글자층이 없는 이미지 PDF (표지만 글자가 있고 시험결과 쪽은 그림인 경우 포함)  ·  unrecognized: 글자는 있는데 시험결과 표 모양을 못 알아봄
function parse(pages){const chars=pages.reduce((a,p)=>a+p.items.reduce((b,i)=>b+nz(i.str).length,0),0),pgs=pages.map(p=>({w:p.w,h:p.h}));
 if(chars<20)return {scanned:true,pages:pgs,blocks:[],cover:{}};
 const cover=parseCover(pages[0]),blocks=[];pages.forEach((p,i)=>{blocks.push(...parseResults(p,i))});
 // 2쪽 이후 본문(머리·바닥글 제외) 글자가 거의 없으면 스캔 이미지
 const body=pages.slice(1).reduce((a,p)=>a+p.items.filter(i=>p.h-i.y>=55&&p.h-i.y<=775).reduce((b,i)=>b+nz(i.str).length,0),0);
 if(!blocks.length&&pages.length>1&&body<5)return {scanned:true,pages:pgs,blocks:[],cover};
 return {scanned:false,unrecognized:!blocks.length,pages:pgs,cover,blocks}}
// pdf.js 문서 → pages
async function readPdf(pdfjs,bytes,opt){const doc=await pdfjs.getDocument({...(opt||{}),data:bytes}).promise,P=[];
 for(let n=1;n<=doc.numPages;n++){const p=await doc.getPage(n),vp=p.getViewport({scale:1}),[x0,y0,x1,y1]=p.view,tc=await p.getTextContent();
  P.push({w:x1-x0,h:y1-y0,ox:x0,oy:y0,rot:p.rotate||0,items:tc.items.filter(i=>i.str!=null).map(i=>({str:i.str,x:i.transform[4]-x0,y:i.transform[5]-y0,w:i.width||0,h:Math.abs(i.transform[3])||i.height||8}))})}
 try{doc.destroy()}catch(e){}return P}
// ---- 품질 기준 연결 ----
// 시험방법 번호: KS K 0514 → 0514, KS K ISO 105 C10 → C10, KS K ISO 13937-1 → 13937
function mkeys(s){s=nz(s).toUpperCase();const o=new Set();let m;const re=/(?:KS[A-Z]?|ISO|AATCC|ASTM)(?:ISO)?(105)?([A-Z]\d{2}|\d{2,5})/g;
 while((m=re.exec(s)))o.add(m[1]&&/^[A-Z]/.test(m[2])?m[2]:m[1]?'105':m[2]);return o}
const KW=[['질량','중량','무게'],['밀도'],['조직'],['인장'],['인열'],['파열'],['일광','내광','인공광'],['세탁견뢰'],['땀'],['마찰'],['승화'],['드라이','드라이클리닝'],['내수','정수압'],['발수','습윤저항','스프레이'],['ph'],['혼용'],['수축','치수변화'],['통기'],['두께'],['폭'],['포름알데'],['신도','신장'],['난연','방염'],['잔염'],['탄화'],['해수견뢰'],['내후견뢰'],['물견뢰'],['열압견뢰','승화견뢰'],['염소견뢰','염소표백견뢰'],['산화질소견뢰','질소산화물견뢰'],['오존견뢰']];
// ===== 시험항목 이름 별칭 (같은 시험을 성적서·품질 기준이 다른 이름으로 적을 때 하나로 봄) =====
// 한 줄 = 같은 시험. 공백·괄호는 무시하고 비교. 새 별칭은 해당 줄에 추가하거나 줄을 새로 넣으면 됨.
const TR_ALIAS=[
 ['발수도','표면습윤저항성','표면습윤저항','스프레이시험','발수성'],
 ['일광견뢰도','내광견뢰도','인공광견뢰도','인공광견뢰'],
 ['질량','단위면적당질량','평량','무게','중량'],
 ['밀도','직물밀도','올수','경사밀도','위사밀도'],
 ['인장강도','인장강력'],
 ['인열강도','인열강력'],
 ['파열강도','파열강력'],
 ['치수변화율','수축률','세탁치수변화율'],
 ['내수도','내수압','정수압'],
 ['마찰견뢰도','마찰염색견뢰도'],
 ['세탁견뢰도','세탁염색견뢰도'],
 ['땀견뢰도','땀염색견뢰도'],
 ['드라이클리닝견뢰도','드라이견뢰도'],
 ['혼용률','혼용율','섬유혼용률','조성섬유'],
 ['접착강도','박리강도'],
];
const alN=s=>nz(s).toLowerCase().replace(/\(.*?\)/g,'').replace(/[\[\]{}<>·,.:;\/-]/g,'');
const ALIAS_IX=(()=>{const m=new Map();TR_ALIAS.forEach((g,i)=>g.forEach(a=>m.set(alN(a),i)));return m})();
// 이름 → 별칭 묶음 번호 (-1: 없음). 정확히 같거나, 별칭으로 시작/포함하면 그 묶음
function aliasOf(s){const n=alN(s);if(!n)return -1;if(ALIAS_IX.has(n))return ALIAS_IX.get(n);let best=-1,bl=0;ALIAS_IX.forEach((i,a)=>{if(a.length>bl&&(n.includes(a)||a.includes(n)&&n.length>=2)){best=i;bl=a.length}});return best}
// 사용자가 기준 비교 표에서 직접 고친 항목 이름 → 별칭 (사용자 데이터 settings.trAlias {"고친 이름":"기준 이름"}, 코드에는 저장 안 함)
const userAl=()=>{try{const m=typeof feeSettings!=='undefined'&&feeSettings&&feeSettings.trAlias;return m&&typeof m==='object'?m:{}}catch(e){return {}}};
const userCanon=s=>{const M=userAl();let cur=String(s||'');const seen=new Set();for(let i=0;i<6;i++){const n=alN(cur);if(!n||seen.has(n))break;seen.add(n);const k=Object.keys(M).find(x=>alN(x)===n);if(!k)break;const nx=String(M[k]||'').trim();if(!nx)break;cur=nx}return cur};
const aliasSame=(a,b)=>{const x=aliasOf(a);if(x>=0&&x===aliasOf(b))return true;const ua=userCanon(a),ub=userCanon(b);if(alN(ua)&&alN(ua)===alN(ub))return true;const y=aliasOf(ua);return y>=0&&y===aliasOf(ub)};
const aliasUser=(a,b)=>{const ua=userCanon(a),ub=userCanon(b);return !!(alN(ua)&&alN(ua)===alN(ub)&&alN(a)!==alN(b))};
const KW_FLAME=22,KW_MET=23;// 22 난연/방염 · 23 잔염 · 24 탄화
const kws=s=>{s=nz(s).toLowerCase().replace(/\(.*?\)/g,'');const o=new Set();KW.forEach((g,i)=>{if(g.some(w=>s.includes(w.toLowerCase())))o.add(i)});if(s.includes('세탁')&&!s.includes('견뢰')&&!s.includes('치수')&&!s.includes('수축'))o.add(7);return o};
// 구분 키: 경사/경사방향/경 → 경, 위사 → 위, 건/습, 변퇴색 → 변퇴, (오염) 면 → 오염면
const dk=s=>{s=nz(s).replace(/[()]/g,'').replace(/방향$/,'');if(!s||s==='-')return '';if(/^(경사?|warp|md|종)/i.test(s))return '경';if(/^(위사?|weft|cd|횡)/i.test(s))return '위';if(/^(길이|세로|웨일|wale|length)$/i.test(s))return '경';if(/^(폭|가로|코스|td|course|width)$/i.test(s))return '위';if(/^건/.test(s))return '건';if(/^습/.test(s))return '습';if(/^변퇴/.test(s))return '변퇴';if(/^오염/.test(s))return '오염'+s.replace(/^오염/,'');if(/경사|경방향|\bwarp\b/i.test(s)&&!/위사|위방향/.test(s))return '경';if(/위사|위방향|\bweft\b/i.test(s)&&!/경사|경방향/.test(s))return '위';return s};
const PK={경:'경',위:'위',건:'건',습:'습'};
// ---- 처리 조건 묶음: 제시상태/원상태 → 제시, N회 침지 후 → 침지후, 내후 처리 후 → 내후처리후. 평균 줄은 바로 앞 묶음 ----
function gk(s){s=nz(s);if(!s)return '';if(/내후/.test(s))return '내후처리후';if(/침지/.test(s))return '침지후';if(/원상태|제시상태|^제시/.test(s))return '제시';return ''}
function grpList(rows){let prev='';return rows.map(x=>{let g=gk(x.sub);if(!g&&/^평균/.test(nz(x.sub)))g=prev;if(g)prev=g;return g})}
const divGrp=r=>gk(r.div)||gk(r.item);
// 블록 ↔ 원단 시험항목. fast: [{key,std,kind:'일광'|'세탁 변퇴'...}] (무늬·색상 탭 염색견뢰도)
function matchRows(b,rows){const bk=mkeys(b.method),bw=kws(b.item||b.title);let best=[],bs=0;const bm=[...bw].filter(x=>x>=KW_MET);
 rows.forEach(r=>{const rk=mkeys(r.method),rw=kws(r.item);kws(r.div).forEach(x=>{if(x>=KW_FLAME)rw.add(x)});let s=0;if([...bw].some(x=>rw.has(x)))s+=2;
  // 방염시험의 잔염시간 ↔ 난연성 — 잔염시간 · 탄화길이 ↔ 탄화거리 (지표가 서로 다르면 연결 안 함)
  const rm=[...rw].filter(x=>x>=KW_MET);if(bm.length&&rm.length){if(bm.some(x=>rm.includes(x)))s+=2;else return}if(bk.size&&[...rk].some(x=>bk.has(x)))s+=1;if(nz(r.item)&&nz(b.item).includes(nz(r.item).replace(/\(.*?\)/g,'')))s+=2;else if(aliasSame(r.item,b.item||b.title))s+=2;
  if(s>=2){if(s>bs){bs=s;best=[r]}else if(s===bs)best.push(r)}});return best}
// 블록의 각 줄에 {key 결과 저장 키, std 기준, part}
function assign(b,rows,parts,fast){const out0=assign0(b,rows,parts,fast);const G=grpList(b.rows),gs=[...new Set(G.filter(Boolean))];
 if(gs.length<2)return out0;
 // 묶음이 둘 이상: 기준 행의 구분(제시/침지후/내후처리후)에 맞춰 묶음별로 연결
 const R=matchRows(b,rows),byG=new Map();R.forEach(r=>{const g=divGrp(r);if(g&&!byG.has(g))byG.set(g,r)});
 if(!byG.size){ // 기준이 하나뿐이면 첫 묶음(제시)만 연결
  if(R.length===1){const g0=gs.includes('제시')?'제시':gs[0];return out0.map((a,i)=>G[i]===g0?a:null)}return out0}
 return b.rows.map((x,i)=>{const r=byG.get(G[i]);if(!r)return null;const a=out0[i];return {...(a||{}),key:r.id,std:r.std,row:r,grp:G[i],fast:undefined}})}
function assign0(b,rows,parts,fast){const R=matchRows(b,rows),out=b.rows.map(()=>null);
 if(R.length>1){const byD=new Map();R.forEach(r=>{const k=dk(r.div);if(k&&!byD.has(k))byD.set(k,r)});
  b.rows.forEach((x,i)=>{const k=dk(x.sub);let r=byD.get(k)||[...byD.entries()].find(([d])=>k&&(d.startsWith(k)||k.startsWith(d)))?.[1];if(r)out[i]={key:r.id,std:r.std,row:r}});
  if(out.every(x=>!x))b.rows.forEach((x,i)=>out[i]={key:R[0].id,std:R[0].std,row:R[0]});return out}
 if(R.length===1){const r=R[0],sp=parts(r.std);
  b.rows.forEach((x,i)=>{if(sp){const p=PK[dk(x.sub)];if(p&&sp[p.toUpperCase()]!=null)out[i]={key:r.id,std:sp[p.toUpperCase()],part:p,row:r}}else out[i]={key:r.id,std:r.std,row:r}});return out}
 if(fast){const w=kws(b.item||b.title),pick=k=>fast.find(f=>f.kind===k);
  b.rows.forEach((x,i)=>{const d=dk(x.sub);let f=null;if(w.has(6))f=pick('일광');else if(w.has(7))f=pick(/^오염/.test(d)?'세탁 오염':'세탁 변퇴');else if(w.has(8))f=pick(/^오염/.test(d)?'땀 오염':'땀 변퇴');else if(w.has(9))f=pick(d==='습'?'마찰 습':'마찰 건');if(f&&f.std)out[i]={key:f.key,std:f.std,fast:1}})}
 return out}
// 기준 → 손글씨처럼 짧게: 300 이상 → 300 ↑, 100 이하 → 100 ↓, 4급 이상 → 4 ↑, 5.0~9.0 → 5.0-9.0
function fmt(std,ok,fast){let s=T(std).replace(/,(?=\d{3})/g,',');if(!s||s==='-')return '';let m;
 if((m=s.match(/^(-?[\d.,]+(?:\s*[-~]\s*[\d.,]+)?)\s*[^\d\s]*\s*이상/)))return T(m[1]).replace(/\s*[-~]\s*/,'-')+' ↑';
 if((m=s.match(/^(-?[\d.,]+)\s*[^\d\s]*\s*이하/)))return m[1]+' ↓';
 if((m=s.match(/^(-?[\d.,]+)\s*[^\d\s]*\s*초과/)))return '> '+m[1];
 if((m=s.match(/^(-?[\d.,]+)\s*[^\d\s]*\s*미만/)))return '< '+m[1];
 if((m=s.match(/^(-?[\d.,]+)\s*급?$/)))return m[1]+(fast||/급/.test(s)||+m[1]<=5?' ↑':'');
 if((m=s.match(/^(-?[\d.]+)\s*[-~]\s*(-?[\d.]+)\s*급?$/)))return fast||/급/.test(s)?`${m[1]}-${m[2]} ↑`:`${m[1]}-${m[2]}`;
 if(/^±/.test(s))return s.replace(/\s+/g,'');
 if(!/\d/.test(s)&&ok===true)return '✓';return s}
const api={gk,grpList,TR_ALIAS,aliasOf,aliasSame,aliasUser,userCanon,nz,toLines,segs,parse,parseCover,parseResults,readPdf,mkeys,kws,dk,matchRows,assign,fmt,val};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else G.TRP=api})(typeof window!=='undefined'?window:globalThis);
