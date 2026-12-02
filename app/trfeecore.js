// ===== 시험분석료 청구내역서 PDF(가로 A4) 읽기 · 접수번호 정리 · 엑셀 행 높이 =====
// 화면(렌더러)·main·테스트(node)에서 같이 씀. 글자 좌표는 trpcore.readPdf 결과(y는 아래에서 위로)
(function(G){
const T=s=>String(s||'').replace(/\s+/g,' ').trim(),nz=s=>String(s||'').replace(/\s+/g,'');
// 표 칸 (왼쪽 x 경계) — 머리글 '접수일자' 위치로 좌우 보정
const COLS=['no','sample','req','bill','kind','supply','vat','total','color','style'],XB=[20,115,185,275,355,395,455,505,565,645,830],HX=47;
// 글자 조각 → 한 글자씩 (조각이 칸 경계를 넘는 경우: "0(" = 합계 끝 0 + 색상 '(')
function explode(items){const o=[];(items||[]).forEach(i=>{const a=[...String(i.str||'')];if(!a.length)return;const cw=(i.w||0)/a.length;
 a.forEach((c,k)=>o.push({c,x:i.x+cw*k,cx:i.x+cw*k+Math.min(cw,(i.h||8)*.6)/2,y:i.y}))});return o}
function lines(ch,tol=2.5){const L=[];ch.slice().sort((a,b)=>b.y-a.y||a.x-b.x).forEach(c=>{let l=L.find(x=>Math.abs(x.y-c.y)<=tol);if(!l){l={y:c.y,c:[]};L.push(l)}l.c.push(c)});
 L.forEach(l=>{l.c.sort((a,b)=>a.x-b.x);l.t=T(l.c.map(c=>c.c).join(''))});return L.filter(l=>l.t).sort((a,b)=>b.y-a.y)}
// 같은 줄에 같은 글이 두 번 찍힌 경우(넘침 잘림) 한 번만
const dedupe=s=>{const w=T(s);for(let n=1;n*2<=w.length;n++){}const m=w.match(/^(.{2,}?)\s+\1(\s|$)(.*)$/);return m?T(m[1]+' '+m[3]):w};
const num=s=>{const d=String(s||'').replace(/[^\d-]/g,'');return d&&/\d/.test(d)?+d:0};
const noKey=v=>String(v||'').replace(/[^0-9A-Za-z]/g,'').toUpperCase();
const fmtNo=v=>{const s=String(v||'').trim(),k=s.replace(/\D/g,'');return /^\d{14}$/.test(k)&&/^[\d\s-]+$/.test(s)?`${k.slice(0,4)}-${k.slice(4,8)}-${k.slice(8)}`:s};
const ymd=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
function head(pages){const o={from:'',to:'',billDate:'',invoiceNo:'',holder:'',dx:null};
 pages.forEach((p,pi)=>{const L=lines(explode(p.items));L.forEach(l=>{const n=nz(l.t);let m;
  if(!o.from&&(m=n.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})~(\d{4})[-./](\d{1,2})[-./](\d{1,2})/))){o.from=ymd(m[1],m[2],m[3]);o.to=ymd(m[4],m[5],m[6])}
  if(!o.billDate&&(m=n.match(/청구일자[:：]?(\d{4})[-./](\d{1,2})[-./](\d{1,2})/)))o.billDate=ymd(m[1],m[2],m[3]);
  if(!o.invoiceNo&&(m=n.match(/계산서번호[:：]?([0-9A-Za-z-]+)/)))o.invoiceNo=m[1];
  if(!o.holder&&(m=l.t.match(/예금주\s*[:：]\s*(.+?)\s*\)?\s*$/)))o.holder=T(m[1].replace(/\)$/,''));
  if(o.dx==null&&/^접수일자/.test(n)){const c=l.c.find(c=>c.c==='접');if(c&&c.x<HX+60)o.dx=c.x-HX}})});
 if(o.dx==null)o.dx=0;return o}
// 예금주 글에서 기관 이름: 앞 영문 약칭(있으면) → 없으면 그대로
const labOf=h=>{h=T(h);const m=h.match(/^([A-Za-z][A-Za-z&.-]{1,})/);return m?m[1]:h};
function parse(pages){const chars=pages.reduce((a,p)=>a+p.items.reduce((b,i)=>b+nz(i.str).length,0),0);
 if(chars<20)return {scanned:true,rows:[],foot:null};
 const H=head(pages),X=XB.map(x=>x+H.dx),col0=cx=>{for(let i=0;i<COLS.length;i++)if(cx>=X[i]&&cx<X[i+1])return i;return -1},
  // 금액 칸 끝에 붙은 숫자 아닌 글자("0("의 '(')는 오른쪽 칸 것
  col=(cx,c)=>{const i=col0(cx);return i>=5&&i<=7&&c!=null&&!/[\d,.\s-]/.test(c)&&cx>X[i+1]-12?i+1:i};
 const rows=[];let foot=null;
 pages.forEach((p,pi)=>{const ch=explode(p.items),L=lines(ch.filter(c=>col(c.cx,c.c)===0)),h=p.h;
  // 기준: 접수번호(숫자 10자리↑)와 그 위 접수일자(8자리)
  const A=[];L.forEach((l,i)=>{const n=nz(l.t);if(/^\d{10,}$/.test(n)){const d=L.slice(0,i).reverse().find(x=>x.y-l.y>8&&x.y-l.y<30&&/^\d{8}$/.test(nz(x.t)));A.push({no:n,ny:l.y,dy:d?d.y:l.y+19,date:d?nz(d.t):''})}});
  const fl=lines(ch).find(l=>/^합계[:：]?\d+건/.test(nz(l.t)));
  A.forEach((a,i)=>{const top=a.dy+8,bot=i+1<A.length?A[i+1].dy+8:Math.max(fl?fl.y+5:-1e9,a.ny-16),mid=(a.dy+a.ny)/2;
   const inB=ch.filter(c=>c.y<=top&&c.y>bot),cell=(k,part)=>{const ci=COLS.indexOf(k);return lines(inB.filter(c=>col(c.cx,c.c)===ci&&(!part||(part==='t'?c.y>mid:c.y<=mid))))},
    jt=(k,part,sep=' ')=>T(cell(k,part).map(l=>l.t).join(sep));
   const d=a.date;rows.push({page:pi,date:/^\d{8}$/.test(d)?ymd(d.slice(0,4),d.slice(4,6),d.slice(6)):'',no:a.no,noFmt:fmtNo(a.no),
    buyer:jt('sample','t'),sample:jt('sample','b'),reqCo:jt('req','t',''),reqBy:jt('req','b'),billCo:jt('bill','t',''),billBy:jt('bill','b'),
    urgent:jt('kind','t'),qty:num(jt('kind','b'))||1,supply:num(jt('supply')),vat:num(jt('vat')),total:num(jt('total')),
    color:T(cell('color').map(l=>l.t).join(' ')).replace(/\(\s+/g,'(').replace(/\s+\)/g,')'),style:dedupe(cell('style').map(l=>dedupe(l.t)).join(' '))})});
  if(fl){const near=ch.filter(c=>Math.abs(c.y-fl.y)<=3),g=k=>num(T(lines(near.filter(c=>col(c.cx,c.c)===COLS.indexOf(k))).map(l=>l.t).join('')));
   foot={count:+nz(fl.t).match(/합계[:：]?(\d+)건/)[1],supply:g('supply'),vat:g('vat'),total:g('total')}}});
 const sum=k=>rows.reduce((a,r)=>a+(r[k]||0),0);
 return {scanned:false,from:H.from,to:H.to,billDate:H.billDate,invoiceNo:H.invoiceNo,holder:H.holder,lab:H.holder?labOf(H.holder):'',rows,foot,
  sum:{count:rows.length,supply:sum('supply'),vat:sum('vat'),total:sum('total')}}}
// 시험 항목 이름들 → 엑셀 '테스트항목' 칸 (8개 이상이면 전체테스트 묶음)
// 시험방법 괄호는 뺌: 인장강도(그래브법) → 인장강도 · 땀견뢰도(산성)은 그대로
const itemName=s=>T(String(s||'').replace(/\s*\([^)]*(법|방식|시험)[^)]*\)/g,''));
function itemsText(names){const u=[];(names||[]).forEach(n=>{n=itemName(n);if(n&&!u.includes(n))u.push(n)});return u.length>=8?`전체테스트 - ${u.length}개 항목\n${u.join(', ')}`:u.join(', ')}
const sheetName=(to,now)=>{const m=String(to||'').match(/^(\d{4})-(\d{2})/);if(m)return `${m[1]}.${m[2]}`;const d=now||new Date();return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}`};
// 'YYYY.MM' → 그 달 1일~말일
const monthRange=m=>{const x=String(m||'').match(/^(\d{4})\.(\d{2})$/);if(!x)return {from:'',to:''};const last=new Date(+x[1],+x[2],0).getDate();return {from:`${x[1]}-${x[2]}-01`,to:`${x[1]}-${x[2]}-${String(last).padStart(2,'0')}`}};
const title=(lab,from,to)=>`${lab?T(lab)+' ':''}시험분석료 ( ${from||''} ~ ${to||''} )`;
// 엑셀 행 높이: 칸 넓이 대비 줄 수(한글 2, 그 밖 1.1) × 32pt, 최소 50
const XW=[62,38,107,20,29,81];
function rowHeight(vals,widths=XW,font=20){let n=1;vals.forEach((v,i)=>{const cap=Math.max(1,(widths[i]||10)*11/font*1.0);let c=0;String(v??'').split('\n').forEach(s=>{let u=0;for(const ch of s)u+=/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af\u4e00-\u9fff]/.test(ch)?2:1.1;c+=Math.max(1,Math.ceil(u/cap))});n=Math.max(n,c)});return Math.max(50,Math.round(n*32+14))}
const api={itemName,explode,lines,parse,head,noKey,fmtNo,itemsText,sheetName,monthRange,title,rowHeight,labOf,XW,COLS,XB};
if(typeof module!=='undefined'&&module.exports)module.exports=api;G.TRFEE=api})(typeof window!=='undefined'?window:globalThis);
