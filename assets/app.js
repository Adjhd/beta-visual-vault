'use strict'
;(() => {
const find = s => document.querySelector(s)
const gate = find('#gate'), form = find('#unlock'), field = find('#code'), message = find('#message')
const exhibit = find('#exhibit')
const slot = 'gallery-key:' + new URL('.',location.href).pathname
const forget = () => {try {sessionStorage.removeItem(slot)} catch {}}
const openBlock = (key, bytes) => crypto.subtle.decrypt(
  {name:'AES-GCM', iv:bytes.slice(0,12), tagLength:128}, key, bytes.slice(12))
async function get(path, signal) {
  const res = await fetch(path,{cache:'no-store',signal,credentials:'omit'})
  if(!res.ok) throw Error('Network')
  return res
}
let busy = false, dispose
function lock() {
  forget()
  dispose?.()
  dispose = undefined
  exhibit.hidden = true
  exhibit.replaceChildren()
  document.documentElement.classList.remove('locked')
  document.documentElement.removeAttribute('data-theme')
  find('meta[name="theme-color"]').content='#0b0d12'
  gate.hidden = false
  form.reset()
  message.textContent=''
  window.scrollTo(0,0)
}
async function enter(saved) {
  if(busy || dispose) return
  busy = true
  form.querySelector('button').disabled = true
  message.textContent = '正在解锁…'
  try {
    if(!globalThis.crypto?.subtle) throw Error('Unsupported')
    const code = new TextEncoder().encode(field.value)
    field.value = ''
    const [cfg,bytes] = await Promise.all([
      get('vault/config.json').then(r=>r.json()),get('vault/meta.enc').then(r=>r.arrayBuffer())])
    if(cfg.v!==1 || cfg.kdf!=='PBKDF2-SHA256' || cfg.iter!==210000) throw Error('Configuration')
    let key
    if(saved) {
      if(saved.salt!==cfg.salt) {forget();message.textContent='';return}
      key=await crypto.subtle.importKey('jwk',saved.jwk,'AES-GCM',false,['decrypt'])
    } else {
      const secret=await crypto.subtle.importKey('raw',code,'PBKDF2',false,['deriveKey'])
      code.fill(0)
      key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:cfg.iter,
        salt:Uint8Array.from(atob(cfg.salt),c=>c.charCodeAt(0))},secret,{name:'AES-GCM',length:256},true,['decrypt'])
    }
    const data=JSON.parse(new TextDecoder().decode(await openBlock(key,bytes)))
    if(!saved) {
      try {sessionStorage.setItem(slot,JSON.stringify({salt:cfg.salt,jwk:await crypto.subtle.exportKey('jwk',key)}))} catch {}
    }
    exhibit.append(find('#template').content.cloneNode(true))
    dispose=start(data,key)
    find('#lock').onclick=lock
    gate.hidden=true
    exhibit.hidden=false
    message.textContent=''
  } catch(e) {
    lock()
    message.textContent=e.name==='OperationError' ? '口令不正确' :
      e.message==='Unsupported' ? '请使用支持安全解密的浏览器打开' : '加载失败，请联网刷新重试'
  } finally {
    busy=false
    form.querySelector('button').disabled=false
  }
}
form.onsubmit=e=>{e.preventDefault();enter()}
if('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})
}
window.addEventListener('pageshow',event=>{if(event.persisted && dispose) {
  try {if(!sessionStorage.getItem(slot)) lock()} catch {lock()}
}})
try {
  const saved=JSON.parse(sessionStorage.getItem(slot))
  if(saved) enter(saved)
} catch {forget()}
function start(data,key) {
'use strict'
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const escapeHTML = value => String(value ?? '—').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'}[c]))
const icons = {
  filter:'M3 7h5m4 0h9M3 17h9m4 0h5 M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  chart:'M4 20v-7h3v7z M11 20V4h3v16z M18 20V9h3v11z',
  layers:'m2 7 10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  left:'m15 5-7 7 7 7', right:'m9 5 7 7-7 7', close:'M5 5l14 14 M5 19 19 5',
  up:'m6 15 6-6 6 6', down:'m6 9 6 6 6-6', arrow:'M5 19 19 5 M6 5h13v13',
  search:'M17 10.5a6.5 6.5 0 1 0-13 0 6.5 6.5 0 1 0 13 0 M16 16l5 5',
  sort:'M7 4v16l-4-4 M17 20V4l4 4', frame:'M5 3h14v18H5z M9 17h6',
  zoom:'M17 10.5a6.5 6.5 0 1 0-13 0 6.5 6.5 0 1 0 13 0 M16 16l5 5 M8 10.5h5 M10.5 8v5',
  shrink:'M3 9h6V3 M21 15h-6v6 M9 9 3 3 M15 15l6 6',
  sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.4 1.4 M17.6 17.6 19 19 M5 19l1.4-1.4 M17.6 6.4 19 5',
  moon:'M21 14A9.2 9.2 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z',
  save:'M12 3v12m-5-5 5 5 5-5 M4 16v4h16v-4',
}
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`
$$('[data-icon]').forEach(i => {i.innerHTML = icon(i.dataset.icon)})
const num = v => v == null ? '—' : v.toLocaleString('zh-CN')
const pct = v => v == null ? '—' : (100*v).toFixed(2)+'%'
const pad = n => String(n).padStart(2,'0')
const safe = escapeHTML
const short = name => name.replace('.safetensors','')
const names = {
  Ricecake_Anime_Turbo_R4:'ricecake · 动漫 Turbo',
  Krea2_2Stage_Bislerp:'Krea 2 · 双段 bislerp',
  Krea2_2Stage_Bicubic:'Krea 2 · 双段 bicubic',
  MOSS_to_Krea2_Img2Img:'MOSS → Krea 2',
  MOSS_2K_Native:'MOSS · 原生 2K',
  'Qwen2511+Krea2':'Qwen 2511 → Krea 2',
}
const familyName = name => names[name] || name.split('+').map(x => names[x] || x).join(' / ')
const label = w => /*PRIVATE*/w.is_outtake ? '遗珠池' : /*END*/ w.collection==='studio' ? '画廊上新' : w.post_number ? `P${w.post_number} · ${pad(w.slide)}` : w.style_id
const seriesKey = w => w.drop_id || w.post_id
const role = w => w.character_group
let grouped=false, activeRole=null, roleOrder='recent', returnY=0
let includeOuttakes=false
const albums=new Map()
const featured = w => !w.is_outtake
function albumCover(items) {
  return items.find(w=>w.width<w.height /*PRIVATE*/&& w.status!=='deleted'/*END*/) || items[0]
}
function albumInfo(items) {
  const codes=items.map(w=>w.code).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)))
  if(codes.length===1) return codes[0]
  const end=codes[codes.length-1]
  if(Number(end.slice(1))-Number(codes[0].slice(1))===codes.length-1) return codes[0]+'–'+end
  return new Set(items.map(w=>w.workflow_family)).size+' 种工作流'
}
let db, works, stats, scope, results, collection = '', coverIndex = 0, covers
const query = $('#search input'), aspect = $('#aspect'), family = $('#family'), sort = $('#sort')
function theme(light) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark'
  $('meta[name="theme-color"]').content = light ? '#f6f6f8' : '#0b0d12'
  $('#theme').innerHTML = icon(light ? 'moon' : 'sun')
  $('#theme').setAttribute('aria-label', light ? '切换暗色主题' : '切换亮色主题')
}
try {theme(localStorage.getItem('beta-theme') === 'light')} catch {theme(false)}
$('#theme').onclick = () => {
  theme(document.documentElement.dataset.theme !== 'light')
  try {localStorage.setItem('beta-theme',document.documentElement.dataset.theme)} catch {}
}
function tab(id) {
  $$('main>section').forEach(s => {s.hidden = s.id !== id})
  $$('nav button').forEach(b => b.setAttribute('aria-current',b.dataset.tab === id ? 'page' : 'false'))
  window.scrollTo(0,0)
}
function reset() {
  grouped=false
  includeOuttakes=false
  activeRole=null
  query.value = aspect.value = family.value = collection = ''
  toggleFilters(false)
  scope = null
  sort.selectedIndex = 0
}
function selectGroup(type, key, text) {
  reset()
  scope = {type, key, text}
  sort.value = 'new'
  render()
  tab('gallery')
}
function chips(target, choices, action) {
  target.innerHTML = choices.map(([key,name]) => `<button class="pill" value="${safe(key)}">${safe(name)}</button>`).join('')
  target.onclick = e => {
    const b = e.target.closest('button')
    if (!b) return
    action(b.value)
    b.scrollIntoView({block:'nearest', inline:'nearest'})
  }
}
function mark(target, val) {
  target.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',b.value===val))
}
function showCover(delta) {
  coverIndex = (coverIndex+delta+covers.length)%covers.length
  const w = covers[coverIndex]
  const series = works.filter(x => x.collection===w.collection && seriesKey(x)===seriesKey(w))
  const studio = w.collection==='studio'
  resetImages('#feature img')
  const hero = $('#feature')
  hero.innerHTML = `<img alt="" data-path="${w.thumb_url}">
    <div class="feature-copy"><div class="eyebrow"><em></em>本期精选 <span>/</span> ${studio?'画廊上新':'P'+w.post_number}</div>
    <strong>${safe(studio?w.post_title:role(w))}</strong><p>${safe(studio?w.published_at.slice(0,10):w.ip)}<span>·</span>${series.length} 幅作品</p>
    <span class="cta">浏览组图 ${icon('arrow')}</span></div>`
  observer.observe(hero.querySelector('img'))
  hero.onclick = () => openViewer(series,0)
  $('#position').innerHTML = `${pad(coverIndex+1)} <span>/ ${pad(covers.length)}</span>`
}
function toggleFilters(open) {
  $('#filter').setAttribute('aria-expanded',String(open))
  $('.filters').classList.toggle('expanded',open)
  $('.filters').scrollLeft=0
}
function setupGallery() {
  /*PRIVATE*/
  const outtakeCount=works.filter(w=>w.is_outtake).length
  const toggle=$('#includeOuttakes')
  toggle.hidden=!outtakeCount
  toggle.onclick=()=>{
    includeOuttakes=!includeOuttakes
    render()
  }
  /*END*/
  query.placeholder='搜编号 (#'+String(1).padStart(3,'0')+')、角色、IP、配方'
  $('#modes').onclick=e=>{
    const b=e.target.closest('button')
    if(!b || grouped===(b.value==='roles')) return
    reset()
    grouped=b.value==='roles'
    render()
    window.scrollTo(0,0)
  }
  chips($('#order'),[['recent','最新出现'],['many','作品数最多']],value=>{roleOrder=value;render()})
  $('#returnRoles').onclick=()=>{
    activeRole=null
    render()
    window.scrollTo(0,returnY)
  }
  $('#playRole').onclick=()=>openViewer(results,0)
  $('#filter').onclick=()=>toggleFilters($('#filter').getAttribute('aria-expanded')!=='true')
  const posts = works.filter(w => w.collection==='posts')
  const ids = posts.map(w => w.post_number)
  const groups = [['','全部'],['posts',`小红书 P${Math.min(...ids)}–P${Math.max(...ids)}`],['catalog','画风集 v'+db.catalog_version]]
  /*PRIVATE*/
  const pending = posts.find(w => w.status==='pending')
  if (works.some(w=>w.collection==='studio')) groups.splice(1,0,['studio','画廊上新'])
  if (outtakeCount) {
    groups[0][1]+=' '+(works.length-outtakeCount)
    groups.splice(groups[1]?.[0]==='studio'?2:1,0,['outtake','遗珠池 '+outtakeCount])
  }
  if (pending) groups.push(['pending','今晚新品 · '+pending.character])
  /*END*/
  chips($('#collections'), groups, key => {
    if(/^#?\d+$/.test(query.value.trim())) query.value=''
    scope=null
    collection=key
    render()
  })
  for (const flow of new Set(works.map(w => w.workflow_family))) family.add(new Option(familyName(flow),flow))
  covers = works.filter(w => featured(w) && seriesKey(w) && /*PRIVATE*/w.status!=='deleted' && /*END*/w.width>w.height)
    .filter((w,i,rows) => i===rows.findIndex(x => x.collection===w.collection && seriesKey(x)===seriesKey(w))).slice(0,5)
  if (covers.length) showCover(0)
  $('#prevCover').onclick = () => showCover(-1)
  $('#nextCover').onclick = () => showCover(1)
  let start
  $('#feature').ontouchstart = e => {start=e.touches[0]}
  $('#feature').ontouchend = e => {
    const dx = e.changedTouches[0].clientX-start.clientX
    if (Math.abs(dx)>50) showCover(dx<0 ? 1 : -1)
  }
  query.oninput = ()=>{
    if(/^#?\d+$/.test(query.value.trim())) {
      grouped=false
      collection=aspect.value=family.value=''
      scope=null
    }
    render()
  }
  for (const field of [aspect,family,sort]) field.onchange = render
  $('#scope').onclick = $('#clear').onclick = () => {reset(); render()}
  $('#wall').onclick = e => {
    const b = e.target.closest('button')
    if (!b) return
    if(grouped && !activeRole) {
      returnY=window.scrollY
      activeRole=role(results[Number(b.dataset.idx)])
      render()
      $('#roleHead').scrollIntoView()
    } else openViewer(results,Number(b.dataset.idx))
  }
  render()
}
function render() {
  const listing=grouped && !activeRole
  $('#browse').hidden=!!activeRole
  $('#roleTools').hidden=!listing
  $('#roleHead').hidden=!activeRole
  $('.filters').hidden=grouped
  $('#filter').hidden=grouped
  mark($('#modes'),grouped?'roles':'all')
  mark($('#order'),roleOrder)
  /*PRIVATE*/$('#includeOuttakes').setAttribute('aria-pressed',includeOuttakes)/*END*/
  $('#filter').classList.toggle('active',!!(aspect.value || family.value || sort.selectedIndex))
  mark($('#collections'),collection)
  for (const el of [aspect,family,sort]) {
    el.parentNode.querySelector('span').textContent = el.selectedOptions[0].textContent
    el.parentNode.classList.toggle('active',!!el.selectedIndex)
  }
  $('#hero').hidden = grouped || !covers.length || !!(scope || query.value || collection || aspect.value || family.value || sort.selectedIndex)
  $('#scope').hidden = !scope
  if (scope) $('#scope').innerHTML = safe(scope.text)+icon('close')
  const term = query.value.toLowerCase().trim()
  const exact = /^#?\d+$/.test(term) ? '#'+term.replace(/^#?0*/,'').padStart(3,'0') : ''
  const inventory = grouped && includeOuttakes || collection==='outtake' || exact ? works : works.filter(featured)
  if(listing) {
    // A search matches albums. Counts and covers still describe the whole visible album.
    albums.clear()
    for(const w of inventory) {
      if(!albums.has(role(w))) albums.set(role(w),[])
      albums.get(role(w)).push(w)
    }
  }
  results = inventory.filter(w => {
    if(exact) return w.code===exact
    if(activeRole) return role(w)===activeRole
    if (scope && w[scope.type]!==scope.key) return false
    if (collection && (/*PRIVATE*/collection==='pending' ? w.status!=='pending' : /*END*/w.collection!==collection)) return false
    if ((aspect.value==='wide' && w.aspect!=='16:9') || (aspect.value==='portrait' && w.width>=w.height)) return false
    if (family.value && w.workflow_family!==family.value) return false
    return !term || [role(w),w.character,w.character_ip,w.ip,w.post_title,label(w),w.style_id,w.workflow_family,familyName(w.workflow_family),
      w.caption,w.recipe_note,...w.base_models,...w.loras.map(l => l.name)].join(' ').toLowerCase().includes(term)
  })
  const key = sort.value
  if (key==='featured' && !scope) results.sort((a,b) => /*PRIVATE*/(a.status==='deleted')-(b.status==='deleted') || /*END*/(a.slide||1)-(b.slide||1))
  // The builder emits newest first, with stable within-series order.
  /*PRIVATE*/else if (key!=='featured' && key!=='new') results.sort((a,b) => (b.metrics?.[key]??-1)-(a.metrics?.[key]??-1))/*END*/
  if(listing) {
    const hits=new Set(results.map(role))
    const sets=[...albums.values()].filter(items=>hits.has(role(items[0])))
    if(roleOrder==='many') sets.sort((a,b)=>b.length-a.length)
    results=sets.map(albumCover)
    $('#roleTools span').textContent=sets.reduce((sum,items)=>sum+items.length,0)+' 幅作品'
  }
  if(activeRole) {
    $('#roleHead h2').textContent=activeRole
    $('#roleHead p').textContent=results[0].character_ip+' · 共 '+results.length+' 幅'
  }
  $('#count').textContent = results.length+(listing?' 角色':'')
  $('#empty').hidden = !!results.length
  $('#wall').classList.toggle('wide',aspect.value==='wide')
  $('#wall').classList.toggle('albums',listing)
  $('#wall').classList.toggle('versions',!!activeRole)
  resetImages('.work img')
  $('#wall').innerHTML = results.map((w,i) => {
    const meta = /*PRIVATE*/w.metrics?.[key] != null ? (key==='cover_ctr' ? pct(w.metrics[key]) : num(w.metrics[key])) : /*END*/w.aspect
    const items=listing && albums.get(role(w))
    const badge=listing ? items.length+' 幅' : w.code
    const caption=listing ? `<b>${safe(role(w))}</b><span>${safe(w.character_ip)}</span><span>${albumInfo(items)}</span>` :
      activeRole ? `<b>${safe(label(w))}</b><span>${safe(familyName(w.workflow_family))}</span>` :
      `<b>${safe(role(w))}</b><span>${label(w)}</span><span>${meta}</span>`
    return `<button class="work" data-idx="${i}" aria-label="${badge} ${safe(role(w))} ${listing?safe(w.character_ip):safe(w.post_title)}">
      <img decoding="async" data-path="${w.thumb_url}" alt="${safe(role(w))}" width="${w.width}" height="${w.height}">
      <span class="badge">${badge}</span>
      ${/*PRIVATE*/w.is_outtake?'<small class="outtake-badge">遗珠</small>':!listing && w.status==='deleted'?'<small>删稿</small>':/*END*/''}
      <span class="caption">${caption}</span></button>`
  }).join('')
  $$('.work img').forEach(img=>observer.observe(img))
}

const light = $('#light'), stage = $('#stage'), photo = $('#stage img'), details = $('#details')
let selected, current, scale = 1, panX = 0, panY = 0
function recipe(w) {
  const chips = w.loras.map(l => `<code>${safe(short(l.name))} <strong>× ${safe(l.weight)}</strong></code>`).join('') || '无'
  return `<dl><dt>工作流</dt><dd>${safe(familyName(w.workflow_family))}</dd>
    <dt>底模</dt><dd>${w.base_models.map(x=>safe(short(x))).join(' → ')}</dd>
    <dt>LoRA</dt><dd>${chips}</dd><dt>重绘强度</dt><dd>${safe(w.denoise)}</dd>
    <dt>配方</dt><dd>${safe(w.recipe_note)}</dd>
    ${w.local_edit?`<dt>局修</dt><dd>${safe(w.local_edit)}</dd>`:''}</dl>`
}
function drawer(open) {
  details.hidden = !open
  $('#expand').setAttribute('aria-expanded',open)
  details.scrollTop=0
}
$('#expand').onclick = () => drawer(details.hidden)
function movePhoto(x,y) {
  const maxX = Math.max(0,(photo.clientWidth*scale-stage.clientWidth)/2)
  const maxY = Math.max(0,(photo.clientHeight*scale-stage.clientHeight)/2)
  panX = Math.min(maxX,Math.max(-maxX,x))
  panY = Math.min(maxY,Math.max(-maxY,y))
  photo.style.transform = `translate(${panX}px,${panY}px) scale(${scale})`
}
function zoom(next, point) {
  scale=next
  $('#zoom').innerHTML=icon(next===2?'shrink':'zoom')
  $('#zoom').setAttribute('aria-label',next===2?'还原':'放大')
  const rect=stage.getBoundingClientRect()
  movePhoto(point ? rect.width/2+rect.left-point.clientX : 0,point ? rect.height/2+rect.top-point.clientY : 0)
}
function change(step) {
  current = (current+step+selected.length)%selected.length
  const w = selected[current]
  zoom(1)
  photo.alt = role(w)+' · '+w.post_title
  slide(w)
  $('#index').textContent=`${pad(current+1)}  /  ${pad(selected.length)}`
  $('#identity').textContent=w.code+' · '+role(w)
  $('#save').download=w.id+'.jpg'
  let metrics='', reason=''
  /*PRIVATE*/
  $('#expand span').textContent='配方与数据'
  if (w.is_outtake) reason=`<aside class="filter-reason"><strong>初筛未入选原因</strong><p>${safe(w.filter_reason)}</p></aside>`
  if (w.metrics) metrics=`<p>整帖数据 · ${w.status==='deleted'?'删稿末次':'末次采集'}</p><div class="numbers">${numbers([
    ['浏览',num(w.metrics.views)],['点赞',num(w.metrics.likes)],['收藏',num(w.metrics.collects)],['点击率',pct(w.metrics.cover_ctr)]])}</div>`
  else if(w.status==='pending') metrics='<p>待发布 · 暂无线上数据</p>'
  /*END*/
  details.innerHTML=`<div class="split copyRow"><h2><strong>${w.code}</strong> · ${safe(role(w))}</h2>
    <button id="copyCode" aria-live="polite">复制编号</button></div>
    ${reason}<p>${safe(w.character_ip)}　${label(w)}　${safe(w.post_title)}</p>
    ${w.caption?`<p>${safe(w.caption)}</p>`:''}<p>原图 ${w.width} × ${w.height}　/　${w.aspect}</p>${recipe(w)}${metrics}`
  $('#copyCode').onclick=async e=>{
    const button=e.currentTarget, text=w.code+' '+role(w)
    try {
      await navigator.clipboard.writeText(text)
      button.textContent='已复制'
      setTimeout(()=>{button.textContent='复制编号'},1600)
    } catch {
      const input=document.createElement('input')
      input.value=text
      input.readOnly=true
      input.setAttribute('aria-label','长按复制编号')
      button.replaceWith(input)
      input.select()
    }
  }
  details.scrollTop=0
}
function openViewer(items,i) {
  selected=items
  current=i
  drawer(false)
  light.showModal()
  document.documentElement.classList.add('locked')
  change(0)
}
$('#close').onclick=()=>light.close()
light.onclose=()=>{
  document.documentElement.classList.remove('locked')
  clearSlide()
  fullSet.clear()
  cancelFar()
}
$('.back').onclick=()=>change(-1)
$('.forward').onclick=()=>change(1)
$('#zoom').onclick=()=>zoom(3-scale)
light.onkeydown=e=>{
  if(e.key==='ArrowLeft') change(-1)
  if(e.key==='ArrowRight') change(1)
  if(e.key==='Escape') {e.preventDefault();light.close()}
}
let touch, tap, lastTouch=0
stage.addEventListener('touchstart',e=>{
  touch=e.touches.length===1 ? {start:e.touches[0],x:panX,y:panY} : null
},{passive:true})
stage.addEventListener('touchmove',e=>{
  if (!touch || scale===1) return
  const t=e.touches[0]
  movePhoto(touch.x+t.clientX-touch.start.clientX,touch.y+t.clientY-touch.start.clientY)
},{passive:true})
stage.addEventListener('touchend',e=>{
  if(!touch) return
  const t=e.changedTouches[0], dx=t.clientX-touch.start.clientX, dy=t.clientY-touch.start.clientY
  lastTouch=Date.now()
  if(scale===1 && Math.abs(dy)>50 && Math.abs(dy)>Math.abs(dx)*1.4) drawer(dy<0)
  if (scale===1 && Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.4) change(dx<0?1:-1)
  if (Math.hypot(dx,dy)<12) {
    if(tap && lastTouch-tap.time<330 && Math.hypot(t.clientX-tap.x,t.clientY-tap.y)<40) {
      zoom(3-scale,t)
      tap=null
    } else tap={time:lastTouch,x:t.clientX,y:t.clientY}
  } else tap=null
  touch=null
},{passive:true})
stage.ontouchcancel=()=>{touch=null}
stage.ondblclick=e=>{if(Date.now()-lastTouch>500) zoom(3-scale,e)}
stage.onpointerdown=e=>{
  if(e.pointerType==='mouse' && scale===2) {
    stage.setPointerCapture(e.pointerId)
    stage.onpointermove=ev=>movePhoto(panX+ev.movementX,panY+ev.movementY)
  }
}
stage.onlostpointercapture=()=>{stage.onpointermove=null}

/*PRIVATE*/
function numbers(pairs) {
  return pairs.map(([name,value])=>`<div><b>${safe(value)}</b><small>${safe(name)}</small></div>`).join('')
}
function comparisons(groups) {
  return groups.map(g=>`<article class="panel comparison">
    <div class="split"><h3>${safe(familyName(g.name))}</h3><span class="tag">n=${g.n}</span></div>
    <div class="numbers">${numbers([['浏览',num(g.median_views)],['赞',num(g.median_likes)],
      ['藏',num(g.median_collects)],['点击率',pct(g.median_ctr)]])}</div>
    <p>帖龄 ${g.age_range_hours.map(v=>Math.round(v)+'h').join(' – ')} · ${Object.keys(g.ip_counts).length} 个 IP · ${g.n<=2?'仅个案':'未配平'}</p>
  </article>`).join('')
}
function analytics() {
  const a=stats.account_snapshot
  const live=stats.posts_table.filter(p=>p.status==='published')
  const removed=stats.posts_table.filter(p=>p.status==='deleted')
  $('#analytics').innerHTML=`<div class="page-title"><h1>数据复盘</h1><span>截至 ${safe(a.as_of.slice(0,10))}</span></div>
    <div class="numbers kpi panel">${numbers([['粉丝',num(a.followers)],['在线帖',num(a.published_count)],
      ['浏览',num(a.views)],['点赞',num(a.likes)],['收藏',num(a.collects)],
      ['均点击率',pct(a.average_cover_ctr)],['赞藏率',pct(a.like_collect_rate)]])}</div>
    <aside class="panel"><strong>样本边界　n=${live.length} 篇</strong>
      <p>每帖取末次观测。帖龄、IP 与分发期不同，小样本只描述本轮表现，不能据此判断模型优劣。</p>
      <details><summary>查看统计口径</summary>${stats.methodology_guardrails.map(t=>`<p>${safe(t)}</p>`).join('')}</details></aside>
    <div class="split section-title"><h2>在线排行</h2><div id="rankMode" class="chips"></div></div>
    <div class="panel ranking"><p>点标题查看组图　·　右侧为整帖合计</p><div id="ranks"></div></div>
    <h2 class="section-title">工作流家族 <small>各项中位数</small></h2>
    <div class="cards">${comparisons(stats.workflow_groups)}</div>
    <h2 class="section-title">画幅对比 <small>各项中位数</small></h2>
    <div class="cards">${comparisons(stats.format_groups)}</div>
    <h2 class="section-title">删稿复盘 <small>单列，不计入在线统计</small></h2>
    <div class="cards">${removed.map(p=>`<article class="panel"><button data-post="${safe(p.post_id)}">P${p.post_number} · ${safe(p.character)} ${icon('arrow')}</button>
      <p>${safe(p.deleted_reason)}</p><p>末次浏览 ${num(p.views)} · 赞 ${num(p.likes)} · 藏 ${num(p.collects)}</p></article>`).join('')}</div>`
  function rank(mode) {
    mark($('#rankMode'),mode)
    const score=p=>mode==='views'?p.views:p.likes+p.collects
    const order=[...live].sort((a,b)=>score(b)-score(a))
    const max=score(order[0])
    $('#ranks').innerHTML=order.map(p=>`<button data-post="${safe(p.post_id)}"><span>P${p.post_number}</span>
      <div><span>${safe(p.title)}</span><div class="track"><div style="width:${max?score(p)*100/max:0}%"></div></div></div>
      <b>${num(score(p))}</b></button>`).join('')
  }
  chips($('#rankMode'),[['views','浏览'],['combined','赞 + 藏']],rank)
  rank('views')
  $('#analytics').onclick=e=>{
    const b=e.target.closest('[data-post]')
    if(!b) return
    const p=stats.posts_table.find(x=>x.post_id===b.dataset.post)
    selectGroup('post_id',p.post_id,'P'+p.post_number+' · '+p.title)
  }
}
function experiments() {
  const rows=stats.experiments_ledger
  const section=document.createElement('section')
  section.innerHTML=`<h2 class="section-title">离线实验 <small>${rows.length} 项</small></h2>
    <p>标签为编辑归类，只适用于当次配置。n 的计数单位见各条，复用底图不算独立验证。</p>
    <div id="verdicts" class="chips"></div><div class="cards" id="ledger"></div>`
  $('#library').append(section)
  function display(key) {
    mark($('#verdicts'),key)
    $('#ledger').innerHTML=[...rows].reverse().filter(r=>!key||key===r.verdict).map(r=>`<article class="panel">
      <div class="split"><h3>${safe(r.name)}</h3><span class="tag">${r.verdict}</span></div>
      <p>${safe(r.date)} · n=${safe(r.n)} ${safe(r.unit)}</p>
      <p>${safe(r.configuration)}</p><strong>${safe(r.observation)}</strong><p>边界 · ${safe(r.limitations)}</p></article>`).join('')
  }
  chips($('#verdicts'),[['','全部'],...['主力可用','专项有效','已淘汰','待复核'].map(k=>[k,k])],display)
  display('')
}
/*END*/

function library() {
  const posts=works.filter(w=>featured(w) && w.collection!=='catalog' /*PRIVATE*/&& w.status!=='deleted'/*END*/)
  const flows=[...new Set(posts.map(w=>w.workflow_family))]
  let extra=''
  /*PRIVATE*/
  const wf=stats.experiments_ledger.find(x=>x.name.startsWith('WF1'))
  if(wf) extra=`<article class="panel"><h3>MOSS · 布局框与蒙版局修</h3><p>${safe(wf.configuration)}</p>
    <strong>${safe(wf.observation)}</strong><p>n=${wf.n} ${safe(wf.unit)} · ${safe(wf.limitations)}</p></article>`
  /*END*/
  $('#library').innerHTML=`<div class="page-title"><h1>工作流库</h1><span>按图查配方</span></div>
    <div class="cards">${flows.map(flow=>{
      const w=posts.find(x=>x.workflow_family===flow)
      return `<article class="panel"><div class="split"><h3>${safe(familyName(flow))}</h3><button class="jump" data-flow="${safe(flow)}">看图 ${icon('arrow')}</button></div>
        <p>样例 · ${label(w)} ${safe(role(w))}　${w.width} × ${w.height}</p>${recipe(w)}</article>`
    }).join('')}${extra}</div>
    <h2 class="section-title">画风集 v${safe(db.catalog_version)} <small>历史配方</small></h2>
    <div class="cards">${db.styles.map(s=>`<article class="panel">
      <div class="split"><h3>${safe(s.id)} · ${safe(s.name_zh)}</h3><button class="jump" data-style="${safe(s.id)}">看图 ${icon('arrow')}</button></div>
      <p>${safe(s.workflow)}</p><strong>${safe(s.recipe)}</strong><p>适用 · ${safe(s.best_for)}</p><p>注意 · ${safe(s.avoid_for)}</p></article>`).join('')}</div>`
  $('#library').onclick=e=>{
    const b=e.target.closest('.jump')
    if(!b) return
    const {flow,style}=b.dataset
    if(style) selectGroup('workflow_family',style+' · '+db.styles.find(s=>s.id===style).name_zh,style)
    else selectGroup('workflow_family',flow,familyName(flow))
  }
  /*PRIVATE*/experiments()/*END*/
}
const urls=new Map(), jobs=new Map(), queue=[], nearby=new Set()
const abort=new AbortController()
let running=0, sequence=0, tipTimer
let fullSet=new Set()
function drop(path) {
  if(urls.has(path)) URL.revokeObjectURL(urls.get(path))
  urls.delete(path)
}
function prune() {
  const keep=new Set([...nearby].map(el=>el.dataset.path))
  if(light.open) keep.add(selected[current].thumb_url)
  for(const path of urls.keys()) {
    if(path.startsWith('vault/f_') ? !fullSet.has(path) : urls.size>28 && !keep.has(path)) drop(path)
  }
}
function pump() {
  while(running<6 && queue.length) {
    const job=queue.shift()
    running++
    run(job).finally(()=>{running--;jobs.delete(job.path);pump()})
  }
}
async function run({path,resolve,reject}) {
  try {
    const bytes=await (await get(path,abort.signal)).arrayBuffer()
    const plain=await openBlock(key,bytes)
    if(abort.signal.aborted || (path.startsWith('vault/f_') && !fullSet.has(path))) throw Error('Cancelled')
    const url=URL.createObjectURL(new Blob([plain],{type:'image/jpeg'}))
    urls.set(path,url)
    resolve(url)
    prune()
  } catch(e) {reject(e)}
}
function imageURL(path,urgent=false) {
  if(urls.has(path)) return Promise.resolve(urls.get(path))
  if(jobs.has(path)) return jobs.get(path)
  const promise=new Promise((resolve,reject)=>{
    const job={path,resolve,reject}
    if(urgent) queue.unshift(job)
    else queue.push(job)
  })
  jobs.set(path,promise)
  pump()
  return promise
}
function cancelFar() {
  const paths=new Set([...nearby].map(el=>el.dataset.path))
  if(light.open) paths.add(selected[current].thumb_url)
  for(let i=queue.length-1;i>=0;i--) {
    const job=queue[i]
    if(!paths.has(job.path) && !fullSet.has(job.path)) {
      queue.splice(i,1)
      jobs.delete(job.path)
      job.reject(Error('Cancelled'))
    }
  }
  prune()
}
function resetImages(selector) {
  for(const el of $$(selector)) {
    observer.unobserve(el)
    nearby.delete(el)
  }
  cancelFar()
}
const observer=new IntersectionObserver(entries=>{
  for(const {target:el,isIntersecting} of entries) {
    if(!el.isConnected) continue
    if(!isIntersecting) {
      nearby.delete(el)
      el.removeAttribute('src')
      el.classList.remove('ready')
      continue
    }
    nearby.add(el)
    el.onload=()=>el.classList.add('ready')
    imageURL(el.dataset.path).then(url=>{
      if(nearby.has(el) && el.isConnected) el.src=url
    }).catch(()=>{})
  }
  cancelFar()
},{rootMargin:'300px 0px'})
function tip(text) {
  clearTimeout(tipTimer)
  $('#tip').textContent=text
  $('#tip').hidden=false
  tipTimer=setTimeout(()=>{$('#tip').hidden=true},3000)
}
function clearSlide() {
  sequence++
  clearTimeout(tipTimer)
  $('#tip').hidden=true
  photo.removeAttribute('src')
  photo.removeAttribute('data-hd')
  for(const link of [$('#save'),$('#hd')]) link.removeAttribute('href')
}
function slide(w) {
  clearSlide()
  const id=sequence, n=selected.length
  fullSet=new Set([w.full_url,selected[(current+n-1)%n].full_url,selected[(current+1)%n].full_url])
  cancelFar()
  if(urls.has(w.thumb_url)) photo.src=urls.get(w.thumb_url)
  else imageURL(w.thumb_url,true).then(url=>{
    if(id===sequence && !photo.dataset.hd) photo.src=url
  }).catch(()=>{})
  imageURL(w.full_url,true).then(async url=>{
    if(id!==sequence) return
    const hd=new Image()
    hd.src=url
    await hd.decode()
    if(id!==sequence) return
    photo.src=url
    photo.dataset.hd='true'
    $('#save').href=$('#hd').href=url
  }).catch(()=>{if(id===sequence) tip('高清图加载失败，请联网重试')})
  for(const path of fullSet) if(path!==w.full_url) imageURL(path).catch(()=>{})
}
$('#save').onclick=()=>tip(photo.dataset.hd?'也可长按高清图保存到相册':'高清图加载中，请稍后再试')
$('#hd').onclick=()=>{if(!photo.dataset.hd) tip('高清图加载中，请稍后再试')}

db=data.gallery
stats=data.analytics
works=db.works
analytics()
setupGallery()
library()
$('#notice').hidden=true
$$('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab))
$('.brand').onclick=()=>{reset();render();tab('gallery')}
tab('gallery')
return ()=>{
  observer.disconnect()
  abort.abort()
  sequence++
  clearTimeout(tipTimer)
  queue.splice(0).forEach(job=>job.reject(Error('Cancelled')))
  nearby.clear()
  for(const path of urls.keys()) drop(path)
}
}
})()
