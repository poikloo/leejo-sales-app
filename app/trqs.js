// ===== TEST REPORT › 품질기준 요약표 (탭): 기존 품질 기준을 원단·시험항목 비교표로 검색 · 항목 클릭 시 품질 기준 화면으로 =====
function tqAll(){return TRQS.flat(qualities)}
function tqFill(id,all,vals,cur){const el=$(id);if(!el)return;const v=vals.includes(cur)?cur:'';el.innerHTML=`<option value="">${all}</option>`+vals.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');el.value=v}
function tqRender(){if(!$('tqtb'))return;const all=tqAll(),k=$('tqk')?$('tqk').value:'',nm=$('tqq')?$('tqq').value:'',it=$('tqi')?$('tqi').value:'';
 tqFill('tqq','전체 품목',TRQS.names(all),nm);tqFill('tqi','전체 항목',TRQS.items(all),it);
 const L=TRQS.filt(all,k,$('tqq').value,$('tqi').value),nQ=new Set(L.map(r=>r.qId)).size,filt=!!(String(k||'').trim()||$('tqq').value||$('tqi').value);
 $('tqsum').innerHTML=filt?`<b>${L.length}</b>개 / 전체 ${all.length}개 · ${nQ}개 품목`:`<b>${L.length}</b>개 항목 · <b>${nQ}</b>개 품목`;
 if(!L.length){const msg=!qualities.length?'등록된 품질 기준이 없어요':!all.length?'등록된 시험항목이 없어요':'검색 결과가 없어요';$('tqtb').innerHTML=`<tr><td colspan="7">${msg}</td></tr>`;return}
 $('tqtb').innerHTML=L.map(r=>`<tr><td><a class="tfl" data-q="${esc(r.qId)}" data-t="${esc(r.tab)}" data-p="${esc(r.patId)}" onclick="tqGo(this)" title="품질 기준에서 보기">${esc(r.name)}</a></td><td>${esc(r.fab)}</td><td>${esc(r.item)}</td><td>${esc(r.div)||'-'}</td><td>${esc(r.std)}</td><td>${esc(r.unit)}</td><td>${esc(r.method)}</td></tr>`).join('')}
function tqGo(el){const qid=el.dataset.q,tab=el.dataset.t,pid=el.dataset.p;go('quality');qsPick(qid);if(tab)qsTab=tab;if(pid)qsPat=pid;qsRenderDet()}
