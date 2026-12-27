const {closePreview,openAtlas}=(()=>{
const atlas=document.getElementById('dlg-atlas');
const [search,type,grade]=atlas.querySelectorAll('.filters>*');
for(const c of new Set(ITEMS.map(row=>row[2])))type.add(new Option(c,c));
for(const q of qualities)grade.add(new Option(q,q));
function gallery(items,full=false){
  const rows=qualities.map(q=>{
    const group=items.filter(row=>row[3]===q);
    if(!group.length)return '';
    const buttons=group.map(row=>{
      const [id,name,c,,note]=row;
      const label=[name,c,q,note].filter(Boolean).join('，');
      const image=ITEM_IMAGES[id]?`<img alt="" ${full?'loading="lazy"':''} src="${ITEM_IMAGES[id]}">`:'<span class="missing">缺图</span>';
      return `<button type="button" data-item="${name}" aria-label="${label}" ${note?'class="pending"':''}>${image}</button>`;
    }).join('');
    return `<section data-grade="${q}"><h4>${q}</h4><div>${buttons}</div></section>`;
  });
  return (full?rows.reverse():rows).join('');
}
function filterAtlas(){
  const term=search.value.trim().toLowerCase();
  const items=ITEMS.filter(([,name,c,q])=>(!type.value||type.value===c)&&(!grade.value||grade.value===q)&&name.toLowerCase().includes(term));
  atlas.querySelector('output').textContent=items.length?'悬停或点按图标查看物品信息':'没有符合条件的物品';
  const grid=atlas.querySelector('.samples');
  const pending=items.filter(row=>row[4]);
  grid.innerHTML=gallery(items.filter(row=>!row[4]),true)
    +(pending.length?'<h3>待核实</h3>'+gallery(pending,true):'');
  grid.scrollTop=0;
}
atlas.addEventListener('input',filterAtlas);
function openAtlas(){
  closePreview();
  filterAtlas();
  atlas.showModal();
}

// 仅在查看时渲染对应类别。浮层独立于任务列表，不参与结算和存档。
const preview=document.getElementById('preview');

let anchor=null, pinned=false, leaveTimer;
function closePreview(){
  clearTimeout(leaveTimer);
  if(anchor)anchor.setAttribute('aria-expanded','false');
  anchor=null;
  pinned=false;
  preview.hidden=true;
}
function placePreview(){
  if(!anchor)return;
  const slots=anchor.closest('.slots').getBoundingClientRect();
  const r=slots.height>anchor.offsetHeight+5?anchor.getBoundingClientRect():slots;
  const w=preview.offsetWidth, h=preview.offsetHeight;
  const gap=10, right=r.right+gap, left=r.left-gap-w;
  const beside=right+w<=innerWidth-gap||left>=gap;
  const x=beside?(right+w<=innerWidth-gap?right:left):(innerWidth-w)/2;
  const y=beside?r.top-36:(r.top>innerHeight-r.bottom?r.top-h-gap:r.bottom+gap);
  preview.style.left=x+'px';
  preview.style.top=Math.max(gap,Math.min(y,innerHeight-h-gap))+'px';
}
function showPreview(el,lock=false){
  clearTimeout(leaveTimer);
  if(anchor!==el){
    closePreview();
    anchor=el;
    el.setAttribute('aria-expanded','true');
    const {category,quality}=el.dataset;
    const rows=gallery(taskItems(category,quality));
    preview.innerHTML=`<header><b>${category}</b><span>${quality}及以上</span><output></output><button aria-label="关闭物品预览">×</button></header>
      <div class="samples">${rows}</div>`;
    preview.hidden=false;
    placePreview();
  }
  pinned=lock;
}
function delayClose(){
  clearTimeout(leaveTimer);
  if(!pinned)leaveTimer=setTimeout(closePreview,180);
}
function identify(e){
  const button=e.target.closest('[data-item]');
  if(!button)return;
  const panel=e.currentTarget;
  panel.querySelector('output').textContent=panel===atlas?button.getAttribute('aria-label'):button.dataset.item;
  panel.querySelector('.selected')?.classList.remove('selected');
  button.classList.add('selected');
}
for(const event of ['pointerover','focusin','click']){
  preview.addEventListener(event,identify);
  atlas.addEventListener(event,identify);
}
const categoryAt=e=>e.target.closest('[data-category]');
document.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse')return;
  const el=categoryAt(e);
  if(el&&(!pinned||el!==anchor))showPreview(el);
  else if(preview.contains(e.target))clearTimeout(leaveTimer);
});
document.addEventListener('pointerout',e=>{
  if(e.pointerType==='mouse'&&anchor&&(anchor.contains(e.target)||preview.contains(e.target)))delayClose();
});
document.addEventListener('focusin',e=>{
  const el=categoryAt(e);
  if(el&&el.matches(':focus-visible'))showPreview(el,pinned&&anchor===el);
  else if(anchor&&!el&&!preview.contains(e.target))closePreview();
});
document.addEventListener('click',e=>{
  const el=categoryAt(e);
  if(el){
    e.preventDefault(); // 避免 label 同时切换目标复选框
    if(anchor===el&&pinned)closePreview();
    else showPreview(el,true);
  }else if(!preview.contains(e.target)||e.target.closest('header button'))closePreview();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&anchor){
    if(preview.contains(document.activeElement))anchor.focus({preventScroll:true});
    closePreview();
  }else if(categoryAt(e)&&['Enter',' '].includes(e.key)){
    e.preventDefault();
    if(!e.repeat)e.target.click();
  }
});
addEventListener('resize',placePreview);
addEventListener('scroll',()=>{if(pinned||anchor?.matches(':hover')||preview.matches(':hover'))placePreview();else closePreview()});

return {closePreview,openAtlas};
})();
