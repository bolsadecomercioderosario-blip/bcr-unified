/* Relevamiento Trigo — generador de placas (A4 + carrusel 5 de X) · BCR
   100% client-side. Canvas; export PNG (placas) y PDF (A4). */
(() => {
'use strict';

const CAMP = '2026/27';       // campaña actual
const CAMP_PREV = '2025/26';  // campaña de comparación

const C = {
  navy:'#002e63', navyH:'#0c2a56', blue:'#0079b8', blueL:'#80b0d6',
  bg:'#f3f3f1', xbg:'#efefef', ink:'#13233d', line:'#c9d2dc',
  lbl:'#9cc2e0',           // etiqueta dentro de tarjeta navy
  ocre:'#c89b3c',          // acento cálido (solo flechas de variación)
  mut:'#5f6f81'
};
const PF = "'Playfair Display'";   // serif: pesos 500 / 700
const IN = "'Inter'";              // sans:  pesos 500 / 700

const A4 = { w:1654, h:2339 };
const XP = { w:1080, h:1350 };

const assets = {};
function loadImg(src){ return new Promise(r=>{ const i=new Image(); i.onload=()=>r(i); i.onerror=()=>r(null); i.src=src; }); }

/* ---------- helpers ---------- */
function parseNum(s){ if(typeof s==='number') return s; if(!s) return NaN;
  return parseFloat(String(s).trim().replace(/\./g,'').replace(',','.')); }
function fmtInt(n){ return isFinite(n)? Math.round(n).toLocaleString('es-AR') : '—'; }
function dec(s){ s=String(s==null?'':s).trim(); return s? s.replace('.',',') : '—'; }
function varDir(s){ s=String(s||'').trim(); if(!s) return '';
  return (s[0]==='-'||s[0]==='−')?'down':'up'; }
function roundRect(ctx,x,y,w,h,r){ r=Math.min(r,w/2,h/2);
  ctx.beginPath(); ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function imgByH(ctx,img,x,yTop,targetH){ if(!img) return 0;   // dibuja a altura fija, anclado a la izquierda
  const w=targetH*(img.width/img.height); ctx.drawImage(img,x,yTop,w,targetH); return w; }
function imgContain(ctx,img,x,y,w,h,ay){ if(!img) return;
  const ir=img.width/img.height, br=w/h; let dw,dh;
  if(ir>br){ dw=w; dh=w/ir; } else { dh=h; dw=h*ir; }
  const dx=x+(w-dw)/2; let dy=ay==='top'?y:ay==='bottom'?y+h-dh:y+(h-dh)/2;
  ctx.drawImage(img,dx,dy,dw,dh); }
function lsText(ctx,txt,x,y,ls,align){ const chars=[...String(txt)];
  let tot=0; const ws=chars.map(c=>{const w=ctx.measureText(c).width; tot+=w+ls; return w;});
  tot-=ls; let cx=align==='center'?x-tot/2:align==='right'?x-tot:x;
  const pa=ctx.textAlign; ctx.textAlign='left';
  chars.forEach((c,i)=>{ ctx.fillText(c,cx,y); cx+=ws[i]+ls; });
  ctx.textAlign=pa; return tot; }

/* ---------- componente ÚNICO de dato ---------- */
// o:{label, value, variation?, prevText?}  — tarjeta navy, cifra blanca protagonista
function dataCard(ctx,x,y,w,h,o){
  ctx.fillStyle=C.navy; roundRect(ctx,x,y,w,h,h*0.08); ctx.fill();
  const cx=x+w/2, hasV=!!(o.variation && String(o.variation).trim());
  // etiqueta chica arriba (se achica si no entra en el ancho de la tarjeta)
  ctx.fillStyle=C.lbl; ctx.textAlign='center'; ctx.textBaseline='alphabetic';
  const lbl=o.label.toUpperCase(); let lf=h*0.082, ls=lf*0.098;
  ctx.font=`700 ${lf}px ${IN}`;
  const lw=ctx.measureText(lbl).width+ls*(lbl.length-1), lmax=w*0.90;
  if(lw>lmax){ lf*=lmax/lw; ls=lf*0.098; ctx.font=`700 ${lf}px ${IN}`; }
  lsText(ctx,lbl,cx,y+h*0.17,ls,'center');
  // cifra protagonista (se achica si no entra en el ancho de la tarjeta)
  ctx.fillStyle='#fff'; ctx.textBaseline='middle';
  let nf=o.numPx||h*0.42; ctx.font=`700 ${nf}px ${PF}`;
  const maxW=w*0.84, tw=ctx.measureText(o.value).width;
  if(tw>maxW){ nf*=maxW/tw; ctx.font=`700 ${nf}px ${PF}`; }
  ctx.fillText(o.value, cx, y+h*(hasV?0.47:0.58));
  if(hasV){
    // variación: flecha ocre (acento) + texto blanco
    const ar = varDir(o.variation)==='down'?'▼':'▲';
    ctx.textBaseline='alphabetic'; ctx.font=`700 ${h*0.11}px ${IN}`;
    const aw=ctx.measureText(ar+' ').width, tw=ctx.measureText(o.variation).width;
    let sx=cx-(aw+tw)/2; ctx.textAlign='left';
    ctx.fillStyle=C.ocre; ctx.fillText(ar+' ',sx,y+h*0.77);
    ctx.fillStyle='#fff'; ctx.fillText(o.variation,sx+aw,y+h*0.77);
    ctx.textAlign='center';
    if(o.prevText){ ctx.fillStyle=C.lbl; ctx.font=`500 ${h*0.066}px ${IN}`;
      ctx.fillText(o.prevText,cx,y+h*0.91); }
  }
}

/* ---------- piezas comunes ---------- */
function sectionTitle(ctx,txt,cx,y,size,align){
  ctx.fillStyle=C.navyH; ctx.textAlign=align||'center'; ctx.textBaseline='alphabetic';
  ctx.font=`500 ${size}px ${PF}`; lsText(ctx,txt,cx,y,size*0.06,align||'center'); }

function topLine(ctx,W,H,n){   // encabezado de 1 línea (placas interiores)
  const m=W*0.06;
  imgContain(ctx,assets.icon, m, H*0.038, W*0.05, H*0.034,'center');
  ctx.fillStyle=C.navyH; ctx.textAlign='left'; ctx.textBaseline='middle';
  ctx.font=`500 ${W*0.026}px ${PF}`;
  ctx.fillText('Relevamiento Trigo Argentino · Campaña '+CAMP, m+W*0.075, H*0.056);
  ctx.textAlign='right'; ctx.fillStyle=C.blue; ctx.font=`700 ${W*0.028}px ${IN}`;
  ctx.fillText(n+'/4', W-m, H*0.056);
  ctx.strokeStyle='#d7dde4'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(m,H*0.082); ctx.lineTo(W-m,H*0.082); ctx.stroke();
}

function wheatStrip(ctx,W,H,frac){   // franja baja (placas de datos)
  const img=assets.wheat; if(!img) return;
  const r=img.width/img.height, dw=W, dh=W/r, dy=H-dh, bandH=H*frac, bandTop=H-bandH;
  ctx.save(); ctx.beginPath(); ctx.rect(0,bandTop,W,bandH); ctx.clip();
  ctx.drawImage(img,0,dy,dw,dh); ctx.restore();
}
function wheatFull(ctx,W,H){   // presencia grande (portada / cierre)
  const img=assets.wheat; if(!img) return;
  const r=img.width/img.height, dw=W, dh=W/r; ctx.drawImage(img,0,H-dh,dw,dh);
}
function footerLogos(ctx,W,yc,wf){
  const lw=W*(wf||0.60), lr=assets.logos?assets.logos.width/assets.logos.height:9.6;
  imgContain(ctx,assets.logos,(W-lw)/2,yc-(lw/lr)/2,lw,lw/lr,'center');
}

// tonelaje: cifra limpia + unidad abajo (sin tocarse) + barra + leyenda
function tonelajeContent(ctx,cx,topY,colW,d){
  ctx.fillStyle=C.navy; ctx.textAlign='center'; ctx.textBaseline='alphabetic';
  ctx.font=`700 ${colW*0.22}px ${PF}`;
  ctx.fillText(fmtInt(parseNum(d.ton)), cx, topY);
  ctx.font=`500 ${colW*0.075}px ${PF}`;
  lsText(ctx,'TONELADAS', cx, topY+colW*0.105, colW*0.006,'center');
  const pct=Math.max(0,Math.min(100,parseNum(d.pct)||0));
  const bw=colW*0.82, bx=cx-bw/2, by=topY+colW*0.20, bh=colW*0.12;
  ctx.fillStyle='#fff'; ctx.strokeStyle=C.blue; ctx.lineWidth=Math.max(2,colW*0.006);
  roundRect(ctx,bx,by,bw,bh,bh*0.22); ctx.fill(); ctx.stroke();
  ctx.save(); roundRect(ctx,bx,by,bw,bh,bh*0.22); ctx.clip();
  ctx.fillStyle=C.blue; ctx.fillRect(bx,by,bw*pct/100,bh); ctx.restore();
  ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';   // % blanco sans bold
  ctx.font=`700 ${bh*0.56}px ${IN}`;
  ctx.fillText(dec(d.pct)+'%', bx+(bw*pct/100)/2, by+bh/2);
  const ly=by+bh+colW*0.10, sq=colW*0.036, lx=bx;
  ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.font=`500 ${colW*0.043}px ${IN}`;
  ctx.fillStyle=C.blue; ctx.fillRect(lx,ly-sq/2,sq,sq);
  ctx.fillStyle=C.ink; ctx.fillText('Tonelaje analizado',lx+sq*1.7,ly);
  const ly2=ly+colW*0.072;
  ctx.strokeStyle=C.blue; ctx.lineWidth=Math.max(2,colW*0.004);
  ctx.strokeRect(lx+1,ly2-sq/2,sq,sq);
  ctx.fillStyle=C.ink; ctx.fillText('Tonelaje pendiente de análisis',lx+sq*1.7,ly2);
}

/* ======================= A4 ======================= */
function drawA4(ctx,W,H,d){
  ctx.fillStyle=C.bg; ctx.fillRect(0,0,W,H);
  // encabezado compacto — ícono a la misma altura que el bloque del título
  imgByH(ctx,assets.icon, W*0.085, H*0.045, H*0.06);
  ctx.strokeStyle=C.navy; ctx.lineWidth=2.5;
  ctx.beginPath(); ctx.moveTo(W*0.20,H*0.05); ctx.lineTo(W*0.20,H*0.10); ctx.stroke();
  ctx.fillStyle=C.navyH; ctx.textAlign='left'; ctx.textBaseline='alphabetic';
  ctx.font=`500 ${H*0.02}px ${PF}`; lsText(ctx,'RELEVAMIENTO',W*0.22,H*0.072,H*0.001,'left');
  ctx.font=`700 ${H*0.026}px ${PF}`; lsText(ctx,'TRIGO ARGENTINO',W*0.22,H*0.097,0,'left');
  ctx.fillStyle=C.navy; ctx.textAlign='right';
  ctx.font=`700 ${H*0.0125}px ${IN}`; lsText(ctx,'CAMPAÑA',W*0.915,H*0.07,H*0.0018,'right');
  ctx.font=`700 ${H*0.015}px ${IN}`; lsText(ctx,CAMP,W*0.915,H*0.09,H*0.0014,'right');

  const mL=W*0.085, mR=W*0.915, colW=W*0.40, x2=W*0.515;

  // INFORME PRELIMINAR — PH + proteína (componente único con variación)
  sectionTitle(ctx,'INFORME PRELIMINAR',mL,H*0.165,H*0.021,'left');
  const r1y=H*0.185, r1h=H*0.185;
  dataCard(ctx,mL,r1y,colW,r1h,{label:'PH (kg/hl)',value:dec(d.ph),
    variation:d.phVar, prevText:'vs. '+dec(d.phPrev)+' en '+CAMP_PREV});
  dataCard(ctx,x2,r1y,colW,r1h,{label:'Proteína (base 13,5%)',value:dec(d.prot)+'%',
    variation:d.protVar, prevText:'vs. '+dec(d.protPrev)+' en '+CAMP_PREV});
  ctx.fillStyle=C.mut; ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.font=`500 ${H*0.0108}px ${IN}`;
  ctx.fillText('Variación respecto a la campaña '+CAMP_PREV, W/2, r1y+r1h+H*0.012);

  // GLUTEN — dentro de las tarjetas (sin título), cifra del mismo tamaño que PH/proteína
  const g1y=H*0.415, g1h=H*0.13, glNumPx=r1h*0.42;   // glNumPx = misma cifra que PH/proteína
  dataCard(ctx,mL,g1y,colW,g1h,{label:'Gluten (agua destilada)',value:dec(d.glAgua)+'%',numPx:glNumPx});
  dataCard(ctx,x2,g1y,colW,g1h,{label:'Gluten (solución salina)',value:dec(d.glSalina)+'%',numPx:glNumPx});
  ctx.fillStyle=C.mut; ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.font=`500 ${H*0.0108}px ${IN}`;
  ctx.fillText('Expresados por método de ensayo utilizado.', W/2, g1y+g1h+H*0.015);

  // TONELAJE + ZONA — dos títulos mismo tamaño y línea base
  const ty=H*0.615, tsz=H*0.021;
  sectionTitle(ctx,'TONELAJE ANALIZADO',mL+colW/2,ty,tsz,'center');
  sectionTitle(ctx,'ZONA MUESTREADA',x2+colW/2,ty,tsz,'center');
  tonelajeContent(ctx,mL+colW/2,H*0.70,colW,d);
  imgContain(ctx,assets.map,x2,H*0.645,colW,H*0.22,'top');

  footerLogos(ctx,W,H*0.935,0.58);
}

/* ======================= X (1080×1350) ======================= */
function drawX1(ctx,W,H,d){   // 1 · Portada
  ctx.fillStyle=C.xbg; ctx.fillRect(0,0,W,H);
  wheatFull(ctx,W,H);
  footerLogos(ctx,W,H*0.09,0.66);
  // lockup: ícono | divisor | título — ícono a la misma altura que el bloque del título
  const icoH=H*0.12, icoY=H*0.29, icoW=imgByH(ctx,assets.icon, W*0.085, icoY, icoH);
  const divX=W*0.085+icoW+W*0.022;
  ctx.strokeStyle=C.navy; ctx.lineWidth=3.5;
  ctx.beginPath(); ctx.moveTo(divX,icoY+H*0.004); ctx.lineTo(divX,icoY+icoH-H*0.004); ctx.stroke();
  const tx=divX+W*0.03;
  ctx.fillStyle=C.navyH; ctx.textAlign='left'; ctx.textBaseline='alphabetic';
  ctx.font=`500 ${W*0.062}px ${PF}`; lsText(ctx,'RELEVAMIENTO',tx,H*0.34,W*0.0025,'left');
  ctx.font=`700 ${W*0.066}px ${PF}`; lsText(ctx,'TRIGO ARGENTINO',tx,H*0.413,W*0.0012,'left');
  ctx.fillStyle=C.blue; ctx.font=`700 ${W*0.026}px ${IN}`;
  lsText(ctx,'INFORME PRELIMINAR',tx+W*0.002,H*0.452,W*0.004,'left');
  ctx.fillStyle=C.navy; ctx.font=`700 ${W*0.029}px ${IN}`;
  lsText(ctx,'Campaña '+CAMP,tx+W*0.002,H*0.49,W*0.002,'left');
}

function drawX2(ctx,W,H,d){   // 2 · PH y proteína
  ctx.fillStyle=C.xbg; ctx.fillRect(0,0,W,H); wheatStrip(ctx,W,H,0.17); topLine(ctx,W,H,2);
  sectionTitle(ctx,'INFORME PRELIMINAR',W/2,H*0.165,W*0.05,'center');
  const bx=W*0.10, bw=W*0.80, h=H*0.275;
  dataCard(ctx,bx,H*0.205,bw,h,{label:'PH (kg/hl)',value:dec(d.ph),
    variation:d.phVar, prevText:'vs. '+dec(d.phPrev)+' en '+CAMP_PREV});
  dataCard(ctx,bx,H*0.50,bw,h,{label:'Proteína (base 13,5%)',value:dec(d.prot)+'%',
    variation:d.protVar, prevText:'vs. '+dec(d.protPrev)+' en '+CAMP_PREV});
}

function drawX3(ctx,W,H,d){   // 3 · Gluten (dos tarjetas ancho completo, mismo tamaño que la placa 2)
  ctx.fillStyle=C.xbg; ctx.fillRect(0,0,W,H); wheatStrip(ctx,W,H,0.15); topLine(ctx,W,H,3);
  const bx=W*0.10, bw=W*0.80, h=H*0.275;
  dataCard(ctx,bx,H*0.205,bw,h,{label:'Gluten (agua destilada)',value:dec(d.glAgua)+'%'});
  dataCard(ctx,bx,H*0.50,bw,h,{label:'Gluten (solución salina)',value:dec(d.glSalina)+'%'});
  ctx.fillStyle=C.mut; ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.font=`500 ${W*0.025}px ${IN}`;
  ctx.fillText('Expresados por método de ensayo utilizado.',W/2,H*0.50+h+H*0.022);
}

function drawX4(ctx,W,H,d){   // 4 · Tonelaje + zona
  ctx.fillStyle=C.xbg; ctx.fillRect(0,0,W,H); wheatStrip(ctx,W,H,0.15); topLine(ctx,W,H,4);
  const ty=H*0.19, tsz=W*0.036;
  sectionTitle(ctx,'TONELAJE ANALIZADO',W*0.27,ty,tsz,'center');
  sectionTitle(ctx,'ZONA MUESTREADA',W*0.74,ty,tsz,'center');
  tonelajeContent(ctx,W*0.27,H*0.34,W*0.44,d);
  imgContain(ctx,assets.map,W*0.52,H*0.24,W*0.42,H*0.46,'top');
}

const RENDER={ a4:drawA4, x1:drawX1, x2:drawX2, x3:drawX3, x4:drawX4 };
const SIZE  ={ a4:A4, x1:XP, x2:XP, x3:XP, x4:XP };

/* ======================= app ======================= */
let current='a4';
const cv=document.getElementById('cv');

function readData(){
  const g=id=>document.getElementById(id).value;
  return { ph:g('f-ph'), phVar:g('f-ph-var'), phPrev:g('f-ph-prev'),
    prot:g('f-prot'), protVar:g('f-prot-var'), protPrev:g('f-prot-prev'),
    glAgua:g('f-gl-agua'), glSalina:g('f-gl-salina'), ton:g('f-ton'), pct:g('f-pct') };
}
function renderTo(canvas,kind,d){
  const s=SIZE[kind]; canvas.width=s.w; canvas.height=s.h;
  const cx=canvas.getContext('2d'); cx.clearRect(0,0,s.w,s.h);
  RENDER[kind](cx,s.w,s.h,d);
}
function refresh(){ renderTo(cv,current,readData()); }

function download(canvas,name){
  canvas.toBlob(b=>{ const u=URL.createObjectURL(b); const a=document.createElement('a');
    a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),2000); },'image/png'); }
function toast(m){ const t=document.getElementById('toast'); t.textContent=m; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'),2200); }

function exportPDF(){
  const d=readData(), tmp=document.createElement('canvas'); renderTo(tmp,'a4',d);
  const { jsPDF }=window.jspdf; const pdf=new jsPDF({unit:'pt',format:'a4',orientation:'portrait'});
  const pw=pdf.internal.pageSize.getWidth(), ph=pdf.internal.pageSize.getHeight();
  pdf.addImage(tmp.toDataURL('image/jpeg',0.95),'JPEG',0,0,pw,ph,'','FAST');
  pdf.save('Relevamiento-Trigo-'+CAMP.replace('/','-')+'.pdf'); toast('PDF A4 descargado');
}
function exportAll(){
  const d=readData(), ks=['x1','x2','x3','x4'];
  ks.forEach((k,i)=>setTimeout(()=>{ const t=document.createElement('canvas'); renderTo(t,k,d);
    download(t,'trigo-'+(i+1)+'-'+k+'.png'); }, i*450));
  toast('Descargando las 4 placas de X…');
}

function bind(){
  document.querySelectorAll('.panel input').forEach(i=>i.addEventListener('input',refresh));
  document.querySelectorAll('#tabs button').forEach(b=>b.addEventListener('click',()=>{
    document.querySelectorAll('#tabs button').forEach(x=>x.classList.remove('on'));
    b.classList.add('on'); current=b.dataset.k; refresh(); }));
  document.getElementById('dl-pdf').addEventListener('click',exportPDF);
  document.getElementById('dl-all').addEventListener('click',exportAll);
  document.getElementById('dl-png').addEventListener('click',()=>{ const t=document.createElement('canvas');
    renderTo(t,current,readData()); download(t,'trigo-'+current+'.png'); toast('Imagen descargada'); });
}

async function init(){
  [assets.icon,assets.map,assets.logos,assets.wheat]=await Promise.all([
    loadImg('img/icon.png?v=__VERSION__'),loadImg('img/map.png?v=__VERSION__'),
    loadImg('img/logos.png?v=__VERSION__'),loadImg('img/wheat.png?v=__VERSION__')]);
  try{ await Promise.all([
    document.fonts.load(`700 100px ${PF}`),document.fonts.load(`500 60px ${PF}`),
    document.fonts.load(`700 30px ${IN}`),document.fonts.load(`500 24px ${IN}`)]);
    await document.fonts.ready; }catch(e){}
  bind(); refresh();
}
init();
})();
