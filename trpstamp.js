// ===== 시험성적서 원본 PDF에 기준·판정 기입 (pdf-lib + 한글 글꼴) — main 프로세스 전용 =====
// plan: {cover:{page,result,rx,ry,memo,sum,mx,my,fail}, marks:[{page,x,y,w,text,fail,check}]} — 좌표는 쪽 왼쪽 아래 기준(pt)
const fs=require('fs'),path=require('path');
const W=process.env.WINDIR||'C:\\Windows';
const FONTS=[[path.join(W,'Fonts','malgun.ttf'),path.join(W,'Fonts','malgunbd.ttf')],
 ['/usr/share/fonts/truetype/sand-box/google/Gothic A1/GothicA1-Regular.ttf','/usr/share/fonts/truetype/sand-box/google/Gothic A1/GothicA1-Bold.ttf'],
 ['/usr/share/fonts/truetype/nanum/NanumGothic.ttf','/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf']];
function fontFiles(){for(const [r,b] of FONTS){if(fs.existsSync(r))return [r,fs.existsSync(b)?b:r]}throw new Error('한글 글꼴(맑은 고딕)을 찾지 못했어요')}
// ---- 암호화(RC4 40/128비트 · AES-128, 열기 암호 없음) PDF 풀기: 시험기관 원본은 '편집 제한' 암호가 걸려 있는 경우가 있어, 그대로 저장하면 파일이 깨짐 ----
const PADS=Buffer.from('28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A','hex');
const rc4=(key,d)=>{const S=new Uint8Array(256);for(let i=0;i<256;i++)S[i]=i;for(let i=0,j=0;i<256;i++){j=(j+S[i]+key[i%key.length])&255;[S[i],S[j]]=[S[j],S[i]]}
 const o=Buffer.alloc(d.length);for(let k=0,i=0,j=0;k<d.length;k++){i=(i+1)&255;j=(j+S[i])&255;[S[i],S[j]]=[S[j],S[i]];o[k]=d[k]^S[(S[i]+S[j])&255]}return o};
function decryptDoc(doc){const P=require('pdf-lib'),crypto=require('crypto'),ctx=doc.context,eRef=ctx.trailerInfo.Encrypt,E=eRef instanceof P.PDFRef?ctx.lookup(eRef):eRef;if(!E)return false;
 const num=k=>{const v=E.lookup(P.PDFName.of(k));return v&&v.asNumber?v.asNumber():null},bin=k=>{const v=E.lookup(P.PDFName.of(k));return v&&v.asBytes?Buffer.from(v.asBytes()):Buffer.alloc(0)};
 const V=num('V')||0,R=num('R')||2,len=(V===1?40:num('Length')||40)/8;let aes=false,klen=len;
 if(V===4){const cf=E.lookup(P.PDFName.of('CF')),sf=E.lookup(P.PDFName.of('StmF')),nm=sf&&sf.decodeText?sf.decodeText():'StdCF',c=cf&&cf.lookup(P.PDFName.of(nm)),m=c&&c.lookup(P.PDFName.of('CFM'));const cfm=m&&m.decodeText?m.decodeText():'';
  if(cfm==='AESV2'){aes=true;klen=16}else if(cfm==='V2'){klen=16}else throw new Error('지원하지 않는 PDF 암호화 방식이에요')}
 else if(V>4||R>4)throw new Error('지원하지 않는 PDF 암호화 방식이에요');
 const idA=ctx.trailerInfo.ID,id0=idA&&idA.lookup(0)&&idA.lookup(0).asBytes?Buffer.from(idA.lookup(0).asBytes()):Buffer.alloc(0),Pn=num('P')>>>0,pb=Buffer.alloc(4);pb.writeUInt32LE(Pn);
 const em=E.lookup(P.PDFName.of('EncryptMetadata')),hm=crypto.createHash('md5').update(PADS).update(bin('O')).update(pb).update(id0);if(R>=4&&em&&String(em)==='false')hm.update(Buffer.from('ffffffff','hex'));
 let h=hm.digest();
 if(R>=3)for(let i=0;i<50;i++)h=crypto.createHash('md5').update(h.subarray(0,klen)).digest();
 const key=h.subarray(0,R===2?5:klen);
 const okey=(n,g)=>{const b=Buffer.from([n&255,(n>>8)&255,(n>>16)&255,g&255,(g>>8)&255]),m=crypto.createHash('md5').update(key).update(b);if(aes)m.update(Buffer.from('sAlT'));return m.digest().subarray(0,Math.min(key.length+5,16))};
 const dd=(k,d)=>{if(aes){if(d.length<32)return Buffer.alloc(0);const dc=crypto.createDecipheriv('aes-128-cbc',k,d.subarray(0,16));return Buffer.concat([dc.update(d.subarray(16)),dc.final()])}return rc4(k,d)};
 const fixStr=(o,k)=>{if(o instanceof P.PDFString||o instanceof P.PDFHexString)return P.PDFHexString.of(dd(k,Buffer.from(o.asBytes())).toString('hex'));
  if(o instanceof P.PDFDict){for(const [kk,v] of o.entries()){const r=fixStr(v,k);if(r!==v)o.set(kk,r)}}else if(o instanceof P.PDFArray){for(let i=0;i<o.size();i++){const v=o.get(i),r=fixStr(v,k);if(r!==v)o.set(i,r)}}return o};
 for(const [ref,o] of ctx.enumerateIndirectObjects()){if(ref===eRef||o===E)continue;const k=okey(ref.objectNumber,ref.generationNumber);
  if(o instanceof P.PDFRawStream){const ty=o.dict.lookup(P.PDFName.of('Type'));if(ty&&ty.toString()==='/XRef')continue;fixStr(o.dict,k);o.contents=new Uint8Array(dd(k,Buffer.from(o.contents)))}
  else if(o instanceof P.PDFDict||o instanceof P.PDFArray)fixStr(o,k)}
 delete ctx.trailerInfo.Encrypt;if(eRef instanceof P.PDFRef)ctx.delete(eRef);return true}
async function stamp(bytes,plan,opt={}){const {PDFDocument,rgb}=require('pdf-lib'),fontkit=require('@pdf-lib/fontkit');
 const doc=await PDFDocument.load(bytes,{ignoreEncryption:true,updateMetadata:false});doc.registerFontkit(fontkit);const enc=decryptDoc(doc);if(enc){try{doc.getPages()}catch(e){throw new Error('암호가 걸린 PDF(압축 구조)라 기준을 기입할 수 없어요. 시험기관에서 받은 원본을 그대로 넣어 주세요')}}
 // 글꼴은 PDF에 넣지 않고 글자 모양(벡터)으로 그림 — 파일이 커지지 않고 글자 빠짐·깨짐 없음
 const [fr,fb]=fontFiles(),F=fontkit.create(fs.readFileSync(fr)),FB=fb===fr?F:fontkit.create(fs.readFileSync(fb));
 const NAVY=rgb(.07,.2,.55),RED=rgb(.82,.1,.1),PINK=rgb(.99,.86,.86);
 const lay=(f,s,size)=>{const k=size/f.unitsPerEm;let r;try{r=f.layout(String(s||''))}catch(e){r={glyphs:[...String(s||'')].map(c=>f.glyphForCodePoint(c.codePointAt(0))),positions:null}}
  let x=0;const G=r.glyphs.map((g,i)=>{const adv=r.positions?r.positions[i].xAdvance:g.advanceWidth;const o={g,x};x+=adv*k;return o});return {G,w:x,k}};
 const width=(f,s,size)=>lay(f,s,size).w;
 const pages=doc.getPages();const P=i=>{const p=pages[i];if(!p)return null;const b=p.getMediaBox();return {p,ox:b.x,oy:b.y}};
 const txt=(g,s,x,y,o)=>{const f=o.bold?FB:F,L=lay(f,s,o.size);const x0=o.align==='c'?x-L.w/2:o.align==='r'?x-L.w:x;
  L.G.forEach(({g:gl,x:gx})=>{if(!gl||!gl.id)return;let d;try{d=gl.path.scale(L.k,-L.k).toSVG()}catch(e){return}if(d)g.p.drawSvgPath(d,{x:g.ox+x0+gx,y:g.oy+y,color:o.color,borderWidth:0})});return L.w};
 // 기준 칸 안에 들어가게: 칸 너비(l~r)보다 길면 줄바꿈, 그래도 안 되면 글자 크기 축소. 가운데 정렬, 줄 묶음의 세로 가운데
 const wrap=(f,s,size,maxW)=>{const out=[];let cur='';for(const ch of String(s||'')){if(cur&&width(f,cur+ch,size)>maxW){let k=Math.max(cur.lastIndexOf(' '),cur.lastIndexOf('/'));if(k>0&&k>=cur.length-8){out.push(cur.slice(0,k+1).trim());cur=cur.slice(k+1).trim()+ch}else{out.push(cur);cur=ch}}else cur+=ch}if(cur)out.push(cur);return out};
 const fit=(m)=>{const f=FB,l=m.l!=null?m.l:m.x-(m.w||80)/2,r=m.r!=null?m.r:m.x+(m.w||80)/2,maxW=Math.max(20,r-l-4);
  for(let size=m.size||10;size>=6;size-=0.5){const lines=wrap(f,m.text,size,maxW);if(lines.length<=3&&lines.every(x=>width(f,x,size)<=maxW))return {size,lines,cx:(l+r)/2}}
  const size=6;return {size,lines:wrap(f,m.text,size,maxW),cx:(l+r)/2}};
 for(const m of plan.marks||[]){const g=P(m.page);if(!g)continue;const c=m.fail?RED:NAVY;
  if(m.check){const hw=Math.min(m.w||80,84)/2;if(m.fail)g.p.drawRectangle({x:g.ox+m.x-hw,y:g.oy+m.y-3,width:hw*2,height:13,color:PINK,opacity:.75});g.p.drawSvgPath('M0 5 L4 9.5 L12 0',{x:g.ox+m.x-6,y:g.oy+m.y+9.5,borderColor:c,borderWidth:1.5});continue}
  const F0=fit(m),lh=F0.size+1.5,n=F0.lines.length,top=m.y+(n-1)*lh/2;
  if(m.fail){const w=Math.max(...F0.lines.map(x=>width(FB,x,F0.size)));g.p.drawRectangle({x:g.ox+F0.cx-w/2-3,y:g.oy+top-(n-1)*lh-3,width:w+6,height:(n-1)*lh+F0.size+5,color:PINK,opacity:.75})}
  F0.lines.forEach((ln,k)=>txt(g,ln,F0.cx,top-k*lh,{size:F0.size,bold:true,color:c,align:'c'}))}
 const cv=plan.cover;if(cv){const g=P(cv.page||0);if(g){
  if(cv.result){const ng=cv.result==='불합격',c=ng?RED:NAVY,sz=16,w=width(FB,cv.result,sz);
   g.p.drawRectangle({x:g.ox+cv.rx-w-8,y:g.oy+cv.ry-6,width:w+16,height:sz+10,borderColor:c,borderWidth:1.6,opacity:0,borderOpacity:1});
   txt(g,cv.result,cv.rx,cv.ry,{size:sz,bold:true,color:c,align:'r'})}
  let y=cv.my;const L=[...String(cv.memo||'').split('\n').map(s=>s.trim()).filter(Boolean).map(s=>[s,NAVY])];if(cv.sum)L.push([cv.sum,cv.fail?RED:NAVY]);
  L.forEach(([s,c])=>{txt(g,s,cv.mx,y,{size:12,bold:true,color:c,align:'c'});y-=18})}}
 // 맨 앞에 1쪽 비교 요약표
 if(opt.front){const s=await PDFDocument.load(opt.front);const cp=await doc.copyPages(s,s.getPageIndices());cp.reverse().forEach(p=>doc.insertPage(0,p))}
 return await doc.save()}
module.exports={stamp,fontFiles,decryptDoc};
