// ===== TEST REPORT › 분석료 정리: 월별 시험분석료 청구내역서 PDF → 접수번호로 성적서 연결 → 총무팀 엑셀 =====
// 정리한 내용은 data.json testReportFees(trFees)에 남음 — 창을 닫았다 열어도 고친 칸 그대로
let tfCur='',tfDirty=false;const TF_F=['name','items','result','fail','memo'];
const tfDraft=()=>trFees.find(d=>d.id===tfCur)||trFees[0]||null;
const tfN=n=>Number(n||0).toLocaleString('ko-KR');
const tfFind=no=>{const k=TRFEE.noKey(no);return k?trs.find(t=>TRFEE.noKey(t.no)===k):null};
const tfResV=r=>{const c=trRes(r);return c==='ok'?'합격':c==='ng'?'불합격':String(r||'').trim()};
// 연결된 성적서 → 시험 항목 이름: 읽어 둔/첨부된 원본 PDF 항목 → 없으면 품질 기준 비교에 입력한 항목
async function tfItems(t){let C=typeof trpC!=='undefined'?trpC[t.id]:null;
 if(!C&&typeof trpLoadFile==='function'&&wfFiles.some(f=>f.kind==='tr'&&f.orderId===t.id&&/\.pdf$/i.test(f.name))){try{const r=await trpLoadFile(t);if(r){C=trpC[t.id]={P:await trpParse(r.b64),...r}}}catch(e){}}
 if(C&&C.P&&!C.P.scanned&&C.P.blocks.length)return TRFEE.itemsText(C.P.blocks.map(b=>b.item));
 const q=t.qs&&typeof qsGet==='function'&&qsGet(t.qs.id);if(!q)return '';const f=q.fabrics.find(x=>x.id===t.qs.fab)||q.fabrics[0],res=t.qs.res||{},jd=t.qs.jd||{};
 const L=trCmpCalc(t,q,f).L.filter(x=>String(res[x.k]||'').trim()||x.k in jd);
 return TRFEE.itemsText(L.map(x=>x.fast?String(QS_FAST[+x.k.split('|')[3]]||'').split(' ')[0]+'견뢰도':x.ir?'근적외선 반사율':x.item))}
// 고치지 않은 칸만 TEST REPORT에서 다시 채움
async function tfMatch(d){if(!d)return;for(const r of d.rows){const t=tfFind(r.no),ed=r.ed||(r.ed={});r.mid=t?t.id:'';
 const auto={name:t?t.name:(r.style||r.sample||''),result:t?tfResV(t.result):'',fail:t?t.fail:'',memo:t?(t.memo||(t.trp&&t.trp.memo)||''):''};
 if(!ed.items)auto.items=t?await tfItems(t):'';TF_F.forEach(k=>{if(!ed[k]&&k in auto)r[k]=String(auto[k]||'')})}
 if(!d.ed||!d.ed.title)d.title=TRFEE.title(tfLab(d),d.from,d.to)}
function tfLab(d){if(d.lab)return d.lab;const c={};d.rows.forEach(r=>{const t=r.mid&&trs.find(x=>x.id===r.mid);if(t&&t.lab)c[t.lab]=(c[t.lab]||0)+1});return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||''}
async function trfeeOpen(){const d=tfDraft();if(d){tfCur=d.id;await tfMatch(d)}tfShow();if(!dlg.open){dlg.classList.add('tfdlg');dlg.showModal();dlg.addEventListener('close',()=>{dlg.classList.remove('tfdlg');if(tfDirty){tfDirty=false;save();render()}},{once:true})}}
async function tfLoadPdf(){if(!A.trfeePick)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');const p=await A.trfeePick();if(!p)return;let P;
 try{P=TRFEE.parse(await TRP.readPdf(pdfjsLib,trpB(p.b64),trpOpt()))}catch(e){return uiAlert('PDF를 읽지 못했어요: '+(e.message||e))}
 if(P.scanned)return uiAlert(TRP_SCAN);if(!P.rows.length)return uiAlert('청구 내역(접수번호)을 찾지 못했어요.');
 const key=P.invoiceNo||`${P.from}~${P.to}`,old=trFees.find(d=>d.key===key);
 if(old&&!(await uiConfirm(`${TRFEE.sheetName(P.to)} 청구내역서를 다시 불러올까요?\n고친 칸은 그대로 둡니다.`,'불러오기')))return;
 const prev=new Map(((old&&old.rows)||[]).map(r=>[TRFEE.noKey(r.no),r]));
 const d={id:old?old.id:uid(),key,file:p.name,from:P.from,to:P.to,billDate:P.billDate,invoiceNo:P.invoiceNo,lab:P.lab,foot:P.foot,sum:P.sum,ed:old&&old.ed&&old.ed.title?{title:1}:{},title:old&&old.ed&&old.ed.title?old.title:'',updated:now(),
  rows:P.rows.map(x=>{const o=prev.get(TRFEE.noKey(x.no)),ed=o&&o.ed||{},r={no:x.no,noFmt:x.noFmt,date:x.date,style:x.style,sample:x.sample,color:x.color,urgent:x.urgent,qty:x.qty,supply:x.supply,vat:x.vat,total:x.total,ed:{...ed}};TF_F.forEach(k=>{if(ed[k])r[k]=o[k]});return r})};
 if(old)trFees.splice(trFees.indexOf(old),1);trFees.unshift(d);trFees.sort((a,b)=>String(b.to).localeCompare(String(a.to)));if(trFees.length>36)trFees.length=36;
 tfCur=d.id;await tfMatch(d);save();tfShow();const un=d.rows.filter(r=>!r.mid).length;toast(`${d.rows.length}건을 읽었어요${un?` · 미등록 ${un}건`:''}`)}
function tfTA(i,k,v,rows){return `<textarea data-i="${i}" data-k="${k}" rows="${rows}" class="${(tfDraft().rows[i].ed||{})[k]?'ed':''}" oninput="tfSet(this)" onchange="tfSave()">${esc(v||'')}</textarea>`}
const tfRows=s=>Math.max(1,String(s||'').split('\n').reduce((a,l)=>a+Math.max(1,Math.ceil(l.length/34)),0));
function tfShow(){const d=tfDraft();$('dt').innerHTML=`분석료 정리${trFees.length>1?` <select style="margin-left:8px;font-weight:normal" onchange="tfCur=this.value;trfeeOpen()">${trFees.map(x=>`<option value="${esc(x.id)}"${x.id===(d&&d.id)?' selected':''}>${esc(TRFEE.sheetName(x.to))} · ${x.rows.length}건</option>`).join('')}</select>`:''}`;
 if(!d){$('dbody').innerHTML=`<div class="tfbar"><button class="p" onclick="tfLoadPdf()">청구내역서 PDF 불러오기</button></div>`;$('dfoot').innerHTML=`<span style="flex:1"></span><button onclick="dlg.close()">닫기</button>`;return}
 const s=d.sum||{},f=d.foot,un=d.rows.filter(r=>!r.mid).length,okT=!f||(f.total===s.total&&f.count===s.count);
 $('dbody').innerHTML=`<div class="tfbar"><button onclick="tfLoadPdf()">청구내역서 PDF 불러오기</button><span class="sum">${esc(d.from)} ~ ${esc(d.to)} · <b>${d.rows.length}</b>건 (매칭 <b class="trok">${d.rows.length-un}</b>${un?` · 미등록 <b class="neg">${un}</b>`:''}) · 공급가액 <b>${tfN(s.supply)}</b> · 부가세 <b>${tfN(s.vat)}</b> · 합계 <b>${tfN(s.total)}</b> ${okT?'<span class="trok" title="PDF 합계와 같음">✓</span>':`<span class="neg">PDF 합계 ${tfN(f.total)} (${f.count}건)와 다름</span>`}</span>${un?`<button onclick="tfAddUn()">미등록 건 성적서 추가</button>`:''}</div>
 <div class="tfbar"><input class="tfttl" value="${esc(d.title)}" oninput="tfTitle(this)" onchange="tfSave()" title="엑셀 제목"></div>
 <table class="tft" data-rz="trfee"><colgroup><col style="width:210px"><col style="width:150px"><col><col style="width:84px"><col style="width:130px"><col style="width:200px"><col style="width:96px"></colgroup>
 <thead><tr><th>품명</th><th>접수번호</th><th>테스트항목</th><th>결과</th><th>불합격항목</th><th>비고</th><th>합계</th></tr></thead><tbody>${d.rows.map((r,i)=>{const n=Math.max(tfRows(r.items),tfRows(r.name)*1,2);
  return `<tr class="${r.mid?'':'un'}"><td>${tfTA(i,'name',r.name,n)}</td><td class="no">${esc(r.noFmt||r.no)}${r.mid?'':'<br><span class="unb">미등록</span>'}</td><td>${tfTA(i,'items',r.items,n)}</td>
  <td><select data-i="${i}" data-k="result" class="${trRes(r.result)}" onchange="tfSet(this);tfSave();tfShow()"><option value=""></option>${['합격','불합격'].map(v=>`<option${r.result===v?' selected':''}>${v}</option>`).join('')}${r.result&&!['합격','불합격'].includes(r.result)?`<option selected>${esc(r.result)}</option>`:''}</select></td>
  <td>${tfTA(i,'fail',r.fail,n)}</td><td>${tfTA(i,'memo',r.memo,n)}</td><td class="amt" title="공급가액 ${tfN(r.supply)} · 부가세 ${tfN(r.vat)}${r.urgent?' · '+esc(r.urgent):''}">${tfN(r.total)}</td></tr>`}).join('')}</tbody></table>`;
 $('dfoot').innerHTML=`<button class="p" onclick="tfXlsx()">새 엑셀 저장</button><button onclick="tfAppend()">기존 엑셀에 시트 추가</button><span style="flex:1"></span><button onclick="dlg.close()">닫기</button>`;
 if(typeof crInit==='function')crInit()}
function tfSet(el){const d=tfDraft(),r=d&&d.rows[+el.dataset.i];if(!r)return;const k=el.dataset.k;r[k]=el.value;(r.ed||(r.ed={}))[k]=1;el.classList.add('ed');d.updated=now();tfDirty=true}
function tfTitle(el){const d=tfDraft();if(!d)return;d.title=el.value;(d.ed||(d.ed={})).title=1;tfDirty=true}
function tfSave(){if(tfDirty){tfDirty=false;save()}}
async function tfAddUn(){const d=tfDraft();if(!d)return;const L=d.rows.filter(r=>!r.mid&&!tfFind(r.no));if(!L.length)return;
 if(!(await uiConfirm(`미등록 ${L.length}건을 TEST REPORT에 추가할까요?`,'추가')))return;const lab=tfLab(d);
 L.forEach(r=>trs.push(normTr({name:r.name||r.style||r.sample||r.noFmt,lab,no:r.noFmt||r.no,recv:r.date,result:r.result,fail:r.fail,memo:r.memo,updated:now()})));
 await tfMatch(d);save();render();tfShow();toast(`${L.length}건을 추가했어요`)}
function tfOut(d){return {sheet:TRFEE.sheetName(d.to),title:d.title||TRFEE.title(tfLab(d),d.from,d.to),rows:d.rows.map(r=>({name:r.name,no:r.noFmt||r.no,items:r.items,result:r.result,fail:r.fail,memo:r.memo}))}}
async function tfXlsx(){const d=tfDraft();if(!d)return;if(!A.trfeeXlsxNew)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');tfSave();const o=tfOut(d),lab=tfLab(d);
 const r=await A.trfeeXlsxNew(o,`${lab?lab+' ':''}시험분석료_${o.sheet}.xlsx`);if(!r)return;if(r.error)return uiAlert('저장하지 못했어요.\n'+r.error);toast('엑셀로 저장했어요')}
async function tfAppend(){const d=tfDraft();if(!d)return;if(!A.trfeeBookPick)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');tfSave();const o=tfOut(d);
 const b=await A.trfeeBookPick();if(!b)return;if(b.error)return uiAlert('파일을 열지 못했어요.\n'+b.error);const ex=b.sheets.includes(o.sheet);
 if(ex&&!(await uiConfirm(`'${o.sheet}' 시트가 이미 있어요. 바꿀까요?`,'바꾸기')))return;
 const r=await A.trfeeAppend(b.path,o,ex);if(r&&r.error)return uiAlert('저장하지 못했어요.\n'+r.error);toast(`${b.name}에 '${o.sheet}' 시트를 ${ex?'바꿨어요':'추가했어요'}`)}
