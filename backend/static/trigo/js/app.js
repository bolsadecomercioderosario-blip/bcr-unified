/* Relevamiento Trigo — generador de placas (A4 + 4 de X) · BCR
   100% client-side. Dibuja sobre canvas; exporta PNG (placas) y PDF (A4). */
(() => {
'use strict';

const C = {
  navy:'#002e63', navyH:'#0c2a56', blue:'#0079b8', blueL:'#80b0d6',
  bg:'#f3f3f1', xbg:'#efefef', white:'#ffffff', line:'#c9d2dc', ink:'#13233d',
  up:'#2e7d32', down:'#c0392b'
};
const PF = "'Playfair Display'";
const IN = "'Inter'";

const A4 = { w:1654, h:2339 };
const XP = { w:1080, h:1350 };

const assets = {};
function loadImg(src){ return new Promise(res=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=()=>res(null); i.src=src; }); }

/* ---------- helpers ---------- */
function parseNum(s){ if(typeof s==='number') return s; if(!s) return NaN;
  return parseFloat(String(s).trim().replace(/\./g,'').replace(',','.')); }
function fmtInt(n){ if(!isFinite(n)) return '—';
  return Math.round(n).toLocaleString('es-AR'); }
function cleanDec(s){ return String(s==null?'':s).trim().replace('.',','); }
function prevCamp(c){ const m=String(c).match(/(\d{2,4})\s*\/\s*(\d{2,4})/);
  if(!m) return ''; let a=+m[1], b=+m[2];
  const w=m[1].length; a--; b--;
  const pad=(x,l)=>String(x).padStart(l,'0');
  return pad(a,w)+'/'+pad(b,m[2].length); }
function variation(act, prev){
  const a=parseNum(act), p=parseNum(prev);
  if(!isFinite(a)||!isFinite(p)||p===0) return null;
  const v=(a-p)/p*100;
  return { v, dir: v>0.05?'up':(v<-0.05?'down':'eq'),
    txt:(v>0?'+':(v<0?'−':''))+Math.abs(v).toFixed(1).replace('.',',')+'%' };
}
function roundRect(ctx,x,y,w,h,r){ r=Math.min(r,w/2,h/2);
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function imgContain(ctx,img,x,y,w,h,alignY){ if(!img) return;
  const ir=img.width/img.height, br=w/h; let dw,dh;
  if(ir>br){ dw=w; dh=w/ir; } else { dh=h; dw=h*ir; }
  const dx=x+(w-dw)/2; let dy;
  if(alignY==='top') dy=y; else if(alignY==='bottom') dy=y+h-dh; else dy=y+(h-dh)/2;
  ctx.drawImage(img,dx,dy,dw,dh); return {dx,dy,dw,dh}; }
// letter-spaced text
function lsText(ctx,txt,x,y,ls,align){ const chars=[...String(txt)];
  let tot=0; const ws=chars.map(c=>{const w=ctx.measureText(c).width; tot+=w+ls; return w;});
  tot-=ls; let cx = align==='center'? x-tot/2 : align==='right'? x-tot : x;
  const pa=ctx.textAlign; ctx.textAlign='left';
  chars.forEach((c,i)=>{ ctx.fillText(c,cx,y); cx+=ws[i]+ls; });
  ctx.textAlign=pa; return tot; }

/* ---------- shared components ---------- */
function headerBar(ctx,W,H,d,big){
  // big=true → portada style (centrado grande). false → franja chica centrada.
  if(big){
    imgContain(ctx,assets.icon, W*0.095, H*0.305, W*0.10, H*0.05,'center');
    ctx.fillStyle=C.navyH; ctx.textBaseline='alphabetic'; ctx.textAlign='left';
    ctx.font=`500 ${W*0.066}px ${PF}`; lsText(ctx,'RELEVAMIENTO',W*0.205,H*0.345,W*0.003,'left');
    ctx.font=`800 ${W*0.07}px ${PF}`; lsText(ctx,'TRIGO ARGENTINO',W*0.205,H*0.418,W*0.0015,'left');
    ctx.fillStyle=C.navy; ctx.font=`600 ${W*0.028}px ${IN}`;
    lsText(ctx,'CAMPAÑA '+d.campania, W*0.207, H*0.465, W*0.006,'left');
    return;
  }
  const cx=W/2;
  imgContain(ctx,assets.icon, cx-W*0.055, H*0.045, W*0.11, H*0.045,'center');
  ctx.fillStyle=C.navyH; ctx.textBaseline='alphabetic'; ctx.textAlign='center';
  ctx.font=`500 ${W*0.03}px ${PF}`; lsText(ctx,'RELEVAMIENTO',cx,H*0.112,W*0.004,'center');
  ctx.font=`700 ${W*0.034}px ${PF}`; lsText(ctx,'TRIGO ARGENTINO',cx,H*0.138,W*0.002,'center');
  ctx.fillStyle=C.navy; ctx.font=`600 ${W*0.016}px ${IN}`;
  lsText(ctx,'CAMPAÑA '+d.campania,cx,H*0.158,W*0.004,'center');
}

function statBox(ctx,x,y,w,h,chip,num){
  ctx.fillStyle=C.navy; roundRect(ctx,x,y,w,h,h*0.14); ctx.fill();
  const padL=w*0.05, padR=w*0.055;
  // chip (vertically centered on the box axis)
  const cw=w*0.30, ch=h*0.46, cx=x+padL, cy=y+(h-ch)/2;
  ctx.fillStyle=C.blue; roundRect(ctx,cx,cy,cw,ch,Math.max(5,h*0.06)); ctx.fill();
  ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
  const fs=ch*(chip.length>1?0.29:0.4), lh=fs*1.12, y0=y+h/2-((chip.length-1)*lh)/2;
  ctx.font=`700 ${fs}px ${IN}`;
  chip.forEach((ln,i)=>ctx.fillText(ln,cx+cw/2,y0+i*lh));
  // number (vertically centered on the same axis)
  ctx.fillStyle='#fff'; ctx.textAlign='right'; ctx.textBaseline='middle';
  ctx.font=`800 ${h*0.54}px ${PF}`;
  ctx.fillText(num, x+w-padR, y+h/2+h*0.015);
}
// variación prolija DEBAJO de la caja, monocroma (la flecha indica dirección)
function varUnder(ctx,bx,bw,topY,v,fs){
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.font=`700 ${fs}px ${IN}`; ctx.fillStyle=C.navyH;
  const ar = !v?'' : v.dir==='up'?'▲':v.dir==='down'?'▼':'—';
  ctx.fillText(v?(ar+'  '+v.txt):'s/d', bx+bw/2, topY);
}

function glutenCols(ctx,x,y,w,h,d){
  const gap=w*0.025, cw=(w-gap)/2;
  const cols=[['AGUA DESTILADA',cleanDec(d.glAgua)+'%'],['SOLUCIÓN SALINA',cleanDec(d.glSalina)+'%']];
  const hh=h*0.42;
  cols.forEach((col,i)=>{
    const cx=x+i*(cw+gap);
    ctx.fillStyle=C.blue; roundRect(ctx,cx,y,cw,hh,8); ctx.fill();
    ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font=`700 ${hh*0.34}px ${IN}`; lsText(ctx,col[0],cx+cw/2,y+hh*0.60,1,'center');
    // value cell
    const vy=y+hh+h*0.04, vh=h-hh-h*0.04;
    ctx.fillStyle='#fff'; ctx.strokeStyle=C.navy; ctx.lineWidth=Math.max(2,w*0.003);
    roundRect(ctx,cx,vy,cw,vh,8); ctx.fill(); ctx.stroke();
    ctx.fillStyle=C.navyH; ctx.textBaseline='middle';
    ctx.font=`700 ${vh*0.56}px ${PF}`; ctx.fillText(col[1],cx+cw/2,vy+vh*0.56);
  });
}

function tonelajeBlock(ctx,x,y,w,d,scaleH){
  // heading
  ctx.fillStyle=C.navyH; ctx.textAlign='center'; ctx.textBaseline='alphabetic';
  ctx.font=`500 ${w*0.11}px ${PF}`;
  lsText(ctx,'TONELAJE',x+w/2,y,w*0.006,'center');
  lsText(ctx,'ANALIZADO',x+w/2,y+w*0.12,w*0.006,'center');
  // big number
  const ton=parseNum(d.ton);
  ctx.fillStyle=C.navy; ctx.font=`900 ${w*0.24}px ${PF}`;
  ctx.fillText(fmtInt(ton), x+w/2, y+w*0.40);
  ctx.font=`800 ${w*0.115}px ${PF}`;
  lsText(ctx,'TONELADAS',x+w/2,y+w*0.52,w*0.004,'center');
  // bar
  const pct=Math.max(0,Math.min(100,parseNum(d.pct)||0));
  const bx=x+w*0.07, bw=w*0.86, by=y+w*0.60, bh=w*0.17;
  ctx.fillStyle='#fff'; ctx.strokeStyle=C.blue; ctx.lineWidth=Math.max(2,w*0.006);
  roundRect(ctx,bx,by,bw,bh,bh*0.18); ctx.fill(); ctx.stroke();
  ctx.save(); roundRect(ctx,bx,by,bw,bh,bh*0.18); ctx.clip();
  ctx.fillStyle=C.blue; ctx.fillRect(bx,by,bw*pct/100,bh); ctx.restore();
  ctx.fillStyle=C.navyH; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font=`800 ${bh*0.5}px ${PF}`;
  ctx.fillText(cleanDec(d.pct)+'%', bx+bw*pct/100/2, by+bh/2);
  // legend
  const ly=by+bh+w*0.10, sq=w*0.035, lx=bx;
  ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.font=`500 ${w*0.045}px ${IN}`;
  ctx.fillStyle=C.blue; ctx.fillRect(lx,ly-sq/2,sq,sq);
  ctx.fillStyle=C.ink; ctx.fillText('Tonelaje analizado',lx+sq*1.6,ly);
  const ly2=ly+w*0.075;
  ctx.strokeStyle=C.blue; ctx.lineWidth=Math.max(2,w*0.004);
  ctx.strokeRect(lx+1,ly2-sq/2,sq,sq);
  ctx.fillStyle=C.ink; ctx.fillText('Tonelaje pendiente de análisis',lx+sq*1.6,ly2);
}

function zonaBlock(ctx,x,y,w,d){
  ctx.fillStyle=C.navyH; ctx.textAlign='center'; ctx.textBaseline='alphabetic';
  ctx.font=`500 ${w*0.115}px ${PF}`;
  lsText(ctx,'ZONA',x+w/2,y,w*0.008,'center');
  lsText(ctx,'MUESTREADA',x+w/2,y+w*0.125,w*0.008,'center');
  imgContain(ctx,assets.map, x, y+w*0.18, w, w*0.95,'top');
}

function footerLogos(ctx,W,H,yc){
  const lw=W*0.60, lr=assets.logos?assets.logos.width/assets.logos.height:10.8;
  const lh=lw/lr; imgContain(ctx,assets.logos,(W-lw)/2,yc-lh/2,lw,lh,'center');
}
function wheatBand(ctx,W,H){
  if(!assets.wheat) return; const r=assets.wheat.width/assets.wheat.height;
  const dw=W, dh=W/r; ctx.drawImage(assets.wheat,0,H-dh,dw,dh);
}
function divider(ctx,x1,x2,y){ ctx.strokeStyle='#c7ccd2'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(x1,y); ctx.lineTo(x2,y); ctx.stroke(); }

/* ---------- A4 ---------- */
function drawA4(ctx,W,H,d){
  ctx.fillStyle=C.bg; ctx.fillRect(0,0,W,H);
  // header
  imgContain(ctx,assets.icon, W*0.085, H*0.068, W*0.10, H*0.055,'center');
  ctx.strokeStyle=C.navy; ctx.lineWidth=2.5;
  ctx.beginPath(); ctx.moveTo(W*0.205,H*0.072); ctx.lineTo(W*0.205,H*0.132); ctx.stroke();
  ctx.fillStyle=C.navyH; ctx.textAlign='left'; ctx.textBaseline='alphabetic';
  ctx.font=`500 ${H*0.021}px ${PF}`; lsText(ctx,'RELEVAMIENTO',W*0.225,H*0.093,H*0.001,'left');
  ctx.font=`700 ${H*0.027}px ${PF}`; lsText(ctx,'TRIGO ARGENTINO',W*0.225,H*0.118,0,'left');
  ctx.fillStyle=C.blue; ctx.font=`600 ${H*0.0115}px ${IN}`;
  lsText(ctx,String(d.informe).toUpperCase(),W*0.226,H*0.133,H*0.0016,'left');
  ctx.fillStyle=C.navy; ctx.textAlign='right';
  ctx.font=`700 ${H*0.013}px ${IN}`; lsText(ctx,'CAMPAÑA',W*0.915,H*0.09,H*0.0018,'right');
  ctx.font=`700 ${H*0.015}px ${IN}`; lsText(ctx,d.campania,W*0.915,H*0.11,H*0.0014,'right');

  // stat boxes
  const bx1=W*0.085, bx2=W*0.515, bw=W*0.40, by=H*0.222, bh=H*0.072;
  statBox(ctx,bx1,by,bw,bh,['PH','(KG/HL)'],cleanDec(d.ph));
  statBox(ctx,bx2,by,bw,bh,['PROTEÍNA','(BASE 13,5%)'],cleanDec(d.prot)+'%');
  varUnder(ctx,bx1,bw,by+bh+H*0.012,variation(d.ph,d.phPrev),H*0.0155);
  varUnder(ctx,bx2,bw,by+bh+H*0.012,variation(d.prot,d.protPrev),H*0.0155);
  ctx.fillStyle='#6a7a8c'; ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.font=`500 ${H*0.0105}px ${IN}`;
  ctx.fillText('Variación respecto a la campaña '+prevCamp(d.campania), W/2, by+bh+H*0.034);

  divider(ctx,W*0.085,W*0.915,H*0.358);

  // gluten
  ctx.fillStyle=C.navyH; ctx.textAlign='left'; ctx.textBaseline='middle';
  ctx.font=`500 ${H*0.026}px ${PF}`;
  lsText(ctx,'GLUTEN',W*0.09,H*0.432,H*0.002,'left');
  glutenCols(ctx,W*0.30,H*0.385,W*0.615,H*0.095,d);

  divider(ctx,W*0.085,W*0.915,H*0.55);

  // bottom: tonelaje (left) + zona (right)
  tonelajeBlock(ctx,W*0.085,H*0.60,W*0.38,d);
  zonaBlock(ctx,W*0.52,H*0.60,W*0.395,d);

  footerLogos(ctx,W,H,H*0.925);
}

/* ---------- X placas (1080x1350) ---------- */
function xBase(ctx,W,H,bg){ ctx.fillStyle=bg||C.xbg; ctx.fillRect(0,0,W,H); wheatBand(ctx,W,H); }

function drawX1(ctx,W,H,d){ // portada
  ctx.fillStyle=C.xbg; ctx.fillRect(0,0,W,H);
  wheatBand(ctx,W,H);
  ctx.fillStyle=C.navy; ctx.fillRect(0,0,W*0.022,H); // spine
  footerLogos(ctx,W,H,H*0.085);
  headerBar(ctx,W,H,d,true);
}
function drawX2(ctx,W,H,d){ // resultados
  xBase(ctx,W,H); headerBar(ctx,W,H,d,false);
  ctx.fillStyle=C.navyH; ctx.textAlign='center'; ctx.textBaseline='alphabetic';
  ctx.font=`600 ${W*0.062}px ${PF}`; lsText(ctx,'RESULTADOS',W/2,H*0.285,W*0.006,'center');
  const bw=W*0.74, bh=H*0.115, bx=(W-bw)/2, y1=H*0.30, y2=H*0.465;
  statBox(ctx,bx,y1,bw,bh,['PH','(KG/HL)'],cleanDec(d.ph));
  statBox(ctx,bx,y2,bw,bh,['PROTEÍNA','(BASE 13,5%)'],cleanDec(d.prot)+'%');
  varUnder(ctx,bx,bw,y1+bh+H*0.006,variation(d.ph,d.phPrev),W*0.03);
  varUnder(ctx,bx,bw,y2+bh+H*0.006,variation(d.prot,d.protPrev),W*0.03);
  ctx.fillStyle='#5f6f81'; ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.font=`500 ${W*0.023}px ${IN}`;
  ctx.fillText('Variación respecto a la campaña '+prevCamp(d.campania),W/2,y2+bh+H*0.03);
}
function drawX3(ctx,W,H,d){ // gluten
  xBase(ctx,W,H); headerBar(ctx,W,H,d,false);
  ctx.fillStyle=C.navyH; ctx.textAlign='center'; ctx.textBaseline='alphabetic';
  ctx.font=`600 ${W*0.07}px ${PF}`; lsText(ctx,'GLUTEN',W/2,H*0.30,W*0.01,'center');
  ctx.fillStyle='#5f6f81'; ctx.font=`500 ${W*0.028}px ${IN}`;
  ctx.fillText('Gluten húmedo · dos métodos de análisis',W/2,H*0.345);
  glutenCols(ctx,W*0.13,H*0.40,W*0.74,H*0.19,d);
}
function drawX4(ctx,W,H,d){ // tonelaje + zona
  xBase(ctx,W,H); headerBar(ctx,W,H,d,false);
  tonelajeBlock(ctx,W*0.07,H*0.25,W*0.52,d);
  zonaBlock(ctx,W*0.58,H*0.265,W*0.36,d);
}

const RENDER = { a4:drawA4, x1:drawX1, x2:drawX2, x3:drawX3, x4:drawX4 };
const SIZE   = { a4:A4, x1:XP, x2:XP, x3:XP, x4:XP };

/* ---------- app ---------- */
let current='a4';
const cv=document.getElementById('cv'), ctx=cv.getContext('2d');

function readData(){
  const g=id=>document.getElementById(id).value;
  return { campania:g('f-campania')||'2025/26', informe:g('f-informe')||'INFORME PRELIMINAR',
    ph:g('f-ph'), phPrev:g('f-ph-prev'), prot:g('f-prot'), protPrev:g('f-prot-prev'),
    glAgua:g('f-gl-agua'), glSalina:g('f-gl-salina'), ton:g('f-ton'), pct:g('f-pct') };
}
function renderTo(canvas,kind,d){
  const s=SIZE[kind]; canvas.width=s.w; canvas.height=s.h;
  const cx=canvas.getContext('2d'); cx.clearRect(0,0,s.w,s.h);
  RENDER[kind](cx,s.w,s.h,d);
}
function refresh(){
  const d=readData();
  document.getElementById('top-camp').textContent=d.campania;
  // variation hints
  const setH=(id,act,prev,unit)=>{ const el=document.getElementById(id); const v=variation(act,prev);
    if(!v){ el.innerHTML='Ingresá ambos valores para ver la variación.'; return; }
    const cls=v.dir==='up'?'up':v.dir==='down'?'down':'';
    el.innerHTML='Variación vs '+prevCamp(d.campania)+': <b class="'+cls+'">'+v.txt+'</b>'; };
  setH('h-ph',d.ph,d.phPrev); setH('h-prot',d.prot,d.protPrev);
  const pct=parseNum(d.pct); const hton=document.getElementById('h-ton');
  hton.innerHTML = isFinite(pct)? ('Pendiente de análisis: <b>'+cleanDec((100-pct).toFixed(1))+'%</b>') : '';
  renderTo(cv,current,d);
}

function download(canvas,name){
  canvas.toBlob(b=>{ const u=URL.createObjectURL(b); const a=document.createElement('a');
    a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),2000); },'image/png');
}
function toast(m){ const t=document.getElementById('toast'); t.textContent=m; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'),2200); }

function exportPDF(){
  const d=readData(); const tmp=document.createElement('canvas');
  renderTo(tmp,'a4',d);
  const { jsPDF } = window.jspdf;
  const pdf=new jsPDF({unit:'pt',format:'a4',orientation:'portrait'});
  const pw=pdf.internal.pageSize.getWidth(), ph=pdf.internal.pageSize.getHeight();
  pdf.addImage(tmp.toDataURL('image/jpeg',0.95),'JPEG',0,0,pw,ph,'','FAST');
  pdf.save('Relevamiento-Trigo-'+d.campania.replace('/','-')+'.pdf');
  toast('PDF A4 descargado');
}
function exportAllX(){
  const d=readData(); const ks=['x1','x2','x3','x4'];
  ks.forEach((k,i)=>setTimeout(()=>{ const t=document.createElement('canvas'); renderTo(t,k,d);
    download(t,'trigo-X-'+(i+1)+'.png'); }, i*450));
  toast('Descargando las 4 placas de X…');
}

function bind(){
  document.querySelectorAll('.panel input').forEach(inp=>inp.addEventListener('input',refresh));
  document.querySelectorAll('#tabs button').forEach(b=>b.addEventListener('click',()=>{
    document.querySelectorAll('#tabs button').forEach(x=>x.classList.remove('on'));
    b.classList.add('on'); current=b.dataset.k; refresh();
  }));
  document.getElementById('dl-pdf').addEventListener('click',exportPDF);
  document.getElementById('dl-all').addEventListener('click',exportAllX);
  document.getElementById('dl-png').addEventListener('click',()=>{ const d=readData();
    const t=document.createElement('canvas'); renderTo(t,current,d);
    download(t, current==='a4'?'trigo-A4.png':'trigo-'+current+'.png'); toast('Imagen descargada'); });
}

async function init(){
  [assets.icon,assets.map,assets.logos,assets.wheat]=await Promise.all([
    loadImg('img/icon.png?v=__VERSION__'),loadImg('img/map.png?v=__VERSION__'),
    loadImg('img/logos.png?v=__VERSION__'),loadImg('img/wheat.png?v=__VERSION__')]);
  try{
    await Promise.all([
      document.fonts.load(`900 100px ${PF}`),document.fonts.load(`800 60px ${PF}`),
      document.fonts.load(`700 40px ${PF}`),document.fonts.load(`500 40px ${PF}`),
      document.fonts.load(`700 30px ${IN}`),document.fonts.load(`600 24px ${IN}`),
      document.fonts.load(`500 24px ${IN}`)]);
    await document.fonts.ready;
  }catch(e){}
  bind(); refresh();
}
init();
})();
