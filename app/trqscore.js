// ===== TEST REPORT › 품질기준 요약표: 품질 기준(원단 시험항목·염색견뢰도·적외선 반사율)을 한 표로 펼침. 화면·테스트(node)에서 같이 씀 =====
(function(G){
const S=v=>String(v??'').replace(/\u3000/g,' ').trim();
const FAST=[['일광','일광견뢰도',''],['세탁 변퇴','세탁견뢰도','변퇴'],['세탁 오염','세탁견뢰도','오염'],['땀 변퇴','땀견뢰도','변퇴'],['땀 오염','땀견뢰도','오염'],['마찰 건','마찰견뢰도','건'],['마찰 습','마찰견뢰도','습']];
const grade=v=>{v=S(v);return !v?'':/급|이상|이하/.test(v)?v:/^-?\d+(?:\.\d+)?$/.test(v)?v+'급 이상':v};
const divOf=(...a)=>a.map(S).filter(Boolean).join(' · ');
function row(q,fab,fabId,item,div,std,unit,method,tab,patId){return {qId:String(q.id||''),name:S(q.name),fab,fabId:String(fabId||''),item:S(item),div:S(div),std:S(std),unit:S(unit),method:S(method),tab:String(tab||''),patId:String(patId||'')}}
function patFab(q,p){const a=S(p&&p.applies);if(a)return a;return '무늬·색상'}
function flat(list){const L=[];(Array.isArray(list)?list:[]).filter(q=>q&&typeof q==='object').slice().sort((a,b)=>S(a.name).localeCompare(S(b.name),'ko')).forEach(q=>{
  const F=Array.isArray(q.fabrics)?q.fabrics.filter(f=>f&&typeof f==='object'):[],one=F.length<=1;
  F.forEach(f=>{(Array.isArray(f.rows)?f.rows:[]).forEach(r=>{if(!r||typeof r!=='object')return;if(!S(r.item)&&!S(r.std))return;
   L.push(row(q,one?'-':(S(f.name)||'-'),f.id,r.item,r.div,r.std,r.unit,S(r.method)||S(r.memo),f.id,''))})});
  (Array.isArray(q.patterns)?q.patterns:[]).filter(p=>p&&typeof p==='object').forEach(p=>{
   const fab=patFab(q,p),g=S(p.grade);
   (Array.isArray(p.fast)?p.fast:[]).forEach(c=>{if(!c||typeof c!=='object')return;(c.v||[]).forEach((sv,i)=>{if(!S(sv)||!FAST[i])return;const[,item,sub]=FAST[i];L.push(row(q,fab,'',item,divOf(p.name,c.color,sub),grade(sv),'급',g,'color',p.id))})});
   const irM=S(p.irMethod),cols=Array.isArray(p.irColors)?p.irColors:[];
   (Array.isArray(p.ir)?p.ir:[]).forEach(r=>{if(!r||typeof r!=='object')return;(r.v||[]).forEach((sv,i)=>{if(!S(sv))return;L.push(row(q,fab,'','적외선 반사율',divOf(p.name,cols[i],S(r.nm)?S(r.nm)+'nm':''),S(sv),'%',irM,'color',p.id))})})})});
 return L}
function filt(rows,k,name,item){const w=S(k).toLowerCase().split(/\s+/).filter(Boolean),nm=S(name),it=S(item);
 return (Array.isArray(rows)?rows:[]).filter(r=>{if(nm&&r.name!==nm)return false;if(it&&r.item!==it)return false;if(!w.length)return true;const hay=[r.name,r.fab,r.item,r.div,r.std,r.unit,r.method].join(' ').toLowerCase();return w.every(x=>hay.includes(x))})}
function names(rows){return [...new Set((rows||[]).map(r=>r.name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'))}
function items(rows){return [...new Set((rows||[]).map(r=>r.item).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'))}
const API={FAST,grade,flat,filt,names,items};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
G.TRQS=API;
})(typeof globalThis!=='undefined'?globalThis:this);
