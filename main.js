const {app,BrowserWindow,WebContentsView,ipcMain,dialog,Menu,shell}=require('electron');
app.commandLine.appendSwitch('lang','ko-KR');
const {autoUpdater}=require('electron-updater');
const fs=require('fs'),path=require('path');
// 사용자 데이터 폴더 고정: 앱 이름을 'LEEJO 영업관리'로 바꿔도 예전 폴더(%APPDATA%\이조 영업관리 — data.json·백업·첨부·요청함)를 그대로 씀
app.setPath('userData',path.join(app.getPath('appData'),'이조 영업관리'));
const DIR=()=>app.getPath('userData'),FILE=()=>path.join(DIR(),'data.json'),BK=()=>path.join(DIR(),'backups');
function readData(){for(const f of [FILE(),FILE()+'.tmp']){try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){}}return null}
// 저장: data.json은 매번 쓰고, 자동 백업 사본은 1분에 한 번만 (저장할 때마다 사본을 쓰면 디스크·백신 검사로 창이 버벅일 수 있음)
let bkLast=0,bkTimer=null,bkPending=null;
function writeBackup(s){try{fs.mkdirSync(BK(),{recursive:true});
  const ts=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().replace(/[:T]/g,'-').slice(0,19);
  fs.writeFileSync(path.join(BK(),`data_${ts}.json`),s);
  const list=fs.readdirSync(BK()).filter(f=>f.startsWith('data_')).sort();
  while(list.length>50)fs.unlinkSync(path.join(BK(),list.shift()))}catch(e){}bkLast=Date.now();bkPending=null}
function flushBackup(){if(bkTimer){clearTimeout(bkTimer);bkTimer=null}if(bkPending)writeBackup(bkPending)}
function writeData(d){
  // 화면에서 이미 JSON 글로 보내면 그대로 씀 (5MB 넘는 데이터를 메인에서 다시 들여쓰기 변환하며 멈추지 않게). 객체도 예전처럼 받음
  if(typeof d==='string'){JSON.parse(d)}const s=typeof d==='string'?d:JSON.stringify(d,null,2);
  fs.writeFileSync(FILE()+'.tmp',s);fs.renameSync(FILE()+'.tmp',FILE());
  bkPending=s;const wait=60000-(Date.now()-bkLast);
  if(wait<=0)flushBackup();else if(!bkTimer)bkTimer=setTimeout(()=>{bkTimer=null;if(bkPending)writeBackup(bkPending)},wait);
  return true}
app.on('before-quit',flushBackup);
// 모든 기본 대화상자가 닫힌 뒤 메인 창에 키보드 포커스를 되돌림
function refocusMain(){if(!win||win.isDestroyed())return;try{if(process.platform==='win32'){win.blur();win.focus()}if(fbOn&&fbv)fbv.webContents.focus();else win.webContents.focus()}catch(e){}}
for(const k of ['showOpenDialog','showSaveDialog','showMessageBox']){const f=dialog[k].bind(dialog);dialog[k]=(...a)=>Promise.resolve(f(...a)).finally(()=>setTimeout(refocusMain,0))}
let manualCheck=false,promptShown=false;
function setupUpdater(){
  autoUpdater.autoDownload=true;autoUpdater.autoInstallOnAppQuit=true;
  const send=(s,extra)=>{if(win&&!win.isDestroyed())win.webContents.send('upd',{s,...extra})};
  autoUpdater.on('checking-for-update',()=>send('checking'));
  autoUpdater.on('update-not-available',()=>{send('none');if(manualCheck)dialog.showMessageBox(win,{type:'info',title:'업데이트 확인',message:`최신 버전(v${app.getVersion()})을 사용 중이에요.`,buttons:['확인']});manualCheck=false});
  autoUpdater.on('update-available',i=>send('available',{v:i.version}));
  autoUpdater.on('download-progress',p=>send('progress',{pct:Math.round(p.percent)}));
  autoUpdater.on('error',e=>{send('error',{msg:String(e&&e.message||e)});if(manualCheck)dialog.showMessageBox(win,{type:'warning',title:'업데이트 확인',message:'업데이트를 확인하지 못했어요. 인터넷 연결을 확인해 주세요.',detail:String(e&&e.message||e),buttons:['확인']});manualCheck=false});
  autoUpdater.on('update-downloaded',async i=>{send('ready',{v:i.version});manualCheck=false;if(promptShown)return;promptShown=true;
    const r=await dialog.showMessageBox(win,{type:'question',title:'업데이트',message:'새 버전이 준비됐어요. 지금 재시작해서 업데이트할까요?',detail:`새 버전: v${i.version} (현재 v${app.getVersion()})`,buttons:['지금 재시작','나중에'],defaultId:0,cancelId:1});
    promptShown=false;if(r.response===0)setImmediate(()=>autoUpdater.quitAndInstall(false,true))});
  if(app.isPackaged)setTimeout(()=>autoUpdater.checkForUpdates().catch(()=>{}),3000);
}
ipcMain.handle('checkUpdate',async()=>{if(!app.isPackaged)return {dev:true};manualCheck=true;try{await autoUpdater.checkForUpdates()}catch(e){}return {ok:true}});
// ===== 거래명세서 출력 =====
const os=require('os');
async function renderPDF(html){const w=new BrowserWindow({show:false,webPreferences:{offscreen:false}});const f=path.join(os.tmpdir(),'ijo_stmt_'+Date.now()+'.html');fs.writeFileSync(f,html,'utf8');
  await w.loadFile(f);return {w,f}}
ipcMain.handle('stmtPDF',async(e,html,name)=>{const {w,f}=await renderPDF(html);try{
  const buf=await w.webContents.printToPDF({pageSize:'A4',printBackground:true,margins:{top:0.3,bottom:0.3,left:0.3,right:0.3}});
  let p=process.env.IJO_PDF;if(!p){const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'PDF',extensions:['pdf']}]});if(r.canceled)return null;p=r.filePath}
  fs.writeFileSync(p,buf);if(!process.env.IJO_PDF)shell.openPath(p);return p}finally{w.destroy();fs.rmSync(f,{force:true})}});
// 미리보기: PDF로 저장될 모습 그대로(같은 printToPDF 옵션) 별도 창에 띄움 · 확대/축소는 PDF 뷰어 · Esc로 닫힘
async function previewPDF(html,name,opt){if(!/<title>/i.test(html))html=html.replace(/<head>/i,'<head><title>'+String(name||'').replace(/[&<>]/g,'')+'</title>');const {w,f}=await renderPDF(html);let buf;try{buf=await w.webContents.printToPDF(opt)}finally{w.destroy();fs.rmSync(f,{force:true})}
  const pf=path.join(os.tmpdir(),'ijo_preview_'+Date.now()+'.pdf');fs.writeFileSync(pf,buf);
  const v=new BrowserWindow({width:900,height:1000,parent:win,title:'미리보기 - '+String(name||''),icon:path.join(__dirname,'app','icon.png'),autoHideMenuBar:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  // Esc로 닫기: 숨긴 메뉴의 단축키(PDF 화면 안을 눌러 포커스가 뷰어에 있어도 동작) + 창 자체 키 입력
  const close=()=>{if(!v.isDestroyed())v.close()};
  v.setMenu(Menu.buildFromTemplate([{label:'창',submenu:[{label:'닫기',accelerator:'Escape',click:close}]}]));v.setMenuBarVisibility(false);
  v.webContents.on('before-input-event',(ev,i)=>{if(i.type==='keyDown'&&i.key==='Escape'&&!i.control&&!i.alt&&!i.meta){ev.preventDefault();close()}});
  v.webContents.setWindowOpenHandler(()=>({action:'deny'}));v.on('page-title-updated',ev=>ev.preventDefault());v.on('closed',()=>fs.rmSync(pf,{force:true}));
  await v.loadFile(pf);return true}
ipcMain.handle('stmtPreview',(e,html,name)=>previewPDF(html,name,{pageSize:'A4',printBackground:true,margins:{top:0.3,bottom:0.3,left:0.3,right:0.3}}));
// 청구서 등 pdfSave(htmlPDF)로 저장하는 문서의 미리보기 — htmlPDF와 같은 옵션
ipcMain.handle('htmlPreview',(e,html,name)=>previewPDF(html,name,{pageSize:'A4',printBackground:true,preferCSSPageSize:true}));
ipcMain.handle('stmtPrint',async(e,html)=>{const {w,f}=await renderPDF(html);return new Promise(res=>w.webContents.print({silent:false,printBackground:true,pageSize:'A4'},(ok,err)=>{w.destroy();fs.rmSync(f,{force:true});res(ok?true:(err||false))}))});
// 라벨: 여백 없음 · 100%
ipcMain.handle('labelPrint',async(e,html)=>{const {w,f}=await renderPDF(html);return new Promise(res=>w.webContents.print({silent:false,printBackground:true,pageSize:'A4',margins:{marginType:'none'},scaleFactor:100},(ok,err)=>{w.destroy();fs.rmSync(f,{force:true});res(ok?true:(err||false))}))});
ipcMain.handle('labelPDF',async(e,html,name)=>{const {w,f}=await renderPDF(html);try{
  const buf=await w.webContents.printToPDF({pageSize:'A4',printBackground:true,preferCSSPageSize:true,margins:{top:0,bottom:0,left:0,right:0}});
  let p=process.env.IJO_PDF;if(!p){const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'PDF',extensions:['pdf']}]});if(r.canceled)return null;p=r.filePath}
  fs.writeFileSync(p,buf);if(!process.env.IJO_PDF)shell.openPath(p);return p}finally{w.destroy();fs.rmSync(f,{force:true})}});
ipcMain.handle('htmlPDF',async(e,html,name)=>{const {w,f}=await renderPDF(html);try{
  const buf=await w.webContents.printToPDF({pageSize:'A4',printBackground:true,preferCSSPageSize:true});
  let p=process.env.IJO_PDF;if(!p){const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'PDF',extensions:['pdf']}]});if(r.canceled)return null;p=r.filePath}
  fs.writeFileSync(p,buf);return p}finally{w.destroy();fs.rmSync(f,{force:true})}});
ipcMain.handle('tableXlsx',async(e,title,h,rows,name)=>{const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet(String(title).slice(0,30).replace(/[\\/?*\[\]:]/g,' '));const B={top:{style:'thin'},left:{style:'thin'},bottom:{style:'thin'},right:{style:'thin'}};
  ws.addRow([title]).font={name:'맑은 고딕',size:14,bold:true};ws.addRow([]);const hr=ws.addRow(h);hr.eachCell(c=>{c.font={name:'맑은 고딕',bold:true};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF2F2F2'}};c.border=B;c.alignment={horizontal:'center',vertical:'middle'}});
  rows.forEach(r=>{const x=ws.addRow(r.map(v=>{const n=String(v).replace(/[,₩]/g,'');return /^-?\d+(\.\d+)?$/.test(n)?+n:v}));x.eachCell({includeEmpty:true},c=>{c.border=B;c.font={name:'맑은 고딕'};c.alignment={vertical:'middle',wrapText:true,indent:typeof c.value==='number'?0:1};if(typeof c.value==='number')c.numFmt='#,##0'})});
  ws.columns.forEach((c,i)=>{c.width=Math.min(40,Math.max(10,...rows.map(r=>String(r[i]||'').length*1.6),String(h[i]||'').length*2+4))});
  let p=process.env.IJO_XLSX;if(!p){const rr=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'Excel',extensions:['xlsx']}]});if(rr.canceled)return null;p=rr.filePath}
  await wb.xlsx.writeFile(p);return p});
ipcMain.handle('billXlsx',async(e,d,name)=>{const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('청구내역서',{pageSetup:{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:0.4,right:0.4,top:0.5,bottom:0.5,header:0,footer:0}}});
  ws.columns=[30,13,13,15,13,16,24].map(w=>({width:w}));const thin={style:'thin'},B={top:thin,left:thin,bottom:thin,right:thin},F={name:'맑은 고딕',size:10},N='#,##0',HF='FFF2F2F2';let r=1;
  const put=(R,C,v,o={})=>{const c=ws.getCell(R,C);c.value=v;c.font={...F,...(o.font||{})};c.alignment={vertical:'middle',horizontal:o.h||'center',wrapText:true,indent:(o.h==='left'||o.h==='right')&&o.b?1:0};if(o.fmt)c.numFmt=o.fmt;if(o.fill)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:o.fill}};if(o.b)c.border=B;return c};
  const row=(vals,o={})=>{vals.forEach((v,i)=>put(r,i+1,v,{b:1,...o,...((o.cols||{})[i]||{})}));{const n=Math.max(1,...vals.map((v,i)=>Math.ceil([...String(v==null?'':v)].reduce((t,ch)=>t+(/[\u3131-\uD79D]/.test(ch)?1.8:1),0)/((ws.getColumn(i+1).width||10)+(i===3&&vals[4]===''?ws.getColumn(5).width:0)-2))));ws.getRow(r).height=o.ht||(n>1?n*15+8:24)}r++};
  ws.mergeCells(r,1,r,7);put(r,1,d.title,{font:{size:18,bold:true,underline:true}});ws.getRow(r).height=34;r+=2;
  ws.mergeCells(r,1,r,3);put(r,1,d.client+' 귀하',{h:'left',font:{size:12,bold:true}});ws.mergeCells(r,4,r,7);put(r,4,'세금계산서 발행 일자: '+(d.issue||''),{h:'right'});r+=2;
  put(r,1,'1. 청구 내역',{h:'left',font:{bold:true,size:11}});r++;
  row(['품명','수량(YD)','단가','공급가액','부가세','총액','비고'],{fill:HF,font:{bold:true}});
  const num={h:'right',fmt:N};
  d.lines.forEach(l=>row([l.item+(l.spec?' ('+l.spec+')':''),l.qty||null,l.price||null,l.sup,l.vat,l.tot,l.memo||''],{cols:{0:{h:'left',wrap:1},1:num,2:num,3:num,4:num,5:num,6:{h:'left',wrap:1}}}));
  row(['합 계',d.T.qty||null,'',d.T.sup,d.T.vat,d.T.tot,''],{fill:HF,font:{bold:true},cols:{1:num,3:num,4:num,5:num}});r++;
  put(r,1,'2. 출고 내역',{h:'left',font:{bold:true,size:11}});r++;
  row(['품명','일자','수량(YD)','출고처','','도착지','비고'],{fill:HF,font:{bold:true}});ws.mergeCells(r-1,4,r-1,5);
  d.ships.forEach(s=>{row([s.item,s.date,s.qty,s.from,'',s.dest,s.memo||''],{cols:{0:{h:'left',wrap:1},2:num,6:{h:'left'}}});ws.mergeCells(r-1,4,r-1,5)});
  row(['합 계','',d.ships.reduce((a,s)=>a+(+s.qty||0),0),'','','',''],{fill:HF,font:{bold:true},cols:{2:num}});ws.mergeCells(r-1,4,r-1,5);r+=2;
  const P=d.party||{},foot=[['은 행',P.bank],['예 금 주',P.holder],['계좌번호',P.account],['주 소',P.addr],['청 구 인',P.name],['대 표',(P.ceo||'')+'  (인)']];
  foot.forEach(([k,v])=>{if(k==='주 소')r++;put(r,1,k+':',{h:'left',font:{bold:true}});ws.mergeCells(r,2,r,7);put(r,2,v||'',{h:'left'});ws.getRow(r).height=19;r++});
  let p=process.env.IJO_XLSX;if(!p){const rr=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'Excel',extensions:['xlsx']}]});if(rr.canceled)return null;p=rr.filePath}
  await wb.xlsx.writeFile(p);return p});
ipcMain.handle('stmtXlsx',async(e,s,sup,name)=>{const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('거래명세서',{pageSetup:{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:0.24,right:0.24,top:0.3,bottom:0.3,header:0,footer:0}}});
  const W=[4.4,7.3,5.6,8.4,5.4,8.4,8.4,8.4,5.5,5.4,8.4,8.4,7.3,10.6];ws.columns=W.map(w=>({width:w}));
  const thin={style:'thin'},B={top:thin,left:thin,bottom:thin,right:thin},F={name:'맑은 고딕',size:9};
  const cell=(a,v,o={})=>{const c=ws.getCell(a);c.value=v;c.font={...F,...(o.font||{})};c.alignment={vertical:'middle',horizontal:o.h||'center',wrapText:true};if(o.fmt)c.numFmt=o.fmt;if(o.fill)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:o.fill}};return c};
  const box=(r)=>{const [a,b]=r.split(':');const s1=ws.getCell(a),s2=ws.getCell(b||a);for(let R=s1.row;R<=s2.row;R++)for(let C=s1.col;C<=s2.col;C++)ws.getCell(R,C).border=B};
  const mg=(r,v,o)=>{if(r.includes(':'))ws.mergeCells(r);cell(r.split(':')[0],v,o);box(r)};
  ws.mergeCells('E2:J2');cell('E2','거래명세서(공급자)',{font:{size:16,bold:true,underline:true}});ws.mergeCells('L3:N3');cell('L3',s.date||'',{h:'right'});
  const party=(c0,lab,p,isSup)=>{const C=n=>String.fromCharCode(c0.charCodeAt(0)+n);
    mg(`${C(0)}5:${C(0)}9`,lab,{fill:'FFF2F2F2',font:{bold:true}});mg(`${C(1)}5`,'등록\n번호');mg(`${C(2)}5:${C(6)}5`,p.reg||'',{font:{size:11,bold:true}});
    mg(`${C(1)}6`,'상호');mg(`${C(2)}6:${C(3)}6`,p.name||'');mg(`${C(4)}6`,'성명');mg(`${C(5)}6:${C(6)}6`,p.ceo||'');
    mg(`${C(1)}7:${C(1)}8`,'사업장\n주소');mg(`${C(2)}7:${C(6)}8`,p.addr||'',{h:'left'});
    mg(`${C(1)}9`,'업태');mg(`${C(2)}9:${C(3)}9`,p.biz||'');mg(`${C(4)}9`,'종목');mg(`${C(5)}9:${C(6)}9`,p.type||'')};
  party('A','공급자',sup||{},true);
  // 공급받는자 block is columns H..N (7 cols: H label, I field label, J..N values)
  mg('H5:H9','공급받는자',{fill:'FFF2F2F2',font:{bold:true}});const cu=s.cust||{};
  mg('I5','등록\n번호');mg('J5:N5',cu.reg||'',{font:{size:11,bold:true}});mg('I6','상호');mg('J6:K6',cu.name||'');mg('L6','성명');mg('M6:N6',cu.ceo||'');
  mg('I7:I8','사업장\n주소');mg('J7:N8',cu.addr||'',{h:'left'});mg('I9','업태');mg('J9:K9',cu.biz||'');mg('L9','종목');mg('M9:N9',cu.type||'');
  const H={fill:'FFF2F2F2',font:{bold:true}};
  mg('A11:B11','오 더 번 호',H);mg('C11:G11','품 명  및  규 격',H);mg('H11','절',H);mg('I11','수량\n(YD)',H);mg('J11','단 가',H);mg('K11:L11','금 액',H);mg('M11:N11','비 고',H);
  const lots=s.lots||[],cnt=l=>l.rolls.filter(v=>v!==''&&v!=null).length,sm=l=>l.rolls.reduce((a,v)=>a+(+v||0),0),tc=lots.reduce((a,l)=>a+cnt(l),0),tq=lots.reduce((a,l)=>a+sm(l),0);
  mg('A12:B13',s.orderNo||'');mg('C12:G12',s.item||'');mg('C13:G13',s.spec||'');mg('H12:H13',tc||'');mg('I12:I13',tq||'',{fmt:'#,##0.##'});mg('J12:J13',s.price||'',{fmt:'#,##0.##'});
  mg('K12:L13',s.price&&tq?Math.round(tq*s.price):'',{fmt:'#,##0'});mg('M12:N13',s.note||'');
  mg('A14:A15','LOT NO.',H);mg('B14:B15','COLOR',H);mg('C14:L14','수량(YD)',H);for(let i=0;i<10;i++)mg(ws.getCell(15,3+i).address,i+1,H);mg('M14:M15','절',H);mg('N14:N15','수량(YD)',H);
  const pl=lots.slice(),LL=l=>Math.max(2,Math.ceil((l.rolls||[]).length/10));let tr=pl.reduce((a,l)=>a+LL(l),0);while(tr<24){pl.push(null);tr+=2}
  let r0=16;for(const l of pl){const L=l?LL(l):2,r=r0;
    mg(`A${r}:A${r+L-1}`,l?l.lotNo||'':'');mg(`B${r}:B${r+L-1}`,l?l.color||'':'',{font:{size:(F.size||10)-1}});
    for(let i=0;i<L*10;i++){const v=l?l.rolls[i]:'';mg(ws.getCell(r+Math.floor(i/10),3+i%10).address,v===''||v==null?null:+v,{fmt:'#,##0.##'})}
    if(L>2){mg(`M${r}:M${r+L-2}`,'');mg(`N${r}:N${r+L-2}`,'');mg(`M${r+L-1}`,l&&cnt(l)?cnt(l):'');mg(`N${r+L-1}`,l&&sm(l)?sm(l):'',{fmt:'#,##0.##'})}
    else{mg(`M${r}:M${r+1}`,l&&cnt(l)?cnt(l):'');mg(`N${r}:N${r+1}`,l&&sm(l)?sm(l):'',{fmt:'#,##0.##'})}
    r0+=L}
  let r=r0;ws.mergeCells(`A${r}:N${r}`);ws.getRow(r).height=24;cell(`A${r}`,'납품처: '+(s.dest||''),{h:'left',font:{size:12}});r++;ws.mergeCells(`A${r}:N${r}`);ws.getRow(r).height=24;cell(`A${r}`,'담당자: '+(s.contact||''),{h:'left',font:{size:12}});r++;
  const nl=String(sup&&sup.notice||'').split(/\r?\n/).filter(Boolean);nl.forEach((t,i)=>{cell(`A${r}`,i?'':'주의 :',{h:'left'});ws.mergeCells(`B${r}:N${r}`);cell(`B${r}`,t,{h:'left'});r++});
  const cl=String(sup&&sup.contacts||'').split(/\r?\n/).filter(Boolean);cl.forEach(t=>{ws.mergeCells(`A${r}:K${r}`);cell(`A${r}`,t,{h:'left'});r++});
  ws.mergeCells(`L${r-(cl.length?1:0)}:N${r-(cl.length?1:0)}`);cell(`L${r-(cl.length?1:0)}`,'인수자            (인)',{h:'right'});
  let p=process.env.IJO_XLSX;if(!p){const rr=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'Excel',extensions:['xlsx']}]});if(rr.canceled)return null;p=rr.filePath}
  await wb.xlsx.writeFile(p);return p});
ipcMain.handle('owXlsx',async(e,q,sup,name)=>{const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('작업의뢰서',{pageSetup:{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:1,horizontalCentered:true,margins:{left:0.3,right:0.3,top:0.3,bottom:0.3,header:0,footer:0}}});
  // 예시 양식과 같은 칸 너비·높이 (PDF 양식 app/outwork.js owSheet 와 같은 배치) · G~L = 오른쪽 칸(납품처·가공구분 값·작업 주의 사항·SHIPPING MARK), 결재 칸도 여기에 맞춤
  ws.columns=[6.33,13.25,8.01,11.38,6.52,17.32,5.34,5.63,5.61,5.61,5.63,5.61].map(w=>({width:w}));
  const thin={style:'thin'},B={top:thin,left:thin,bottom:thin,right:thin},F={name:'맑은 고딕',size:9.5};
  const L=c=>String.fromCharCode(64+c);
  const cell=(a,v,o={})=>{const c=ws.getCell(a);c.value=v;c.font={...F,...(o.font||{})};c.alignment={vertical:o.v||'middle',horizontal:o.h||'center',wrapText:o.wrap!==false};if(o.fmt)c.numFmt=o.fmt};
  const box=(r,bd=B)=>{const [a,b]=r.split(':');const s1=ws.getCell(a),s2=ws.getCell(b||a);for(let R=s1.row;R<=s2.row;R++)for(let C=s1.col;C<=s2.col;C++){const c=ws.getCell(R,C),o={...(c.border||{})};if(R===s1.row&&bd.top)o.top=bd.top;if(R===s2.row&&bd.bottom)o.bottom=bd.bottom;if(C===s1.col&&bd.left)o.left=bd.left;if(C===s2.col&&bd.right)o.right=bd.right;c.border=o}};
  const mg=(r,v,o={})=>{if(r.includes(':'))ws.mergeCells(r);cell(r.split(':')[0],v,o);if(!o.nb)box(r,o.bd||B)};
  const LB=(k,d)=>{const v=q.lb&&q.lb[k];return v!=null&&v!==''?v:d};
  const ko=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));return m?m[1]+'년 '+(+m[2])+'월 '+(+m[3])+'일':String(s||'')};
  // 머리: 로고 · 제목
  ws.getRow(1).height=32;ws.getRow(2).height=22;ws.getRow(3).height=12;
  ws.mergeCells('A1:B2');cell('A1','LEEJO',{font:{name:'Arial',size:12,bold:true,color:{argb:'FFFFFFFF'}},wrap:false});for(const a of ['A1','B1','A2','B2'])ws.getCell(a).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF003975'}};ws.getCell('A1').fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF003975'}};
  mg('C1:L2','작 업 의 뢰 서',{nb:1,font:{size:26,bold:true,color:{argb:'FF003975'}}});
  // 받는 곳 · 날짜 · 결재
  ws.getRow(4).height=20;ws.getRow(5).height=26;ws.getRow(6).height=4;
  mg('A4:B4',q.vendor||'',{nb:1,font:{size:12}});ws.getCell('A4').border={bottom:thin};ws.getCell('B4').border={bottom:thin};
  cell('C4',LB('gwh','귀하'),{nb:1,h:'left',font:{size:12}});
  mg('A5:D5',ko(q.date),{nb:1,font:{size:10}});
  const sg=(Array.isArray(q.sign)&&q.sign.length?q.sign:['담당','과장','부장','상무','사장']).slice(0,7).map(x=>String(x==null?'':x)),n=sg.length;
  ws.mergeCells('G4:G5');cell('G4',LB('sign','결\n재'),{font:{size:8.5}});box('G4:G5');
  if(n===5)sg.forEach((x,i)=>{const c=L(8+i);mg(c+'4',x,{font:{size:8}});mg(c+'5','')});
  else{ // 5칸이 아니면 H~L 5개 열을 칸 수만큼 나눠 합침
    const cuts=[8];for(let i=1;i<=n;i++)cuts.push(8+Math.round(i*5/n));
    sg.forEach((x,i)=>{const c1=cuts[i],c2=Math.max(c1,cuts[i+1]-1);for(const rr of [4,5]){if(c2>c1)ws.mergeCells(rr,c1,rr,c2);box(L(c1)+rr+':'+L(c2)+rr)}cell(L(c1)+'4',x,{font:{size:8}});cell(L(c1)+'5','')});
    if(n<5){const c1=cuts[n];if(c1<=12){for(let c=c1;c<=12;c++){ws.getCell(4,c).border={};ws.getCell(5,c).border={}}}}
  }
  // 오더 정보
  ws.getRow(7).height=23;ws.getRow(8).height=23;ws.getRow(9).height=0.1;ws.getRow(9).hidden=true;
  mg('A7',LB('liNo','LI NO.'));mg('B7',q.liNo||'');mg('C7',LB('origin','원발주처'));mg('D7',q.client||'');mg('E7',LB('due','납기일'),{font:{size:8.5}});mg('F7',q.due||'');mg('G7:G8',LB('dest','납품처'));mg('H7:L8',q.dest||'',{font:{size:12,bold:true}});
  mg('A8',LB('poNo','PO NO.'));mg('B8',q.poNo||'');mg('C8',LB('manager','담당자'));mg('D8',q.manager||'',{font:{size:8}});mg('E8',LB('ref','참조'),{font:{size:8.5}});mg('F8',q.ref||'',{font:{size:8}});
  // 품명 · 가공구분
  ws.getRow(10).height=24;
  mg('A10',LB('item','품명'));mg('B10:E10',q.item||'',{font:{bold:true}});mg('F10',LB('procType','가공구분'));mg('G10:L10',q.procName||'',{font:{bold:true}});
  // COLOR
  ws.getRow(11).height=18;
  const ob={top:thin,bottom:thin};
  mg('A11:C11',LB('color','COLOR'),{bd:{...ob,left:thin}});mg('D11',LB('qty','수량'),{bd:ob});mg('E11',LB('unit','단위'),{bd:ob});mg('F11',LB('memo','비고'),{bd:{...ob,right:thin}});mg('G11:L11',LB('notes','작업, 주의 사항'));
  const ls=q.lines||[],nr=Math.max(8,ls.length),R0=12,RT=R0+nr;
  for(let k=0;k<nr;k++){const r=R0+k,l=ls[k]||{},bb=k===nr-1?{bottom:thin}:{};
    ws.getRow(r).height=16;
    mg('A'+r+':C'+r,l.color||'',{bd:{...bb,left:thin}});mg('D'+r,l.qty===''||l.qty==null?null:+l.qty,{fmt:'#,##0.##',bd:bb});mg('E'+r,l.unit||'',{bd:bb});mg('F'+r,l.note||'',{bd:{...bb,right:thin}})}
  const tq=ls.reduce((a,l)=>a+(+l.qty||0),0),tu=[...new Set(ls.filter(l=>l.qty!==''&&l.qty!=null).map(l=>l.unit))];
  ws.getRow(RT).height=16;
  const db={top:{style:'double'},bottom:thin};
  mg('A'+RT+':C'+RT,LB('total','TOTAL'),{bd:{...db,left:thin}});mg('D'+RT,tq||null,{fmt:'#,##0.##',font:{bold:true},bd:db});mg('E'+RT,tq&&tu.length===1?tu[0]:'',{bd:db});mg('F'+RT,'',{bd:{...db,right:thin}});
  const RI=RT+1;ws.getRow(RI).height=100;
  mg('A'+RI+':F'+RI,q.notes||'',{h:'left',v:'top'});
  const work=[q.shrink!==''&&q.shrink!=null?'가공 축: '+q.shrink+'%':'',q.src?'원단 입고처: '+q.src:'',q.work||''].filter(Boolean).join('\n');
  mg('G12:L'+RI,work,{h:'left',v:'top'});
  const RB=RI+1;ws.getRow(RB).height=19;mg('A'+RB+':F'+RB,LB('remarks','비 고'));mg('G'+RB+':L'+RB,LB('mark','SHIPPING MARK'));
  const RM=RB+1,RE=RB+8;for(let r=RM;r<=RE;r++)ws.getRow(r).height=20;
  mg('A'+RM+':F'+RE,q.memo||'',{h:'left',v:'top'});
  const RX=RE+1,RZ=RE+4;for(let r=RX;r<=RZ;r++)ws.getRow(r).height=11.5;
  String(q.terms||'').split(/\r?\n/).filter(x=>x.trim()).forEach((t,i)=>{if(RX+i<=RZ)cell('A'+(RX+i),t,{h:'left',font:{size:7},wrap:false});ws.mergeCells('A'+(RX+i)+':F'+(RX+i))});
  for(let r=RX;r<=RZ;r++)box('A'+r+':F'+r,{left:thin,right:thin,...(r===RZ?{bottom:thin}:{})});
  mg('G'+RM+':L'+RZ,q.mark||'',{font:{size:12}});
  ws.getRow(RZ+1).height=18;mg('G'+(RZ+1)+':L'+(RZ+1),(sup&&sup.name)||'',{nb:1,h:'right',font:{size:10,bold:true}});
  let p=process.env.IJO_XLSX;if(!p){const rr=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'Excel',extensions:['xlsx']}]});if(rr.canceled)return null;p=rr.filePath}
  await wb.xlsx.writeFile(p);return p});
ipcMain.handle('importSupplierXlsx',async()=>{const r=await dialog.showOpenDialog(win,{filters:[{name:'Excel',extensions:['xlsx']}],properties:['openFile']});if(r.canceled||!r.filePaths[0])return null;
  const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(r.filePaths[0]);const ws=wb.getWorksheet('양식')||wb.worksheets[0];
  const v=a=>{const c=ws.getCell(a).value;if(c==null)return '';if(typeof c==='object'){if(c.richText)return c.richText.map(t=>t.text).join('');if('result' in c)return String(c.result??'');if(c.text)return c.text}return String(c).trim()};
  return {reg:v('C5'),name:v('C6'),ceo:v('F6'),addr:v('C7'),biz:v('C9'),type:v('F9'),notice:[v('B40'),v('B41')].filter(Boolean).join('\n'),
    contacts:[v('A42'),v('A43')].filter(Boolean).map(t=>t.replace(/\s*인수자\s*\(인\)\s*$/,'').trimEnd()).join('\n')}});
ipcMain.handle('webSearch',(e,en,q)=>{q=String(q||'').trim().slice(0,500);const B={google:'https://www.google.com/search?q='}[en];if(!B||!q)return false;const u=B+encodeURIComponent(q);if(!u.startsWith(B))return false;if(process.env.IJO_SHOT){console.log('WEBSEARCH '+u);return true}return shell.openExternal(u).then(()=>true)});
ipcMain.handle('openExternal',(e,u)=>{if(/^(https?:|mailto:)/i.test(String(u)))return shell.openExternal(String(u))});
ipcMain.handle('copyText',(e,t)=>{require('electron').clipboard.writeText(String(t))});
// 첨부 파일 공통: PDF + 이미지(JPG·PNG·WEBP·GIF)
const ATT_EXT=/\.(pdf|jpe?g|png|webp|gif)$/i,ATT_IMG=['jpg','jpeg','png','webp','gif'];
const ATT_FILTERS=[{name:'PDF·이미지',extensions:['pdf',...ATT_IMG]},{name:'PDF',extensions:['pdf']},{name:'이미지',extensions:ATT_IMG}];
const attSaveFilter=a=>{const x=path.extname(a).slice(1).toLowerCase();return [x==='pdf'?{name:'PDF',extensions:['pdf']}:{name:'이미지',extensions:[x]}]};
const QS_EXT=/\.(pdf|jpe?g|png|webp|gif|hwpx?)$/i;
const WF=()=>path.join(DIR(),'workorders');
function wfAbs(rel){const a=path.resolve(WF(),String(rel||''));if(!a.startsWith(path.resolve(WF())+path.sep))throw new Error('잘못된 경로');return a}
ipcMain.handle('wfPick',async(e,k)=>{const r=await dialog.showOpenDialog(win,{filters:k==='qs'?[{name:'규격서',extensions:['pdf','hwp','hwpx',...ATT_IMG]}]:ATT_FILTERS,properties:['openFile','multiSelections']});return r.canceled?[]:r.filePaths});
ipcMain.handle('wfAttach',(e,oid,src)=>{oid=String(oid).replace(/[^\w-]/g,'');src=String(src);if(!oid||!(ATT_EXT.test(src)||oid.startsWith('qs-')&&QS_EXT.test(src))||!fs.statSync(src).isFile())throw new Error('PDF·이미지 파일이 아닙니다');
  const dir=path.join(WF(),oid);fs.mkdirSync(dir,{recursive:true});const ext=path.extname(src),base=path.basename(src,ext).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')||'작업의뢰서';
  let name=base+ext,i=2;while(fs.existsSync(path.join(dir,name)))name=`${base} (${i++})${ext}`;fs.copyFileSync(src,path.join(dir,name));
  return {id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),name,path:oid+'/'+name}});
ipcMain.handle('wfOpenExt',async(e,rel)=>{const a=wfAbs(rel);if(!fs.existsSync(a))return false;if(process.env.IJO_SHOT)return true;const r=await shell.openPath(a);return !r});
ipcMain.handle('wfPreview',(e,rel,name)=>{const a=wfAbs(rel);if(!fs.existsSync(a))return false;
  const w=new BrowserWindow({width:900,height:1000,parent:win,title:'미리보기 - '+String(name||''),icon:path.join(__dirname,'app','icon.png'),autoHideMenuBar:true,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  w.setMenu(null);w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.loadFile(a);w.on('page-title-updated',ev=>ev.preventDefault());return true});
ipcMain.handle('wfSaveAs',async(e,rel,name)=>{const a=wfAbs(rel);if(!fs.existsSync(a))return false;const r=process.env.IJO_SHOT&&process.env.IJO_SAVEAS?{filePath:process.env.IJO_SAVEAS}:await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),path.basename(String(name||path.basename(a)))),filters:attSaveFilter(a)});
  if(r.canceled||!r.filePath)return null;fs.copyFileSync(a,r.filePath);return r.filePath});
ipcMain.handle('wfDelete',(e,rel)=>{const a=wfAbs(rel);fs.rmSync(a,{force:true});try{fs.rmdirSync(path.dirname(a))}catch(e){}return true});
// ===== 출고별 거래명세서 PDF·이미지 =====
const SS=()=>path.join(DIR(),'statements');
function ssAbs(rel){const a=path.resolve(SS(),String(rel||''));if(!a.startsWith(path.resolve(SS())+path.sep))throw new Error('잘못된 경로');return a}
ipcMain.handle('ssPick',async()=>{const r=await dialog.showOpenDialog(win,{filters:ATT_FILTERS,properties:['openFile']});return r.canceled?null:r.filePaths[0]||null});
ipcMain.handle('ssAttach',(e,oid,src)=>{oid=String(oid).replace(/[^\w-]/g,'');src=String(src);if(!oid||!ATT_EXT.test(src)||!fs.statSync(src).isFile())throw new Error('PDF·이미지 파일이 아닙니다');
  const dir=path.join(SS(),oid);fs.mkdirSync(dir,{recursive:true});const ext=path.extname(src),base=path.basename(src,ext).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')||'거래명세서';
  let name=base+ext,i=2;while(fs.existsSync(path.join(dir,name)))name=`${base} (${i++})${ext}`;fs.copyFileSync(src,path.join(dir,name));
  return {id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),name,path:oid+'/'+name}});
ipcMain.handle('ssPreview',(e,rel,name)=>{const a=ssAbs(rel);if(!fs.existsSync(a))return false;
  const w=new BrowserWindow({width:900,height:1000,parent:win,title:'미리보기 - '+String(name||''),icon:path.join(__dirname,'app','icon.png'),autoHideMenuBar:true,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  w.setMenu(null);w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.loadFile(a);w.on('page-title-updated',ev=>ev.preventDefault());return true});
ipcMain.handle('ssSaveAs',async(e,rel,name)=>{const a=ssAbs(rel);if(!fs.existsSync(a))return false;const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),path.basename(String(name||path.basename(a)))),filters:attSaveFilter(a)});
  if(r.canceled||!r.filePath)return null;fs.copyFileSync(a,r.filePath);return r.filePath});
ipcMain.handle('ssDelete',(e,rel)=>{const a=ssAbs(rel);fs.rmSync(a,{force:true});try{fs.rmdirSync(path.dirname(a))}catch(e){}return true});
// ===== 거래처(회사)별 사업자등록증 (PDF·이미지) =====
const BR=()=>path.join(DIR(),'bizreg'),BR_EXT=ATT_EXT;
function brAbs(rel){const a=path.resolve(BR(),String(rel||''));if(!a.startsWith(path.resolve(BR())+path.sep))throw new Error('잘못된 경로');return a}
ipcMain.handle('brPick',async()=>{const r=await dialog.showOpenDialog(win,{filters:ATT_FILTERS,properties:['openFile']});return r.canceled?null:r.filePaths[0]||null});
ipcMain.handle('brAttach',(e,src)=>{src=String(src);if(!BR_EXT.test(src)||!fs.statSync(src).isFile())throw new Error('PDF·이미지 파일만 첨부할 수 있어요');
  const id=Date.now().toString(36)+Math.random().toString(36).slice(2,7),dir=path.join(BR(),id);fs.mkdirSync(dir,{recursive:true});
  const ext=path.extname(src),name=(path.basename(src,ext).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')||'사업자등록증')+ext;fs.copyFileSync(src,path.join(dir,name));
  return {id,name,path:id+'/'+name}});
// 명함 미리보기(상세 창): 이미지 파일만 data URL로 (10MB까지)
ipcMain.handle('brThumb',(e,rel)=>{const a=brAbs(rel),m={'.jpg':'jpeg','.jpeg':'jpeg','.png':'png','.webp':'webp','.gif':'gif'}[path.extname(a).toLowerCase()];if(!m||!fs.existsSync(a)||fs.statSync(a).size>10*1024*1024)return '';return `data:image/${m};base64,`+fs.readFileSync(a).toString('base64')});
ipcMain.handle('brPreview',(e,rel,name,ttl)=>{const a=brAbs(rel);if(!fs.existsSync(a))return false;
  const w=new BrowserWindow({width:900,height:1000,parent:win,title:(ttl==='명함'?'명함':'사업자등록증')+' - '+String(name||''),icon:path.join(__dirname,'app','icon.png'),autoHideMenuBar:true,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  w.setMenu(null);w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.loadFile(a);w.on('page-title-updated',ev=>ev.preventDefault());return true});
ipcMain.handle('brSaveAs',async(e,rel,name)=>{const a=brAbs(rel);if(!fs.existsSync(a))return false;const r=process.env.IJO_SHOT&&process.env.IJO_SAVEAS?{filePath:process.env.IJO_SAVEAS}:await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),path.basename(String(name||path.basename(a)))),filters:attSaveFilter(a)});
  if(r.canceled||!r.filePath)return null;fs.copyFileSync(a,r.filePath);return r.filePath});
ipcMain.handle('brDelete',(e,rel)=>{const a=brAbs(rel);fs.rmSync(a,{force:true});try{fs.rmdirSync(path.dirname(a))}catch(e){}return true});
// ===== 수량 가져오기: 오프라인 OCR (tesseract.js 워커 + 번들된 eng 데이터, 네트워크 사용 안 함) =====
const unp=p=>p.replace(/app\.asar([\\/])/,'app.asar.unpacked$1');
let ocrW=null;
function ocrWorker(){if(ocrW)return ocrW;const T=require('tesseract.js'),{pathToFileURL}=require('url');
  ocrW=T.createWorker('eng',1,{workerPath:unp(path.join(__dirname,'ocr-worker.js')),langPath:pathToFileURL(unp(path.join(__dirname,'app','vendor','tessdata'))).href,cacheMethod:'none',gzip:false}).catch(e=>{ocrW=null;throw e});return ocrW}
function ocrToks(d){const o=[];for(const b of d.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[])for(const x of l.words||[])o.push({t:x.text,x0:x.bbox.x0,y0:x.bbox.y0,x1:x.bbox.x1,y1:x.bbox.y1,c:x.confidence});return o}
ipcMain.handle('lotOcr',async(e,bytes)=>{const buf=Buffer.from(bytes),w=await ocrWorker();
  await w.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:'',preserve_interword_spaces:'1'});const words=ocrToks((await w.recognize(buf,{},{blocks:true})).data);
  await w.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:'0123456789,.-'});const digits=ocrToks((await w.recognize(buf,{},{blocks:true})).data).filter(k=>/\d/.test(k.t));
  await w.setParameters({tessedit_pageseg_mode:'6'});const d6=ocrToks((await w.recognize(buf,{},{blocks:true})).data).filter(k=>/^[\d,.]+$/.test(k.t));
  return {words,digits,digits6:d6}});
app.on('will-quit',()=>{if(ocrW)ocrW.then(w=>w.terminate()).catch(()=>{})});
// ===== 백업용 첨부 파일 (base64) =====
const attAbs=(k,rel)=>k==='ss'?ssAbs(rel):k==='br'?brAbs(rel):k==='dc'?dcAbs(rel):wfAbs(rel);
// ===== 서류 보관함: 직접 추가한 서류 (docs 폴더) + 다른 카테고리 첨부 파일 공통 열기 =====
const DC=()=>path.join(DIR(),'docs');
function dcAbs(rel){const a=path.resolve(DC(),String(rel||''));if(!a.startsWith(path.resolve(DC())+path.sep))throw new Error('잘못된 경로');return a}
ipcMain.handle('dcPick',async()=>{const r=await dialog.showOpenDialog(win,{filters:ATT_FILTERS,properties:['openFile','multiSelections']});return r.canceled?[]:r.filePaths});
// 앱을 열 때: 목록에 없는 직접 추가 서류 폴더 정리 (3일 지난 것만 — 같은 세션의 Ctrl+Z로 되살릴 수 있게 지울 때는 파일을 남겨 둠)
ipcMain.handle('dcGc',(e,keep)=>{const K=new Set((Array.isArray(keep)?keep:[]).map(p=>String(p).split('/')[0]));let n=0;
  try{for(const d of fs.readdirSync(DC())){if(K.has(d))continue;const a=path.join(DC(),d);const st=fs.statSync(a);if(st.isDirectory()&&Date.now()-st.mtimeMs>3*864e5){fs.rmSync(a,{recursive:true,force:true});n++}}}catch(err){}return n});
ipcMain.handle('fileOpen',async(e,k,rel)=>{let a;try{a=attAbs(k,rel)}catch(err){return false}if(!fs.existsSync(a))return false;if(process.env.IJO_SHOT){console.log('FILEOPEN '+k+' '+rel);return true}return !(await shell.openPath(a))});
ipcMain.handle('fileReveal',(e,k,rel)=>{let a;try{a=attAbs(k,rel)}catch(err){return false}if(!fs.existsSync(a))return false;if(process.env.IJO_SHOT){console.log('FILEREVEAL '+k+' '+rel);return true}shell.showItemInFolder(a);return true});
ipcMain.handle('attRead',(e,k,rel)=>{try{const a=attAbs(k,rel);return fs.existsSync(a)?fs.readFileSync(a).toString('base64'):null}catch(err){return null}});
// ===== 시험성적서 원본 PDF: 고르기 · 기준 기입 · 저장 =====
ipcMain.handle('trpPick',async(e)=>{const r=process.env.IJO_SHOT&&process.env.IJO_TRP?{filePaths:[process.env.IJO_TRP]}:await dialog.showOpenDialog(dlgParent(e),{filters:[{name:'PDF',extensions:['pdf']}],properties:['openFile']});
  const f=!r.canceled&&r.filePaths[0];if(!f||!/\.pdf$/i.test(f)||!fs.statSync(f).isFile())return null;return {path:f,name:path.basename(f),b64:fs.readFileSync(f).toString('base64')}});
// 시험분석료 정리: 청구내역서 PDF 고르기 · 총무팀 엑셀(새 파일 / 기존 파일에 시트 추가)
ipcMain.handle('trfeePick',async(e)=>{const r=process.env.IJO_SHOT&&process.env.IJO_TRFEE?{filePaths:process.env.IJO_TRFEE.split('|')}:await dialog.showOpenDialog(dlgParent(e),{filters:[{name:'PDF',extensions:['pdf']}],properties:['openFile','multiSelections']});
  if(r.canceled)return null;return (r.filePaths||[]).filter(f=>/\.pdf$/i.test(f)&&fs.statSync(f).isFile()).slice(0,60).map(f=>({name:path.basename(f),b64:fs.readFileSync(f).toString('base64')}))});
ipcMain.handle('trfeeXlsxRead',async(e)=>{const r=process.env.IJO_SHOT&&process.env.IJO_TRFEE_IMPORT?{filePaths:[process.env.IJO_TRFEE_IMPORT]}:await dialog.showOpenDialog(dlgParent(e),{filters:[{name:'Excel',extensions:['xlsx']}],properties:['openFile']});
  const f=!r.canceled&&r.filePaths[0];if(!f||!/\.xlsx$/i.test(f)||!fs.statSync(f).isFile())return null;
  try{return {name:path.basename(f),months:await require('./trfeexlsx.js').readBook(f)}}catch(err){return {error:trfeeBusy(err)}}});
const trfeeBusy=err=>/EBUSY|EPERM|EACCES/.test(String(err&&err.code||err))?'엑셀에서 파일을 닫고 다시 해 주세요.':String(err&&err.message||err);
ipcMain.handle('trfeeXlsxNew',async(e,d,name)=>{name=path.basename(String(name||'시험분석료.xlsx')).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');
  const r=process.env.IJO_SHOT&&process.env.IJO_SAVEAS?{filePath:process.env.IJO_SAVEAS}:await dialog.showSaveDialog(dlgParent(e),{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'Excel',extensions:['xlsx']}]});
  if(r.canceled||!r.filePath)return null;try{const wb=await require('./trfeexlsx.js').newBook(d||{});await wb.xlsx.writeFile(r.filePath);return {path:r.filePath}}catch(err){return {error:trfeeBusy(err)}}});
const trfeeBooks=new Set();
ipcMain.handle('trfeeBookPick',async(e)=>{const r=process.env.IJO_SHOT&&process.env.IJO_TRFEE_BOOK?{filePaths:[process.env.IJO_TRFEE_BOOK]}:await dialog.showOpenDialog(dlgParent(e),{filters:[{name:'Excel',extensions:['xlsx']}],properties:['openFile']});
  const f=!r.canceled&&r.filePaths[0];if(!f||!/\.xlsx$/i.test(f)||!fs.statSync(f).isFile())return null;
  try{const sheets=await require('./trfeexlsx.js').sheets(f);trfeeBooks.add(f);return {path:f,name:path.basename(f),sheets}}catch(err){return {error:trfeeBusy(err)}}});
ipcMain.handle('trfeeAppend',async(e,f,d,replace)=>{f=String(f||'');if(!trfeeBooks.has(f))return {error:'파일을 다시 골라 주세요.'};
  try{return await require('./trfeexlsx.js').append(f,d||{},!!replace)}catch(err){return {error:trfeeBusy(err)}}});
ipcMain.handle('trpStamp',async(e,b64,plan,opt={})=>{let front=null;if(opt.front){const {w,f}=await renderPDF(String(opt.front));try{front=await w.webContents.printToPDF({pageSize:'A4',printBackground:true,preferCSSPageSize:true})}finally{w.destroy();fs.rmSync(f,{force:true})}}
  const out=await require('./trpstamp.js').stamp(Buffer.from(String(b64||''),'base64'),plan||{},{subset:opt.subset!==false,front});return Buffer.from(out).toString('base64')});
ipcMain.handle('trpSaveAs',async(e,b64,name)=>{name=path.basename(String(name||'시험성적서_기준.pdf')).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');
  const r=process.env.IJO_SHOT&&process.env.IJO_SAVEAS?{filePath:process.env.IJO_SAVEAS}:await dialog.showSaveDialog(dlgParent(e),{defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'PDF',extensions:['pdf']}]});
  if(r.canceled||!r.filePath)return null;fs.writeFileSync(r.filePath,Buffer.from(String(b64||''),'base64'));return r.filePath});
ipcMain.handle('attWrite',(e,k,rel,b64)=>{const a=attAbs(k,rel);if(!(ATT_EXT.test(a)||k==='wf'&&/^qs-/.test(String(rel))&&QS_EXT.test(a)))throw new Error('PDF·이미지만 복원');fs.mkdirSync(path.dirname(a),{recursive:true});fs.writeFileSync(a,Buffer.from(String(b64||''),'base64'));return true});
ipcMain.on('load',e=>{e.returnValue=readData()});
ipcMain.handle('save',(e,d)=>writeData(d));
ipcMain.handle('info',()=>({file:FILE(),backups:BK(),version:app.getVersion()}));
ipcMain.handle('openFolder',()=>shell.openPath(DIR()));
// 저장·열기 창은 앱 창에 붙여 띄움(부모 없이 띄우면 Windows에서 창 뒤에 숨어 '아무것도 안 뜨는' 것처럼 보일 수 있음)
const dlgParent=e=>BrowserWindow.fromWebContents(e.sender)||win;
ipcMain.handle('saveFile',async(e,name,content)=>{const ext=path.extname(String(name)).slice(1).toLowerCase();
  const r=process.env.IJO_SHOT&&process.env.IJO_SAVEAS?{filePath:process.env.IJO_SAVEAS}:await dialog.showSaveDialog(dlgParent(e),{defaultPath:path.join(app.getPath('documents'),name),filters:ext?[{name:ext==='json'?'JSON 백업':ext.toUpperCase(),extensions:[ext]}]:[]});
  if(r.canceled||!r.filePath)return null;fs.writeFileSync(r.filePath,content,'utf8');return r.filePath});
ipcMain.handle('openFile',async(e)=>{const r=process.env.IJO_SHOT&&process.env.IJO_OPEN?{filePaths:[process.env.IJO_OPEN]}:await dialog.showOpenDialog(dlgParent(e),{filters:[{name:'JSON 백업',extensions:['json']}],properties:['openFile']});
  if(r.canceled||!r.filePaths[0])return null;return fs.readFileSync(r.filePaths[0],'utf8')});
// ===== Ctrl+F 찾기 막대: 별도 WebContentsView(오른쪽 위)에 띄워서 입력란 글자가 검색 결과에 섞이지 않게 =====
let fbv=null,fbOn=false;
const fbRect=()=>{const [w]=win.getContentSize();return {x:Math.max(0,w-392),y:6,width:380,height:44}};
function fbKey(e,i){if(i.type!=='keyDown')return;const k=String(i.key||'').toLowerCase();
  if((i.control||i.meta)&&!i.alt&&k==='f'){e.preventDefault();fbShow()}
  else if(k==='f3'){e.preventDefault();fbShow()}}
function fbShow(){if(!win||win.isDestroyed())return;
  if(!fbv){fbv=new WebContentsView({webPreferences:{preload:path.join(__dirname,'findbar-preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
    fbv.setBackgroundColor('#00000000');fbv.webContents.on('before-input-event',fbKey);fbv.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    fbv.webContents.loadFile(path.join(__dirname,'app','findbar.html'));fbv.webContents.once('did-finish-load',()=>{if(fbOn){fbv.webContents.focus();fbv.webContents.send('fb-focus')}})}
  if(!fbOn){win.contentView.addChildView(fbv);fbOn=true;win.webContents.send('fb-state',true)}
  fbv.setBounds(fbRect());fbv.webContents.focus();if(!fbv.webContents.isLoading())fbv.webContents.send('fb-focus')}
function fbHide(){if(!fbOn)return;fbOn=false;win.webContents.stopFindInPage('keepSelection');win.contentView.removeChildView(fbv);win.webContents.send('fb-state',false);win.webContents.focus()}
ipcMain.on('fb-find',(e,q,fwd,follow)=>{if(!win||!fbv||e.sender!==fbv.webContents)return;
  if(!q){win.webContents.stopFindInPage('clearSelection');fbv.webContents.send('fb-res',{i:0,n:0});return}
  win.webContents.findInPage(q,{forward:fwd,findNext:!follow,matchCase:false})});
ipcMain.on('fb-close',e=>{if(fbv&&e.sender===fbv.webContents)fbHide()});
ipcMain.handle('fbOpen',()=>fbShow());
ipcMain.on('fb-rerun',()=>{if(fbOn&&fbv)fbv.webContents.send('fb-rerun')});
if(!app.requestSingleInstanceLock())app.quit();
let win;
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.whenReady().then(()=>{
  Menu.setApplicationMenu(null);
  win=new BrowserWindow({width:1400,height:900,minWidth:1000,minHeight:650,title:'LEEJO 영업관리',icon:path.join(__dirname,'app','icon.png'),
    backgroundColor:'#f3f5f9',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false}});
  setupUpdater();
  win.loadFile(path.join(__dirname,'app','index.html'));
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('before-input-event',fbKey);
  // Windows: 기본 대화상자(파일 선택·알림 등)가 닫히거나 다른 창에서 돌아왔을 때 입력란에 글자가 안 들어가는 문제 방지
  win.on('focus',()=>{if(!win.isDestroyed()&&!fbOn)win.webContents.focus()});
  win.webContents.on('found-in-page',(e,r)=>{if(fbv&&fbOn)fbv.webContents.send('fb-res',{i:r.activeMatchOrdinal||0,n:r.matches||0})});
  win.on('resize',()=>{if(fbOn)fbv.setBounds(fbRect())});
  if(process.env.IJO_SHOT){win.webContents.on('console-message',(e,l,m)=>console.log('[renderer]',m));
    win.webContents.on('did-finish-load',()=>setTimeout(async()=>{
      const errs=await win.webContents.executeJavaScript('window.__errs||[]');console.log('ERRORS:',JSON.stringify(errs));
      for(const ent of (process.env.IJO_PAGES||'dashboard=go("dash")').split(process.env.IJO_SEP||';')){const [fn,js]=ent.split(/=(.*)/s);await win.webContents.executeJavaScript(js);await new Promise(r=>setTimeout(r,400));
        const img=await win.webContents.capturePage();fs.mkdirSync(process.env.IJO_SHOT,{recursive:true});fs.writeFileSync(path.join(process.env.IJO_SHOT,fn+'.png'),img.toPNG())}
      console.log('ERRORS2:',JSON.stringify(await win.webContents.executeJavaScript('window.__errs||[]')));app.quit()},1200))}
});
app.on('window-all-closed',()=>app.quit());
// 생산 관리 엑셀 가져오기: 파일 선택 → 행 배열(문자열)로 반환. 엑셀 날짜 셀은 YYYY-MM-DD 로 변환
function csvRows(t){const R=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){r.push(f);f=''}else if(c==='\n'){r.push(f.replace(/\r$/,''));R.push(r);r=[];f=''}else f+=c}if(f||r.length){r.push(f);R.push(r)}return R}
ipcMain.handle('ordImportPick',async()=>{const r=await dialog.showOpenDialog(win,{filters:[{name:'Excel / CSV',extensions:['xlsx','csv']}],properties:['openFile']});if(r.canceled||!r.filePaths[0])return null;
  const f=r.filePaths[0],name=path.basename(f);
  if(/\.csv$/i.test(f)){let t=fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');return {name,rows:csvRows(t)}}
  const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(f);const ws=wb.worksheets[0];if(!ws)return {name,rows:[]};
  const p2=n=>String(n).padStart(2,'0'),cv=v=>{if(v==null)return '';if(v instanceof Date)return `${v.getUTCFullYear()}-${p2(v.getUTCMonth()+1)}-${p2(v.getUTCDate())}`;if(typeof v==='object'){if('result' in v)return cv(v.result);if(v.richText)return v.richText.map(x=>x.text).join('');if('text' in v)return String(v.text);return ''}return String(v)};
  const rows=[];ws.eachRow({includeEmpty:false},row=>{const a=[];for(let i=1;i<=ws.columnCount;i++)a.push(cv(row.getCell(i).value).trim());rows.push(a)});return {name,rows}});
ipcMain.handle('salesImportPick',async()=>{let f=process.env.IJO_SALES_XLSX;if(!f){const r=await dialog.showOpenDialog(win,{filters:[{name:'Excel / CSV',extensions:['xlsx','csv']}],properties:['openFile']});if(r.canceled||!r.filePaths[0])return null;f=r.filePaths[0]}
  return {name:path.basename(f),...await salesBook(f)}});
async function salesBook(f){if(/\.csv$/i.test(f))return {sheets:[{name:'CSV',rows:csvRows(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))}]};
  const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(f);
  const p2=n=>String(n).padStart(2,'0'),cv=v=>{if(v==null)return '';if(v instanceof Date)return `${v.getUTCFullYear()}-${p2(v.getUTCMonth()+1)}-${p2(v.getUTCDate())}`;if(typeof v==='object'){if('result' in v)return v.result&&typeof v.result==='object'&&v.result.error?'':cv(v.result);if(v.formula||v.sharedFormula)return '';if(v.richText)return v.richText.map(x=>x.text).join('');if('text' in v)return String(v.text);return ''}return String(v)};
  const sheets=wb.worksheets.map(ws=>{const rows=[];ws.eachRow({includeEmpty:false},row=>{const a=[];for(let i=1;i<=ws.columnCount;i++)a.push(cv(row.getCell(i).value).trim());rows.push(a)});return {name:ws.name,rows}});return {sheets}}
// 재고 엑셀 가져오기: 모든 시트를 행 배열로 (숫자 칸은 숫자 그대로, 빈 행도 자리 유지)
ipcMain.handle('stockImportPick',async()=>{let f=process.env.IJO_STOCK_XLSX;if(!f){const r=await dialog.showOpenDialog(win,{filters:[{name:'Excel',extensions:['xlsx']}],properties:['openFile']});if(r.canceled||!r.filePaths[0])return null;f=r.filePaths[0]}
  const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(f);
  const cv=v=>{if(v==null)return '';if(typeof v==='number')return v;if(v instanceof Date)return v.toISOString().slice(0,10);if(typeof v==='object'){if('result' in v)return v.result&&typeof v.result==='object'&&v.result.error?'':cv(v.result);if(v.formula||v.sharedFormula)return '';if(v.richText)return v.richText.map(x=>x.text).join('');if('text' in v)return String(v.text);return ''}return String(v)};
  const sheets=wb.worksheets.map(ws=>{const rows=[];for(let i=1;i<=ws.rowCount;i++){const row=ws.getRow(i),a=[];for(let j=1;j<=Math.max(12,ws.columnCount);j++){const v=cv(row.getCell(j).value);a.push(typeof v==='number'?v:String(v).replace(/\u3000/g,' ').trim())}rows.push(a)}return {name:ws.name,rows}});
  return {name:path.basename(f),sheets}});
// 재고 엑셀 저장: 현황표와 같은 배치 (A열 여백, B~J 9칸, B1 제목, J2 수정 일시, 4행 머리글)
ipcMain.handle('stockXlsx',async(e,d,name)=>{const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('가공지재고');d=d||{};
  ws.columns=[2.2,21.7,21.5,15.6,60.2,16.9,12.4,7,19.6,27].map(w=>({width:w}));
  const F={name:'돋움',size:11},thin={style:'thin'},B={top:thin,left:thin,bottom:thin,right:thin},NF='#,##0.###';
  ws.mergeCells('B1:J1');const t=ws.getCell('B1');t.value='재고 현황표';t.font={name:'돋움',size:20,bold:true};t.alignment={horizontal:'center',vertical:'middle'};ws.getRow(1).height=36;
  const u=ws.getCell('J2');if(d.updated)u.value='수정 일시: '+d.updated;u.font={name:'돋움',size:12};u.alignment={horizontal:'right',vertical:'middle'};ws.getRow(2).height=25.8;
  const H=['오더번호','품명','품명2','원단명','색상','재고량','단위','보관장소','비고'],hr=4;
  H.forEach((h,i)=>{const c=ws.getCell(hr,i+2);c.value=h;c.font={...F,size:12,bold:true};c.alignment={horizontal:'center',vertical:'middle'};c.border={...B,bottom:{style:'medium'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF2F2F2'}}});
  (d.rows||[]).forEach((r,k)=>{r.forEach((v,i)=>{const c=ws.getCell(hr+1+k,i+2);c.value=v===''||v==null?null:v;c.font=F;c.border=B;c.alignment={vertical:'middle',horizontal:i===5||i===6?'center':undefined,wrapText:true};if(i===5&&typeof v==='number')c.numFmt=NF})});
  ws.views=[{state:'frozen',ySplit:hr}];
  let p=process.env.IJO_SHOT&&process.env.IJO_SAVEAS?process.env.IJO_SAVEAS:null;if(!p){const rr=await dialog.showSaveDialog(dlgParent(e),{defaultPath:path.join(app.getPath('documents'),path.basename(String(name||'재고.xlsx'))),filters:[{name:'Excel',extensions:['xlsx']}]});if(rr.canceled)return null;p=rr.filePath}
  await wb.xlsx.writeFile(p);return p});
ipcMain.handle('priceImportPick',async()=>{let f=process.env.IJO_PRICE_XLSX;if(!f){const r=await dialog.showOpenDialog(win,{filters:[{name:'Excel',extensions:['xlsx']}],properties:['openFile']});if(r.canceled||!r.filePaths[0])return null;f=r.filePaths[0]}
  return {name:path.basename(f),...await priceBook(f)}});
async function priceBook(f){const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(f);
  const cv=v=>{if(v==null)return '';if(v instanceof Date)return v.toISOString().slice(0,10);if(typeof v==='object'){if('result' in v)return v.result&&typeof v.result==='object'?(v.result.error?'':cv(v.result)):cv(v.result);if(v.formula||v.sharedFormula)return '';if(v.richText)return v.richText.map(x=>x.text).join('');if('text' in v)return String(v.text);return ''}return String(v)};
  const sheets=wb.worksheets.map(ws=>{const rows=[];for(let i=1;i<=ws.rowCount;i++){const row=ws.getRow(i),a=[];for(let j=1;j<=Math.max(22,ws.columnCount);j++){const c=row.getCell(j),v=c.value;a.push([cv(v).trim(),v&&typeof v==='object'&&(v.formula||v.sharedFormula)?String(c.formula||v.formula||''):''])}rows.push(a)}return {name:ws.name,rows}});return {sheets}}
// 입찰 / 계약 엑셀 가져오기: 모든 시트를 셀 값 배열로 (날짜는 YYYY-MM-DD, 수식은 계산 결과)
ipcMain.handle('bidImportPick',async()=>{let f=process.env.IJO_SHOT&&process.env.IJO_BID_XLSX;if(!f){const r=await dialog.showOpenDialog(win,{filters:[{name:'Excel',extensions:['xlsx']}],properties:['openFile']});if(r.canceled||!r.filePaths[0])return null;f=r.filePaths[0]}
  const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(f);
  const cv=v=>{if(v==null)return '';if(typeof v==='object'){if(v instanceof Date)return v.toISOString().slice(0,10);if('result' in v)return cv(v.result);if(v.error)return '';if(v.richText)return v.richText.map(x=>x.text).join('');if('text' in v)return cv(v.text);if(v.hyperlink)return String(v.hyperlink);return ''}return typeof v==='number'?v:String(v)};
  const sheets=[];wb.eachSheet(ws=>{const rows=[];for(let r=1;r<=ws.rowCount;r++){const row=ws.getRow(r),a=[];for(let c=1;c<=Math.max(ws.columnCount,1);c++){const x=cv(row.getCell(c).value);a.push(typeof x==='string'?x.trim():x)}rows.push(a)}sheets.push({name:ws.name,rows})});
  return {name:path.basename(f),sheets}});
// 입찰 / 계약 엑셀 저장: 로우데이터 · 품명별 현황 · 계약업체별 현황
ipcMain.handle('bidXlsx',async(e,d,name)=>{const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();
  const B={top:{style:'thin'},left:{style:'thin'},bottom:{style:'thin'},right:{style:'thin'}},FN={name:'맑은 고딕'};
  const sheet=(nm,title,hr,head,rows,pctCol,money)=>{const ws=wb.addWorksheet(nm);const n=head.length;ws.addRow([title]);ws.mergeCells(1,1,1,n);ws.getCell(1,1).font={...FN,size:14,bold:true};ws.getCell(1,1).alignment={horizontal:'center'};
    for(let r=2;r<hr;r++)ws.addRow([]);const h=ws.addRow(head);h.eachCell(c=>{c.font={...FN,bold:true};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF2F2F2'}};c.border=B;c.alignment={horizontal:'center',vertical:'middle'}});
    rows.forEach(r=>{const x=ws.addRow(r);for(let c=1;c<=n;c++){const cc=x.getCell(c);cc.border=B;cc.font={...FN};cc.alignment={vertical:'middle',wrapText:true};if(typeof cc.value==='number')cc.numFmt=c===pctCol?'0.0%':money.includes(c)?'#,##0':'0'}});
    head.forEach((t,i)=>{ws.getColumn(i+1).width=Math.min(48,Math.max(9,String(t).length*2+4,...rows.slice(0,500).map(r=>String(r[i]??'').length*1.5)))})};
  sheet('로우데이터','군 입찰 계약 업체 현황',2,['공고일','품  명','공고명','계약업체','금액 (원)','수요기관','연도','비고 / 컨소시엄'],d.raw||[],0,[5]);
  sheet('품명별 현황','품명별 계약 현황',3,d.itemH||[],d.item||[],(d.itemH||[]).length,(d.itemH||[]).map((_,i)=>i+1).filter(c=>c>=3&&c<(d.itemH||[]).length));
  sheet('계약업체별 현황','계약업체별 수주 현황',3,d.coH||[],d.co||[],(d.coH||[]).length,(d.coH||[]).map((_,i)=>i+1).filter(c=>c>=3&&c<(d.coH||[]).length));
   if(d.ag)sheet('수요기관별 현황','수요기관별 계약 현황',3,d.agH||[],d.ag||[],(d.agH||[]).length,(d.agH||[]).map((_,i)=>i+1).filter(c=>c>=3&&c<(d.agH||[]).length));
   if(d.yr)sheet('연도별 현황','연도별 계약 현황',3,d.yrH||[],d.yr||[],4,[3]);
  let p=process.env.IJO_XLSX;if(!p){const rr=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),path.basename(String(name||'입찰계약.xlsx'))),filters:[{name:'Excel',extensions:['xlsx']}]});if(rr.canceled)return null;p=rr.filePath}
  await wb.xlsx.writeFile(p);return p});
// 업무 노트 엑셀 저장: 시트 여러 개 [{name,head,rows}]
ipcMain.handle('wnXlsx',async(e,sheets,name)=>{const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();const B={top:{style:'thin'},left:{style:'thin'},bottom:{style:'thin'},right:{style:'thin'}},FN={name:'맑은 고딕'};
  (sheets||[]).forEach(s=>{const ws=wb.addWorksheet(String(s.name||'Sheet').slice(0,30).replace(/[\\/?*\[\]:]/g,' '));const head=s.head||[],rows=s.rows||[];
    const h=ws.addRow(head);h.eachCell(c=>{c.font={...FN,bold:true};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF2F2F2'}};c.border=B;c.alignment={horizontal:'center',vertical:'middle'}});
    rows.forEach(r=>{const x=ws.addRow(r);for(let c=1;c<=head.length;c++){const cc=x.getCell(c);cc.border=B;cc.font={...FN};cc.alignment={vertical:'top',wrapText:true};if(typeof cc.value==='number')cc.numFmt='#,##0'}});
    ws.views=[{state:'frozen',ySplit:1}];
    head.forEach((t,i)=>{ws.getColumn(i+1).width=Math.min(50,Math.max(8,String(t).length*2+4,...rows.slice(0,500).map(r=>Math.max(0,...String(r[i]??'').split('\n').map(l=>l.length))*1.5)))})});
  let p=process.env.IJO_XLSX;if(!p){const rr=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),path.basename(String(name||'업무노트.xlsx'))),filters:[{name:'Excel',extensions:['xlsx']}]});if(rr.canceled)return null;p=rr.filePath}
  await wb.xlsx.writeFile(p);return p});
ipcMain.handle('ctImportPick',async()=>{let f=process.env.IJO_CT_XLSX;if(!f){const r=await dialog.showOpenDialog(win,{filters:[{name:'Excel / CSV',extensions:['xlsx','csv']}],properties:['openFile']});if(r.canceled||!r.filePaths[0])return null;f=r.filePaths[0]}
  const name=path.basename(f);if(/\.csv$/i.test(f))return {name,rows:csvRows(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))};
  const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(f);const ws=wb.worksheets[0];if(!ws)return {name,rows:[]};
  const cv=v=>{if(v==null)return '';if(typeof v==='object'){if(v instanceof Date)return v.toISOString().slice(0,10);if('result' in v)return cv(v.result);if(v.richText)return v.richText.map(x=>x.text).join('');if('text' in v)return String(v.text);if(v.hyperlink)return String(v.hyperlink).replace(/^mailto:/,'');return ''}return String(v)};
  const rows=[];ws.eachRow({includeEmpty:false},row=>{const a=[];for(let i=1;i<=ws.columnCount;i++)a.push(cv(row.getCell(i).value).trim());rows.push(a)});return {name,rows}});
// TEST REPORT 엑셀 가져오기: 머리글(품명·시험기관·접수번호 …)이 있는 시트를 찾아 행 배열로 돌려줌 (날짜는 YYYY-MM-DD)
ipcMain.handle('trImportPick',async()=>{let f=process.env.IJO_TR_XLSX;if(!f){const r=await dialog.showOpenDialog(win,{filters:[{name:'Excel / CSV',extensions:['xlsx','csv']}],properties:['openFile']});if(r.canceled||!r.filePaths[0])return null;f=r.filePaths[0]}
  const name=path.basename(f);if(/\.csv$/i.test(f))return {name,rows:csvRows(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))};
  const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(f);
  const cv=v=>{if(v==null)return '';if(typeof v==='object'){if(v instanceof Date)return v.toISOString().slice(0,10);if('result' in v)return cv(v.result);if(v.richText)return v.richText.map(x=>x.text).join('');if('text' in v)return String(v.text);return ''}return String(v)};
  const rd=ws=>{const rows=[];ws.eachRow({includeEmpty:false},row=>{const a=[];for(let i=1;i<=ws.columnCount;i++)a.push(cv(row.getCell(i).value).replace(/\u3000/g,' ').trim());rows.push(a)});return rows};
  const all=wb.worksheets.map(ws=>({sheet:ws.name,rows:rd(ws)})),hit=all.find(x=>x.rows.slice(0,15).some(r=>r.some(c=>/시험기관|접수번호|품\s*명/.test(c))))||all[0];
  return hit?{name:name+(all.length>1?` [${hit.sheet}]`:''),rows:hit.rows}:{name,rows:[]}});
ipcMain.handle('ctTemplate',async(e,h)=>{const ExcelJS=require('exceljs');const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('거래처');ws.addRow(h);ws.addRow(['예시상사 A','홍길동','영업팀','과장','(예시) 서울시 ○○구 ○○로 00','02-000-0000','02-000-0001','010-0000-0000 / 010-0000-0001','example@example.com','www.example.com','예시 행 — 지우고 입력하세요']);
  ws.getRow(1).font={bold:true};ws.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE8F0FE'}};ws.columns.forEach((c,i)=>c.width=[18,10,12,10,36,16,16,28,26,22,30][i]||14);ws.views=[{state:'frozen',ySplit:1}];
  let p=process.env.IJO_XLSX;if(!p){const rr=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),'거래처_가져오기_양식.xlsx'),filters:[{name:'Excel',extensions:['xlsx']}]});if(rr.canceled)return null;p=rr.filePath}
  await wb.xlsx.writeFile(p);return p});
ipcMain.handle('preImportBackup',()=>{try{const d=readData();if(!d)return null;fs.mkdirSync(BK(),{recursive:true});const ts=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().replace(/[:T]/g,'-').slice(0,19);const p=path.join(BK(),`preimport_${ts}.json`);fs.writeFileSync(p,JSON.stringify(d,null,2));return p}catch(e){return null}});

// ===== 연결된 엑셀 파일 (단가·매출): 경로를 기억해 두고 바뀌면 다시 불러옴 =====
// 구글 드라이브(데스크톱)·OneDrive 폴더의 파일도 OK. 엑셀에서 열려 있어도 읽을 수 있게 임시 폴더로 복사한 뒤 읽음.
// '온라인 전용' 파일은 읽을 때 내려받으므로 넉넉히 기다림. 결과는 {code:'ENOENT'|'EBUSY'|'TIMEOUT'|'PARSE'} 로 알려 주고 창은 띄우지 않음.
const XL_KINDS={price:{ext:['xlsx'],book:priceBook},sales:{ext:['xlsx','csv'],book:salesBook}},XL_TIMEOUT=180000;
const xlCode=e=>{const c=e&&e.code||'';return (c==='ENOENT'||c==='ENOTDIR'||c==='ENODEV'||c==='ENXIO')?'ENOENT':(c==='EBUSY'||c==='EPERM'||c==='EACCES'||c==='ETXTBSY'||c==='EAGAIN')?'EBUSY':c==='TIMEOUT'?'TIMEOUT':'PARSE'};
const withTimeout=(p,ms)=>new Promise((res,rej)=>{const t=setTimeout(()=>{const e=new Error('시간 초과');e.code='TIMEOUT';rej(e)},ms);p.then(v=>{clearTimeout(t);res(v)},e=>{clearTimeout(t);rej(e)})});
ipcMain.handle('xlPick',async(e,kind)=>{const K=XL_KINDS[kind];if(!K)return null;const r=await dialog.showOpenDialog(win,{title:'자동으로 불러올 엑셀 파일 선택',filters:[{name:'Excel',extensions:K.ext}],properties:['openFile']});return r.canceled||!r.filePaths[0]?null:path.resolve(r.filePaths[0])});
ipcMain.handle('xlStat',async(e,p)=>{try{const st=await withTimeout(fs.promises.stat(String(p)),15000);if(!st.isFile())return {code:'ENOENT'};return {ok:true,mtime:st.mtimeMs,size:st.size}}catch(err){return {code:xlCode(err),msg:String(err&&err.message||err)}}});
ipcMain.handle('xlRead',async(e,kind,p,lastHash)=>{const K=XL_KINDS[kind];if(!K)return {code:'PARSE',msg:'unknown'};p=String(p);
  const tmp=path.join(app.getPath('temp'),`ijo-xl-${kind}-${process.pid}-${Date.now()}${path.extname(p).toLowerCase()||'.xlsx'}`);
  try{const st=await withTimeout(fs.promises.stat(p),15000);if(!st.isFile())return {code:'ENOENT'};
    await withTimeout(fs.promises.copyFile(p,tmp),XL_TIMEOUT);
    const buf=await fs.promises.readFile(tmp),hash=require('crypto').createHash('sha1').update(buf).digest('hex'),base={ok:true,mtime:st.mtimeMs,size:st.size,hash,name:path.basename(p)};
    if(lastHash&&hash===lastHash)return {...base,same:true};
    try{return {...base,...await K.book(tmp)}}catch(err){return {code:'PARSE',msg:String(err&&err.message||err)}}}
  catch(err){return {code:xlCode(err),msg:String(err&&err.message||err)}}
  finally{fs.promises.rm(tmp,{force:true}).catch(()=>{})}});
// ===== 구글 로그인 · 구글 드라이브 (gdrive.js) =====
require('./gdrive').setup({getWin:()=>win,books:{price:priceBook,sales:salesBook},XL_TIMEOUT});
// ===== 요청함: Grok Bot 요청 받기 (requests.js) =====
require('./requests').setup({getWin:()=>win});
