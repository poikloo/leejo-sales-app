// ===== 시험성적서 원본 PDF에 기준·판정 기입 (pdf-lib + 한글 글꼴) — main 프로세스 전용 =====
// plan: {cover:{page,result,rx,ry,memo,sum,mx,my,fail}, marks:[{page,x,y,w,text,fail,check}]} — 좌표는 쪽 왼쪽 아래 기준(pt)
const fs=require('fs'),path=require('path');
const W=process.env.WINDIR||'C:\\Windows';
const FONTS=[[path.join(W,'Fonts','malgun.ttf'),path.join(W,'Fonts','malgunbd.ttf')],
 ['/usr/share/fonts/truetype/sand-box/google/Gothic A1/GothicA1-Regular.ttf','/usr/share/fonts/truetype/sand-box/google/Gothic A1/GothicA1-Bold.ttf'],
 ['/usr/share/fonts/truetype/nanum/NanumGothic.ttf','/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf']];
function fontFiles(){for(const [r,b] of FONTS){if(fs.existsSync(r))return [r,fs.existsSync(b)?b:r]}throw new Error('한글 글꼴(맑은 고딕)을 찾지 못했어요')}
async function stamp(bytes,plan,opt={}){const {PDFDocument,rgb}=require('pdf-lib'),fontkit=require('@pdf-lib/fontkit');
 const doc=await PDFDocument.load(bytes,{ignoreEncryption:true,updateMetadata:false});doc.registerFontkit(fontkit);
 // 글꼴은 PDF에 넣지 않고 글자 모양(벡터)으로 그림 — 파일이 커지지 않고 글자 빠짐·깨짐 없음
 const [fr,fb]=fontFiles(),F=fontkit.create(fs.readFileSync(fr)),FB=fb===fr?F:fontkit.create(fs.readFileSync(fb));
 const NAVY=rgb(.07,.2,.55),RED=rgb(.82,.1,.1),PINK=rgb(.99,.86,.86);
 const lay=(f,s,size)=>{const k=size/f.unitsPerEm;let r;try{r=f.layout(String(s||''))}catch(e){r={glyphs:[...String(s||'')].map(c=>f.glyphForCodePoint(c.codePointAt(0))),positions:null}}
  let x=0;const G=r.glyphs.map((g,i)=>{const adv=r.positions?r.positions[i].xAdvance:g.advanceWidth;const o={g,x};x+=adv*k;return o});return {G,w:x,k}};
 const width=(f,s,size)=>lay(f,s,size).w;
 const pages=doc.getPages();const P=i=>{const p=pages[i];if(!p)return null;const b=p.getMediaBox();return {p,ox:b.x,oy:b.y}};
 const txt=(g,s,x,y,o)=>{const f=o.bold?FB:F,L=lay(f,s,o.size);const x0=o.align==='c'?x-L.w/2:o.align==='r'?x-L.w:x;
  L.G.forEach(({g:gl,x:gx})=>{if(!gl||!gl.id)return;let d;try{d=gl.path.scale(L.k,-L.k).toSVG()}catch(e){return}if(d)g.p.drawSvgPath(d,{x:g.ox+x0+gx,y:g.oy+y,color:o.color,borderWidth:0})});return L.w};
 for(const m of plan.marks||[]){const g=P(m.page);if(!g)continue;const c=m.fail?RED:NAVY,hw=Math.min(m.w||80,84)/2;
  if(m.fail)g.p.drawRectangle({x:g.ox+m.x-hw,y:g.oy+m.y-3,width:hw*2,height:13,color:PINK,opacity:.75});
  if(m.check){g.p.drawSvgPath('M0 5 L4 9.5 L12 0',{x:g.ox+m.x-6,y:g.oy+m.y+9.5,borderColor:c,borderWidth:1.5});continue}
  txt(g,m.text,m.x,m.y,{size:m.size||10,bold:true,color:c})}
 const cv=plan.cover;if(cv){const g=P(cv.page||0);if(g){
  if(cv.result){const ng=cv.result==='불합격',c=ng?RED:NAVY,sz=16,w=width(FB,cv.result,sz);
   g.p.drawRectangle({x:g.ox+cv.rx-w-8,y:g.oy+cv.ry-6,width:w+16,height:sz+10,borderColor:c,borderWidth:1.6,opacity:0,borderOpacity:1});
   txt(g,cv.result,cv.rx,cv.ry,{size:sz,bold:true,color:c,align:'r'})}
  let y=cv.my;const L=[...String(cv.memo||'').split('\n').map(s=>s.trim()).filter(Boolean).map(s=>[s,NAVY])];if(cv.sum)L.push([cv.sum,cv.fail?RED:NAVY]);
  L.forEach(([s,c])=>{txt(g,s,cv.mx,y,{size:12,bold:true,color:c,align:'c'});y-=18})}}
 // 맨 앞에 1쪽 비교 요약표
 if(opt.front){const s=await PDFDocument.load(opt.front);const cp=await doc.copyPages(s,s.getPageIndices());cp.reverse().forEach(p=>doc.insertPage(0,p))}
 return await doc.save()}
module.exports={stamp,fontFiles};
