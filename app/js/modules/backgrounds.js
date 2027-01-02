{
const {serverPath}=LibreDisplayRuntime.getModule('bootstrap');const {resilientFetch}=LibreDisplayRuntime.getModule('shared');
function decodeGoogleMarkup(text){
  let out=String(text||'');
  for(let i=0;i<3;i++){
    const before=out;
    out=out
      .replace(/\\u003a/gi,':')
      .replace(/\\u003d/gi,'=')
      .replace(/\\u0026/gi,'&')
      .replace(/\\u002f/gi,'/')
      .replace(/\\x3a/gi,':')
      .replace(/\\x3d/gi,'=')
      .replace(/\\x26/gi,'&')
      .replace(/\\x2f/gi,'/')
      .replace(/\\\//g,'/')
      .replace(/&amp;/gi,'&');
    if(out===before)break;
  }
  return out;
}
function googlePhotoRequestSize(quality='auto',viewportWidth=0,viewportHeight=0,dpr=1){
  const sizes={1080:[1920,1080],1440:[2560,1440],'4k':[3840,2160],'8k':[7680,4320]};
  if(sizes[quality])return sizes[quality];
  const pixelWidth=Math.max(0,Number(viewportWidth)||0)*Math.min(4,Math.max(1,Number(dpr)||1));
  const pixelHeight=Math.max(0,Number(viewportHeight)||0)*Math.min(4,Math.max(1,Number(dpr)||1));
  if(pixelWidth>3840||pixelHeight>2160)return sizes['8k'];
  if(pixelWidth>2560||pixelHeight>1440)return sizes['4k'];
  if(pixelWidth>1920||pixelHeight>1080)return sizes['1440'];
  return sizes['1080'];
}
function googlePhotoSizedUrl(raw){
  let u=decodeGoogleMarkup(raw).trim();
  if(!u)return '';
  u=u.replace(/[\\"'`,;]+$/,'');
  const cut=u.search(/[?#]/);
  let base=cut>=0?u.slice(0,cut):u;
  const tail=cut>=0?u.slice(cut):'';
  base=base
    .replace(/=(?:w\d+(?:-h\d+)?|s\d+)(?:-[a-z0-9-]+)?$/i,'')
    .replace(/=d$/i,'');
  const cfg=LibreDisplayRuntime.getModule('config').cfg;
  const [w,h]=googlePhotoRequestSize(cfg?.googlePhotoQuality||'auto',typeof window==='undefined'?1920:window.innerWidth,typeof window==='undefined'?1080:window.innerHeight,typeof devicePixelRatio==='undefined'?1:devicePixelRatio);
  return base+'=w'+w+'-h'+h+'-no'+tail;
}
const GOOGLE_PHOTOS_MAX_ITEMS=1000;
function extractGooglePhotoUrls(html){
  const decoded=decodeGoogleMarkup(html);
  const candidates=[];
  const detailRx=/(https:\/\/(?:lh[3-6]\.googleusercontent\.com|lh3\.ggpht\.com)\/[^\s"'<>\)\]\[,]+)["']?\s*,\s*(\d{2,5})\s*,\s*(\d{2,5})/gi;
  for(const m of decoded.matchAll(detailRx)){
    const w=Number(m[2]), h=Number(m[3]);
    if(w>=500&&h>=300)candidates.push(m[1]);
  }
  if(!candidates.length){
    const broadRx=/https:\/\/(?:lh[3-6]\.googleusercontent\.com|lh3\.ggpht\.com)\/[^\s"'<>\)\]]+/gi;
    for(const m of decoded.matchAll(broadRx))candidates.push(m[0]);
  }
  const seen=new Set();
  const out=[];
  for(const raw of candidates){
    const u=googlePhotoSizedUrl(raw);
    if(!u||seen.has(u))continue;
    seen.add(u);
    out.push(u);
    if(out.length>=GOOGLE_PHOTOS_MAX_ITEMS)break;
  }
  return out;
}
function googleBalancedArrayAt(text,start){
  text=String(text||'');
  if(text[start]!=='[')return '';
  let depth=0,quote='',escaped=false;
  for(let i=start;i<text.length;i++){
    const ch=text[i];
    if(quote){
      if(escaped){escaped=false;continue;}
      if(ch==='\\'){escaped=true;continue;}
      if(ch===quote)quote='';
      continue;
    }
    if(ch==='"'||ch==="'"||ch==='`'){quote=ch;continue;}
    if(ch==='[')depth++;
    else if(ch===']'){
      depth--;
      if(depth===0)return text.slice(start,i+1);
    }
  }
  return '';
}
function googleTopLevelArrayItems(raw){
  raw=String(raw||'').trim();
  if(raw[0]!=='['||raw[raw.length-1]!==']')return [];
  const out=[];
  let start=1,square=0,curly=0,paren=0,quote='',escaped=false;
  for(let i=1;i<raw.length-1;i++){
    const ch=raw[i];
    if(quote){
      if(escaped){escaped=false;continue;}
      if(ch==='\\'){escaped=true;continue;}
      if(ch===quote)quote='';
      continue;
    }
    if(ch==='"'||ch==="'"||ch==='`'){quote=ch;continue;}
    if(ch==='[')square++;
    else if(ch===']')square=Math.max(0,square-1);
    else if(ch==='{')curly++;
    else if(ch==='}')curly=Math.max(0,curly-1);
    else if(ch==='(')paren++;
    else if(ch===')')paren=Math.max(0,paren-1);
    else if(ch===','&&!square&&!curly&&!paren){out.push(raw.slice(start,i).trim());start=i+1;}
  }
  out.push(raw.slice(start,-1).trim());
  return out;
}
function googleTokenFromDataArray(raw){
  const parts=googleTopLevelArrayItems(raw);
  if(parts.length<3)return null;
  const m=/^["']([A-Za-z0-9_-]{1,4096})["']$/.exec(parts[2]||'');
  return m?m[1]:null;
}
function extractGoogleInitialPageToken(html){
  const text=String(html||'');
  const callbackRx=/AF_initDataCallback\(/g;
  for(const callback of text.matchAll(callbackRx)){
    const callbackStart=(callback.index||0)+callback[0].length;
    const callbackEnd=text.indexOf(');</scr'+'ipt>',callbackStart);
    const end=callbackEnd>=0?callbackEnd:Math.min(text.length,callbackStart+8*1024*1024);
    const chunk=text.slice(callbackStart,end);
    const dataMatch=/\bdata\s*:\s*/.exec(chunk);
    if(!dataMatch)continue;
    let pos=dataMatch.index+dataMatch[0].length;
    const tail=chunk.slice(pos);
    if(/^function\s*\(/.test(tail)){
      const returnMatch=/\breturn\s*/.exec(tail.slice(0,512));
      if(!returnMatch)continue;
      pos+=returnMatch.index+returnMatch[0].length;
    }
    while(/\s/.test(chunk[pos]||''))pos++;
    if(chunk[pos]!=='['){
      const nextArray=chunk.indexOf('[',pos);
      if(nextArray<0||nextArray-pos>256)continue;
      pos=nextArray;
    }
    const dataArray=googleBalancedArrayAt(chunk,pos);
    if(!dataArray||!dataArray.includes('googleusercontent.com'))continue;
    const token=googleTokenFromDataArray(dataArray);
    if(token)return token;
  }
  return null;
}
function extractGooglePageRequest(html){
  const m=/snAcKc[^}]*?request:\s*\[\s*"([A-Za-z0-9_-]+)"\s*,\s*null\s*,\s*null\s*,\s*"([A-Za-z0-9_-]+)"/s.exec(String(html||''));
  return m?{albumKey:m[1],authKey:m[2]}:null;
}
function extractGooglePhotoUrlsFromData(dataObj){
  const root=dataObj&&Array.isArray(dataObj.data)?dataObj.data:dataObj;
  const out=[],seen=new Set();
  const add=(raw,w=0,h=0)=>{
    if(typeof raw!=='string'||!/^https:\/\/(?:lh[3-6]\.googleusercontent\.com|lh3\.ggpht\.com)\//i.test(raw))return;
    if(w&&h&&(w<300||h<200))return;
    const u=googlePhotoSizedUrl(raw);
    if(u&&!seen.has(u)){seen.add(u);out.push(u);}
  };
  const walk=(node,depth=0)=>{
    if(depth>18||out.length>=GOOGLE_PHOTOS_MAX_ITEMS)return;
    if(Array.isArray(node)){
      if(typeof node[0]==='string'&&Number.isFinite(Number(node[1]))&&Number.isFinite(Number(node[2])))add(node[0],Number(node[1]),Number(node[2]));
      for(const child of node)walk(child,depth+1);
    }else if(node&&typeof node==='object'){for(const child of Object.values(node))walk(child,depth+1);}
  };
  walk(root);
  if(!out.length){
    const broad=JSON.stringify(root||'').match(/https:\/\/(?:lh[3-6]\.googleusercontent\.com|lh3\.ggpht\.com)\/[^\\"'<>\s,\]]+/gi)||[];
    for(const raw of broad){add(raw);if(out.length>=GOOGLE_PHOTOS_MAX_ITEMS)break;}
  }
  return out;
}
function parseGoogleBatchPage(body){
  let text=String(body||'').trimStart();
  if(text.startsWith(")]}'"))text=text.slice(4).trimStart();
  const line=text.split(/\r?\n/).find(x=>x.trimStart().startsWith('[['));
  if(!line)return null;
  try{
    const outer=JSON.parse(line);
    if(!Array.isArray(outer))return null;
    const entry=outer.find(x=>Array.isArray(x)&&x[0]==='wrb.fr'&&x[1]==='snAcKc'&&typeof x[2]==='string');
    if(!entry)return null;
    const data=JSON.parse(entry[2]);
    if(!Array.isArray(data))return null;
    return {data,nextPageToken:typeof data[2]==='string'&&data[2]?data[2]:null};
  }catch(e){
    console.warn('Google Photos pagination response parse failed',e);
    return null;
  }
}
async function fetchGoogleAlbumPage(request,pageToken){
  const q=new URLSearchParams({albumKey:request.albumKey,authKey:request.authKey,pageToken});
  const res=await resilientFetch(serverPath('/gphotos-page?'+q.toString()),{cache:'no-store'},{timeoutMs:35000,retry:false});
  LibreDisplayRuntime.getModule('remote').noteCacheResponse('https://photos.google.com/',res,'Google Photos',{leaseMs:180000});
  if(!res.ok){
    const msg=await res.text().catch(()=>res.statusText);
    throw new Error('Google Photos pagination HTTP '+res.status+(msg?' — '+msg:''));
  }
  const page=parseGoogleBatchPage(await res.text());
  if(!page)throw new Error('Could not parse a Google Photos continuation page');
  return page;
}
async function extractAllGooglePhotoUrls(html){
  const merged=[];
  const seen=new Set();
  const add=(items)=>{
    for(const u of items||[]){
      if(!u||seen.has(u))continue;
      seen.add(u);merged.push(u);
      if(merged.length>=GOOGLE_PHOTOS_MAX_ITEMS)return false;
    }
    return true;
  };
  add(extractGooglePhotoUrls(html));
  if(merged.length>=GOOGLE_PHOTOS_MAX_ITEMS)return {urls:merged,paginated:false,limitReached:true,pages:1};
  let token=extractGoogleInitialPageToken(html);
  if(!token)return {urls:merged,paginated:false,limitReached:false,pages:1};
  const request=extractGooglePageRequest(html);
  if(!request)throw new Error('Google Photos provided another page, but LibreDisplay could not read the pagination request. Reload the album or update LibreDisplay.');
  let pages=1;
  const seenTokens=new Set();
  while(token&&merged.length<GOOGLE_PHOTOS_MAX_ITEMS){
    if(seenTokens.has(token))throw new Error('Google Photos returned a repeated continuation token');
    seenTokens.add(token);
    const page=await fetchGoogleAlbumPage(request,token);
    pages++;
    add(extractGooglePhotoUrlsFromData(page.data));
    token=page.nextPageToken;
  }
  return {urls:merged,paginated:pages>1,limitReached:merged.length>=GOOGLE_PHOTOS_MAX_ITEMS,pages};
}
LibreDisplayRuntime.exposeModule("backgrounds", {decodeGoogleMarkup,googlePhotoRequestSize,googlePhotoSizedUrl,extractGooglePhotoUrls,googleBalancedArrayAt,googleTopLevelArrayItems,googleTokenFromDataArray,extractGoogleInitialPageToken,extractGooglePageRequest,extractGooglePhotoUrlsFromData,parseGoogleBatchPage,fetchGoogleAlbumPage,extractAllGooglePhotoUrls}, {
  "GOOGLE_PHOTOS_MAX_ITEMS": {configurable:true,get:()=>GOOGLE_PHOTOS_MAX_ITEMS}
}, {globals:false});
}
{
const {serverPath}=LibreDisplayRuntime.getModule('bootstrap');
const VIDEO_EXTENSIONS=new Set(['.mp4','.webm','.ogv','.m4v','.mov']);
const MJPEG_EXTENSIONS=new Set(['.mjpg','.mjpeg','.mpjpg']);
const MOTION_IMAGE_EXTENSIONS=new Set(['.gif']);
function backgroundMediaPath(value){const raw=String(value||'');try{const u=new URL(raw,location.href),p=u.searchParams.get('path');return decodeURIComponent(p||u.pathname||raw).toLowerCase();}catch(_e){return raw.toLowerCase();}}
function backgroundMediaKind(value){const raw=String(value||'');if(raw.startsWith('/media-mjpeg?'))return 'mjpeg';const path=backgroundMediaPath(raw),dot=path.lastIndexOf('.'),ext=dot>=0?path.slice(dot):'';if(MJPEG_EXTENSIONS.has(ext))return 'mjpeg';if(VIDEO_EXTENSIONS.has(ext))return 'video';return 'image';}
function backgroundMediaIsMotion(value){const path=backgroundMediaPath(value),dot=path.lastIndexOf('.'),ext=dot>=0?path.slice(dot):'';return backgroundMediaKind(value)!=='image'||MOTION_IMAGE_EXTENSIONS.has(ext);}
function backgroundMediaAssetUrl(value){const raw=String(value||'');return raw.startsWith('/media?')||raw.startsWith('/media-mjpeg?')?serverPath(raw):serverPath('/proxy?url='+encodeURIComponent(raw));}
function backgroundLayerMedia(layer,kind=null){if(!layer)return null;const resolved=kind||layer.dataset.mediaKind||'image';return resolved==='video'?layer.querySelector('video'):layer.querySelector('img');}
function backgroundMediaHasVisual(layer){if(!layer)return false;const kind=layer.dataset.mediaKind||'image',el=backgroundLayerMedia(layer,kind);return kind==='video'?!!(el&&el.readyState>=2&&el.videoWidth>0):!!(el&&el.complete&&el.naturalWidth>0);}
function resetBackgroundVideo(video){if(!video)return;const loaded=!!(video.getAttribute?.('src')||video.currentSrc||Number(video.readyState)>0);if(video.paused===false)try{video.pause();}catch(_e){}if(loaded){video.removeAttribute('src');video.load?.();}}
function resetBackgroundLayerMedia(layer){if(!layer)return;cancelBackgroundMediaLoad(layer);layer.classList.remove('ld-bg-transitioning','ld-bg-retired','ld-bg-prepared','ld-bg-prewarming','ld-bg-prewarmed','ld-bg-retiring','ld-bg-outgoing-fade');const img=layer.querySelector('img'),video=layer.querySelector('video');if(video){resetBackgroundVideo(video);video.style.display='none';}if(img){img.removeAttribute('src');img.style.display='none';}layer.dataset.mediaKind='';layer.dataset.remoteUrl='';}
async function activateBackgroundLayerMedia(layer){if(!layer)return;const kind=layer.dataset.mediaKind||'image',img=layer.querySelector('img'),video=layer.querySelector('video');if(img)img.style.display=kind==='video'?'none':'block';if(video){video.style.display=kind==='video'?'block':'none';if(kind==='video'&&!document.documentElement.classList.contains('ld-reduce-motion')){try{
      await Promise.race([video.play(),new Promise(resolve=>setTimeout(resolve,1500))]);
      if(!video.paused&&typeof video.requestVideoFrameCallback==='function')await new Promise(resolve=>{
        const id=video.requestVideoFrameCallback(()=>{clearTimeout(timer);resolve();});
        const timer=setTimeout(()=>{video.cancelVideoFrameCallback?.(id);resolve();},180);
      });
    }catch(_e){}}}}
function deactivateBackgroundLayerMedia(layer,clear=false){if(!layer)return;const video=layer.querySelector('video');if(video?.paused===false)try{video.pause();}catch(_e){}if(clear){
    if(layer._ldCacheObjectUrl){try{URL.revokeObjectURL(layer._ldCacheObjectUrl);}catch(_e){}layer._ldCacheObjectUrl=null;}
    resetBackgroundLayerMedia(layer);
  }}
function backgroundTransitionMask(layer){if(!layer)return null;let mask=layer.querySelector('.ld-bg-transition-mask');if(!mask){mask=document.createElement('i');mask.className='ld-bg-transition-mask';mask.setAttribute('aria-hidden','true');layer.appendChild(mask);}return mask;}
const backgroundMaskAnimations=new WeakMap();
function cancelBackgroundMaskAnimation(mask){const animation=backgroundMaskAnimations.get(mask);if(!animation)return;backgroundMaskAnimations.delete(mask);try{animation.cancel();}catch(_e){}}
function resetBackgroundTransitionMask(layer){const mask=layer?.querySelector?.('.ld-bg-transition-mask');if(!mask)return;cancelBackgroundMaskAnimation(mask);if(mask.style.opacity!=='0')mask.style.opacity='0';}
function animateBackgroundTransitionMask(mask,from,to,duration){if(!mask)return Promise.resolve();cancelBackgroundMaskAnimation(mask);mask.style.opacity=String(from);if(document.documentElement.classList.contains('ld-reduce-motion')||typeof mask.animate!=='function'||duration<=0){mask.style.opacity=String(to);return Promise.resolve();}const animation=mask.animate([{opacity:String(from)},{opacity:String(to)}],{duration,easing:'cubic-bezier(.22,.61,.36,1)',fill:'forwards'});backgroundMaskAnimations.set(mask,animation);return animation.finished.catch(()=>{}).then(()=>{if(backgroundMaskAnimations.get(mask)!==animation)return;mask.style.opacity=String(to);cancelBackgroundMaskAnimation(mask);});}
async function decodeBackgroundImage(layer,img,remoteUrl,priority='low',timeout=2500){const src=img.src,valid=()=>layer.dataset.remoteUrl===remoteUrl&&img.src===src,perf=LibreDisplayRuntime.getModule('performance');let timer=0;try{if(priority==='low'&&perf?.frontendCapabilities?.().pi4Class&&perf?.renderWorkTurn){if(!await perf.renderWorkTurn('background-decode-commit',{maxWaitMs:1600,valid})||!valid())return false;}if(!valid())return false;perf?.reserveRenderWindow?.('background-image-decode',360);const started=performance.now(),decode=img.decode();perf?.recordFrameWork?.('background-decode-dispatch',started);await Promise.race([Promise.resolve(decode),new Promise(resolve=>{timer=setTimeout(resolve,timeout);})]);}catch{}finally{if(timer)clearTimeout(timer);}return valid();}
const backgroundMediaLoads=new WeakMap();
function cancelBackgroundMediaLoad(layer){backgroundMediaLoads.get(layer)?.cancel();}
function waitBackgroundMedia(layer,media,remoteUrl,assetUrl,kind,priority='low'){cancelBackgroundMediaLoad(layer);return new Promise(resolve=>{const video=kind==='video',event=video?'onloadeddata':'onload';let timer=0,settled=false,decoding=false,src='';const record={cancel:()=>finish(false)},valid=()=>backgroundMediaLoads.get(layer)===record&&layer.dataset.remoteUrl===remoteUrl&&layer.dataset.mediaKind===kind&&media.src===src,visual=()=>video?media.readyState>=2&&media.videoWidth>0:media.naturalWidth>0;function finish(ok){if(settled)return;settled=true;clearTimeout(timer);if(media[event]===loaded)media[event]=null;if(media.onerror===failed)media.onerror=null;if(backgroundMediaLoads.get(layer)===record)backgroundMediaLoads.delete(layer);resolve(!!ok);}async function done(ok){if(settled||decoding)return;if(!ok||!valid()||!visual()){finish(false);return;}decoding=true;try{if(kind==='image'&&typeof media.decode==='function')ok=await decodeBackgroundImage(layer,media,remoteUrl,priority);finish(ok&&valid()&&visual());}catch{finish(false);}}const loaded=()=>done(true),failed=()=>finish(false);backgroundMediaLoads.set(layer,record);media[event]=loaded;media.onerror=failed;try{media.src=assetUrl;src=media.src;if(video)media.load();}catch{finish(false);return;}timer=setTimeout(()=>{if(decoding)finish(false);else if(valid()&&visual()&&(video||media.complete))done(true);else finish(false);},20000);if(visual()&&(video||media.complete))setTimeout(loaded,0);});}
function loadBackgroundMedia(layer,remoteUrl,priority='low'){
  if(!layer||!remoteUrl)return Promise.resolve(false);const kind=backgroundMediaKind(remoteUrl),assetUrl=backgroundMediaAssetUrl(remoteUrl),img=layer.querySelector('img'),video=layer.querySelector('video');if(!img||!video)return Promise.resolve(false);
  if(layer.dataset.remoteUrl===remoteUrl&&layer.dataset.mediaKind===kind&&backgroundMediaHasVisual(layer))return Promise.resolve(true);
  deactivateBackgroundLayerMedia(layer,false);if(kind==='video')img.removeAttribute('src');else resetBackgroundVideo(video);
  layer.dataset.remoteUrl=remoteUrl;layer.dataset.mediaKind=kind;
  if(kind==='video'){video.style.display='block';img.style.display='none';video.muted=true;video.loop=true;video.playsInline=true;video.autoplay=false;video.preload='auto';return waitBackgroundMedia(layer,video,remoteUrl,assetUrl,kind,priority);}
  video.style.display='none';img.style.display='block';try{img.fetchPriority=priority;}catch(_e){}return waitBackgroundMedia(layer,img,remoteUrl,assetUrl,kind,priority);
}
function backgroundDecodedResolution(layer=null,viewportWidth=window.innerWidth,viewportHeight=window.innerHeight,dpr=window.devicePixelRatio||1,fit=LibreDisplayRuntime.getModule('config').cfg.bgFit){
  layer=layer||document.getElementById(LibreDisplayRuntime.getModule('config').bgActiveLayerId)||document.getElementById('bg');
  const media=layer?.dataset?.mediaKind||'image',node=layer?.querySelector(media==='video'?'video':'img');
  const width=media==='video'?Number(node?.videoWidth)||0:Number(node?.naturalWidth)||0;
  const height=media==='video'?Number(node?.videoHeight)||0:Number(node?.naturalHeight)||0;
  const vw=Math.max(1,Number(viewportWidth)||1),vh=Math.max(1,Number(viewportHeight)||1);
  const pixelRatio=Math.min(4,Math.max(1,Number(dpr)||1));
  const scale=width&&height?((fit==='contain'?Math.min:Math.max)(vw/width,vh/height)):0;
  return {width,height,viewportPixels:[Math.round(vw*pixelRatio),Math.round(vh*pixelRatio)],fit:fit==='contain'?'contain':'cover',
    upscale:!!scale&&scale*pixelRatio>1.015,requiredScale:scale*pixelRatio,media};
}
function refreshBackgroundResolutionStatus(){
  const status=document.getElementById('s-bg-resolution-status');if(!status)return;
  const layer=null,row=backgroundDecodedResolution(layer);
  const format=(w,h)=>`${w.toLocaleString()}×${h.toLocaleString()}`;
  if(cfg.backgroundSource==='none'){status.textContent='Photo background is disabled.';return;}
  if(!row.width||!row.height){status.textContent='No decoded photo available yet. Select a source and load a background, then check again.';return;}
  const label=row.media==='video'?'Video frame':'Decoded image';
  const px=format(...row.viewportPixels),native=format(row.width,row.height);
  const verdict=row.upscale?'Upscaled to fill the displayed area — fine detail may look softer. Use a larger source image.':'Enough decoded pixels for the displayed area at this browser size.';
  status.textContent=`${label}: ${native} · This browser: ${px} physical pixels · ${row.fit} · ${verdict}`;
}
document.addEventListener('click',event=>{if(event.target?.closest?.('#s-bg-diagnostic-refresh'))refreshBackgroundResolutionStatus();});
window.addEventListener('resize',()=>{if(document.getElementById('s-bg-resolution-status'))refreshBackgroundResolutionStatus();});
LibreDisplayRuntime.exposeModule('backgrounds',{VIDEO_EXTENSIONS,MJPEG_EXTENSIONS,MOTION_IMAGE_EXTENSIONS,backgroundMediaPath,backgroundMediaKind,backgroundMediaIsMotion,backgroundMediaAssetUrl,backgroundLayerMedia,backgroundMediaHasVisual,resetBackgroundLayerMedia,activateBackgroundLayerMedia,deactivateBackgroundLayerMedia,backgroundTransitionMask,resetBackgroundTransitionMask,animateBackgroundTransitionMask,waitBackgroundMedia,loadBackgroundMedia,backgroundDecodedResolution,refreshBackgroundResolutionStatus},{},{globalFunctions:[],globalStates:[]});
}
{
let backgroundRecoveryTimer=null,backgroundRecoveryAttempt=0,recoveryCycle=0,backgroundRecoverySource='';
function currentBackgroundCfg(){return LibreDisplayRuntime.getModule('config').cfg;}
const BACKGROUND_RECOVERY_DELAYS_MS=[2500,6000,12000,30000,60000];
function stopBackgroundRecovery(){if(backgroundRecoveryTimer){clearTimeout(backgroundRecoveryTimer);backgroundRecoveryTimer=null;}backgroundRecoveryAttempt=0;recoveryCycle=0;backgroundRecoverySource='';}
function visibleBackgroundReady(){const bg=LibreDisplayRuntime.getModule('backgrounds'),layer=bg.activeBackgroundLayer?.();return !!(layer?.classList.contains('show')&&bg.backgroundMediaHasVisual(layer));}
function scheduleBackgroundRecovery(reason='load failed'){
  const cfg=currentBackgroundCfg();
  if(cfg.backgroundSource==='none'||visibleBackgroundReady()){stopBackgroundRecovery();return false;}
  const fingerprint=LibreDisplayRuntime.getModule('backgrounds').backgroundSourceFingerprint(cfg);
  if(fingerprint!==backgroundRecoverySource){if(backgroundRecoveryTimer)clearTimeout(backgroundRecoveryTimer);backgroundRecoveryTimer=null;backgroundRecoveryAttempt=0;recoveryCycle=0;backgroundRecoverySource=fingerprint;}
  if(backgroundRecoveryTimer)return false;
  const delay=BACKGROUND_RECOVERY_DELAYS_MS[Math.min(backgroundRecoveryAttempt,BACKGROUND_RECOVERY_DELAYS_MS.length-1)];
  backgroundRecoveryAttempt=Math.min(backgroundRecoveryAttempt+1,BACKGROUND_RECOVERY_DELAYS_MS.length-1);
  LibreDisplayRuntime.getModule('backgrounds').backgroundRuntimeEvent('startup-retry-scheduled',{reason,delay});
  backgroundRecoveryTimer=setTimeout(()=>{
    const cfg=currentBackgroundCfg();
    backgroundRecoveryTimer=null;
    if(cfg.backgroundSource==='none'||LibreDisplayRuntime.getModule('backgrounds').backgroundSourceFingerprint(cfg)!==fingerprint||visibleBackgroundReady()){if(visibleBackgroundReady())stopBackgroundRecovery();return;}
    recoveryCycle++;
    LibreDisplayRuntime.getModule('backgrounds').backgroundRuntimeEvent('startup-retry',{reason,cycle:recoveryCycle});
    if(cfg.backgroundSource==='stock')void LibreDisplayRuntime.getModule('backgrounds').loadStockBackground();
    else if(cfg.backgroundSource==='google'&&cfg.photosUrl)void LibreDisplayRuntime.getModule('backgrounds').loadPhotos(cfg.photosUrl);
    else if(cfg.backgroundSource==='folders'&&cfg.mediaFolders?.length)void LibreDisplayRuntime.getModule('backgrounds').loadFolderBackgrounds(cfg.mediaFolders,cfg.mediaRecursive,cfg.backgroundMotionEnabled);
  },delay);
  return true;
}
window.addEventListener('online',()=>{if(backgroundRecoveryTimer&&!visibleBackgroundReady()){clearTimeout(backgroundRecoveryTimer);backgroundRecoveryTimer=null;backgroundRecoveryAttempt=0;scheduleBackgroundRecovery('connection restored');}});
function backgroundRecoveryCycle(){return recoveryCycle;}
function backgroundRecoveryPending(){return !!backgroundRecoveryTimer;}
LibreDisplayRuntime.exposeModule('backgrounds',{stopBackgroundRecovery,visibleBackgroundReady,scheduleBackgroundRecovery,backgroundRecoveryCycle,backgroundRecoveryPending},{},{globalFunctions:[],globalStates:[]});
}
{
const configApi=LibreDisplayRuntime.getModule('config');
const performanceApi=LibreDisplayRuntime.getModule('performance');
const {serverPath}=LibreDisplayRuntime.getModule('bootstrap');
const {fetchRemoteText,escHtml,scaledClamp,resilientFetch,uiCfg}=LibreDisplayRuntime.getModule('shared');
const {stopBackgroundRecovery,visibleBackgroundReady,scheduleBackgroundRecovery,backgroundRecoveryCycle,backgroundRecoveryPending,extractAllGooglePhotoUrls,extractGooglePhotoUrls,extractGoogleInitialPageToken,extractGooglePageRequest,fetchGoogleAlbumPage,GOOGLE_PHOTOS_MAX_ITEMS,backgroundMediaKind,backgroundMediaIsMotion,backgroundMediaHasVisual,backgroundDecodedResolution,refreshBackgroundResolutionStatus,resetBackgroundLayerMedia,activateBackgroundLayerMedia,deactivateBackgroundLayerMedia,backgroundTransitionMask,resetBackgroundTransitionMask,animateBackgroundTransitionMask,loadBackgroundMedia}=LibreDisplayRuntime.getModule('backgrounds');
const BACKGROUND_SOURCE_PRIVACY=Object.freeze({google:Object.freeze({name:'Google Photos shared album',access:'no-key',dataFlow:'provider-cloud',dataLeavesDevice:true,privacyNote:'LibreDisplay fetches the public shared-album link and photo assets from Google. No Google account or API key is required by LibreDisplay.',freedomAlternative:'Local / NAS media folders avoid third-party photo hosting and can stay under your control.'}),stock:Object.freeze({name:'SourceSplash stock photos',access:'no-key',dataFlow:'public-internet',dataLeavesDevice:true,privacyNote:'LibreDisplay sends the selected stock category/query and requested dimensions to SourceSplash and downloads the returned image from an external provider.',freedomAlternative:'Local / NAS media folders avoid the external stock-image service.'})});function backgroundSourcePrivacy(source){return BACKGROUND_SOURCE_PRIVACY[String(source||'')]||null;}function backgroundPrivacyText(source){const meta=backgroundSourcePrivacy(source);if(!meta)return '';const access=meta.access==='no-key'?'No key · no signup':'Access model not declared',flow=meta.dataFlow==='provider-cloud'?'Provider cloud':meta.dataFlow==='public-internet'?'Public Internet service':'External service',data=meta.dataLeavesDevice?`Leaves device · ${flow}`:'Stays on this device';return `${access} · ${data}. ${meta.privacyNote} Freedom-first: ${meta.freedomAlternative}`;}
let bgTimer=null;
const LAST_BACKGROUND_KEY='libredisplay_last_background_v2';
const LAST_BACKGROUND_CACHE='libredisplay-last-background-v1';
const HOT_BACKGROUND_CACHE='libredisplay-background-hot-v1';
const RESERVE_BACKGROUND_CACHE='libredisplay-background-reserve-v1';
const BACKGROUND_CACHE_INDEX_KEY='libredisplay_background_cache_index_v1';
const HOT_BACKGROUND_LIMIT=10;
let lastBackgroundObjectUrl='';
let backgroundCacheFillTimer=null;
let backgroundPreloadTimer=null,backgroundPrewarmTimer=null,backgroundPrewarmPromise=null,backgroundPrewarmLayer=null,backgroundPrewarmSerial=0,backgroundScheduleSerial=0;
let backgroundPersistTimer=null;
let backgroundCleanupTimer=null;
const backgroundLayerUses=new WeakMap();
function claimBackgroundLayer(layer){
  if(layer)backgroundLayerUses.set(layer,(backgroundLayerUses.get(layer)||0)+1);
}
let lastBackgroundPersistAssetAt=0;
const BACKGROUND_PERSIST_ASSET_MIN_MS=10*60*1000;
const backgroundRuntime={transitions:0,lastTransitionMs:0,maxTransitionMs:0,transitionAborts:0,preloads:0,lastPreloadMs:0,maxPreloadMs:0,prewarms:0,lastPrewarmMs:0,maxPrewarmMs:0,prewarmTimeouts:0,outgoingFades:0,crossfades:0,lastCrossfadeMs:0,maxCrossfadeMs:0,maskTransitions:0,lastMaskTransitionMs:0,maxMaskTransitionMs:0,persists:0,persistSkips:0,lastPersistMs:0,cleanups:0,lastCleanupMs:0,cacheAssetsAdded:0,cacheFillRuns:0,cacheFillActive:false,lastCacheFillMs:0,recentEvents:[]};const pi4PrewarmBackoff={failures:0,skips:0,until:0};
const GOOGLE_PROVIDER_RECOVERY_DELAYS_MS=[45000,120000,300000,600000];
let googleProviderRecoveryTimer=null,googleProviderRecoveryAttempt=0,googleProviderRecoveryRunning=false;
function googleProviderCacheStale(albumUrl=cfg.photosUrl){return configApi.staleCacheSources.has(String(albumUrl||''))||configApi.staleCacheSources.has('https://photos.google.com/');}
function stopGoogleProviderRecovery(){if(googleProviderRecoveryTimer){clearTimeout(googleProviderRecoveryTimer);googleProviderRecoveryTimer=null;}googleProviderRecoveryAttempt=0;}
function scheduleGoogleProviderRecovery(albumUrl=cfg.photosUrl){const url=String(albumUrl||'').trim();if(!url||cfg.backgroundSource!=='google'||String(cfg.photosUrl||'').trim()!==url||googleProviderRecoveryTimer||googleProviderRecoveryRunning)return false;const delay=GOOGLE_PROVIDER_RECOVERY_DELAYS_MS[Math.min(googleProviderRecoveryAttempt,GOOGLE_PROVIDER_RECOVERY_DELAYS_MS.length-1)];googleProviderRecoveryTimer=setTimeout(()=>{googleProviderRecoveryTimer=null;runBackgroundIdleTask(()=>{void revalidateGooglePhotosProvider(url);},{timeout:8000});},delay);return true;}
async function revalidateGooglePhotosProvider(albumUrl=cfg.photosUrl){const url=String(albumUrl||'').trim();if(!url||cfg.backgroundSource!=='google'||String(cfg.photosUrl||'').trim()!==url){stopGoogleProviderRecovery();return false;}if(googleProviderRecoveryRunning)return false;googleProviderRecoveryRunning=true;let healthy=false;try{const html=await fetchRemoteText(url);if(cfg.backgroundSource!=='google'||String(cfg.photosUrl||'').trim()!==url)return false;const token=extractGoogleInitialPageToken(html),request=token?extractGooglePageRequest(html):null;if(token&&request)await fetchGoogleAlbumPage(request,token);healthy=!googleProviderCacheStale(url);if(healthy){stopGoogleProviderRecovery();return true;}}catch(_e){}finally{googleProviderRecoveryRunning=false;}if(!healthy){googleProviderRecoveryAttempt=Math.min(googleProviderRecoveryAttempt+1,GOOGLE_PROVIDER_RECOVERY_DELAYS_MS.length-1);scheduleGoogleProviderRecovery(url);}return false;}
function backgroundRuntimeEvent(kind,detail={}){LibreDisplayRuntime.getModule('performance')?.recordRenderActivity?.('background-'+String(kind).replace(/-(?:start|end)$/,''),String(kind).endsWith('-start')?'start':String(kind).endsWith('-end')?'end':'event');const row={kind:String(kind||'event'),at:Date.now(),...detail};backgroundRuntime.recentEvents.push(row);if(backgroundRuntime.recentEvents.length>24)backgroundRuntime.recentEvents.splice(0,backgroundRuntime.recentEvents.length-24);return row;}
function backgroundRuntimeSnapshot(){const inactive=inactiveBackgroundLayer?.();return {...backgroundRuntime,preparedHidden:!!inactive?.classList?.contains('ld-bg-prepared'),prewarmingVisible:!!inactive?.classList?.contains('ld-bg-prewarming'),prewarmedVisible:!!inactive?.classList?.contains('ld-bg-prewarmed'),prewarmInFlight:!!backgroundPrewarmPromise,pi4PrewarmBackoff:{failures:pi4PrewarmBackoff.failures,skips:pi4PrewarmBackoff.skips,remainingMs:Math.max(0,Math.round(pi4PrewarmBackoff.until-performance.now()))},recentEvents:backgroundRuntime.recentEvents.slice(-16)};}
function pi4BackgroundRuntime(){try{return LibreDisplayRuntime.getModule('performance')?.frontendCapabilities?.().pi4Class===true;}catch(_e){return false;}}
function smoothBackgroundRuntime(){try{const caps=LibreDisplayRuntime.getModule('performance')?.frontendCapabilities?.()||{};return caps.pi4Class===true||caps.pi5Class===true;}catch(_e){return false;}}
function runBackgroundIdleTask(task,{timeout=4500,delay=0,stage='background-maintenance',valid=null}={}){const invoke=()=>{const scheduler=LibreDisplayRuntime.getModule('performance')?.renderWorkTurn;if(pi4BackgroundRuntime()&&scheduler){void scheduler(stage,{maxWaitMs:Math.min(2200,timeout),valid,deferWhileBusy:stage==='background-preload'||stage==='background-prewarm'}).then(ok=>{if(ok&&(!valid||valid()))task();});}else if(typeof requestIdleCallback==='function')requestIdleCallback(()=>{if(!valid||valid())task();},{timeout});else setTimeout(()=>{if(!valid||valid())task();},0);};if(delay>0)setTimeout(invoke,delay);else invoke();}
function backgroundRenderReservation(name,ms){LibreDisplayRuntime.getModule('performance')?.reserveRenderWindow?.(name,ms);}
function backgroundPrewarmLead(intervalMs){return pi4BackgroundRuntime()?Math.max(1600,Math.min(4200,intervalMs*.12)):Math.max(4800,Math.min(7500,intervalMs*.18));}
function backgroundAwait(promise,timeoutMs=3500,fallback=null){let timer;return Promise.race([Promise.resolve(promise).catch(()=>fallback),new Promise(resolve=>{timer=setTimeout(()=>resolve(fallback),timeoutMs);})]).finally(()=>clearTimeout(timer));}function backgroundSourceFingerprint(source=cfg){const kind=String(source?.backgroundSource||'none');if(kind==='stock')return ['stock',String(source?.stockCategory||''),String(source?.stockQuery||''),String(source?.stockResolution||'')].join('|');if(kind==='google')return ['google',String(source?.photosUrl||'').trim(),String(source?.googlePhotoQuality||'auto')].join('|');if(kind==='folders'){const folders=[...(source?.mediaFolders||[])].map(x=>String(x||'').trim()).filter(Boolean).sort();return ['folders',source?.mediaRecursive===false?'0':'1',...folders].join('|');}return kind;}
function rememberLastBackground(remoteUrl,persistAsset=true){try{if(remoteUrl)localStorage.setItem(LAST_BACKGROUND_KEY,JSON.stringify({url:remoteUrl,source:cfg.backgroundSource,sourceKey:backgroundSourceFingerprint(cfg),at:Date.now()}));}catch(_e){}if(!remoteUrl||!persistAsset)return;if(backgroundPersistTimer)clearTimeout(backgroundPersistTimer);const pi4=pi4BackgroundRuntime(),since=Date.now()-lastBackgroundPersistAssetAt;if(pi4&&lastBackgroundPersistAssetAt>0&&since<BACKGROUND_PERSIST_ASSET_MIN_MS){backgroundRuntime.persistSkips++;backgroundRuntimeEvent('persist-skip',{remainingMs:BACKGROUND_PERSIST_ASSET_MIN_MS-since});return;}const delay=pi4?30000:2200;backgroundPersistTimer=setTimeout(()=>{backgroundPersistTimer=null;runBackgroundIdleTask(()=>{if(configApi.bgTransitionBusy){rememberLastBackground(remoteUrl,persistAsset);return;}const started=performance.now();backgroundRuntimeEvent('persist-start',{url:remoteUrl});void persistLastBackgroundAsset(remoteUrl).finally(()=>{const elapsed=performance.now()-started;backgroundRuntime.persists++;backgroundRuntime.lastPersistMs=Number(elapsed.toFixed(1));lastBackgroundPersistAssetAt=Date.now();backgroundRuntimeEvent('persist-end',{ms:backgroundRuntime.lastPersistMs});});},{timeout:pi4?12000:2200});},delay);}
async function persistLastBackgroundAsset(remoteUrl){
  if(!remoteUrl||!('caches' in globalThis))return false;
  try{
    if(backgroundMediaKind(remoteUrl)!=='image')return false;const assetUrl=backgroundAssetUrl(remoteUrl),res=await resilientFetch(assetUrl,{cache:'force-cache'},{timeoutMs:12000,attempts:1,retry:false});
    if(!res.ok)return false;
    const type=String(res.headers.get('Content-Type')||'').toLowerCase();if(type&&!type.startsWith('image/'))return false;
    const cache=await caches.open(LAST_BACKGROUND_CACHE);
    const old=await cache.keys();await Promise.all(old.filter(req=>req.url!==new URL(assetUrl,location.href).href).map(req=>cache.delete(req)));
    await cache.put(assetUrl,res.clone());return true;
  }catch(_e){return false;}
}
async function clearLastBackgroundAsset(){
  if(!('caches' in globalThis))return false;
  try{return await caches.delete(LAST_BACKGROUND_CACHE);}catch(_e){return false;}
}
async function loadCachedLastBackground(layer,remoteUrl){
  if(!layer||!remoteUrl||!('caches' in globalThis))return false;
  try{
    if(backgroundMediaKind(remoteUrl)!=='image')return false;const assetUrl=backgroundAssetUrl(remoteUrl),cache=await backgroundAwait(caches.open(LAST_BACKGROUND_CACHE),2200,null);if(!cache)return false;const res=await backgroundAwait(cache.match(assetUrl),2200,null);
    if(!res||!res.ok)return false;
    const blob=await backgroundAwait(res.blob(),2500,null);if(!blob?.size||!String(blob.type||'image/').startsWith('image/'))return false;
    const img=backgroundLayerImage(layer);if(!img)return false;
    if(lastBackgroundObjectUrl){try{URL.revokeObjectURL(lastBackgroundObjectUrl);}catch(_e){}}
    lastBackgroundObjectUrl=URL.createObjectURL(blob);
    const ok=await new Promise(resolve=>{let settled=false,timeout=0;const finish=async good=>{if(settled)return;settled=true;if(timeout)clearTimeout(timeout);img.onload=null;img.onerror=null;if(good&&typeof img.decode==='function'){try{await backgroundAwait(img.decode(),1800,null);}catch(_e){}}resolve(!!good&&img.naturalWidth>0);};img.onload=()=>finish(true);img.onerror=()=>finish(false);timeout=setTimeout(()=>finish(backgroundMediaHasVisual(layer)),4200);layer.dataset.remoteUrl=remoteUrl;img.src=lastBackgroundObjectUrl;if(img.complete)setTimeout(()=>finish(img.naturalWidth>0),0);});
    return ok;
  }catch(_e){return false;}
}
async function restoreLastBackground(cacheOnly=false){
  if(cfg.backgroundSource==='none'||configApi.bgLastUrl)return false;
  let saved=null;try{saved=JSON.parse(localStorage.getItem(LAST_BACKGROUND_KEY)||'null');}catch(_e){}
  if(!saved?.url||saved.source!==cfg.backgroundSource||Date.now()-Number(saved.at||0)>30*24*60*60*1000)return false;
  if(saved.sourceKey&&saved.sourceKey!==backgroundSourceFingerprint(cfg))return false;
  const layer=activeBackgroundLayer();if(!layer)return false;
  let ok=await loadCachedLastBackground(layer,saved.url);
  if(configApi.bgLastUrl)return false;
  if(!ok&&!cacheOnly)ok=await loadBackgroundIntoLayer(layer,saved.url,'high');
  if(configApi.bgLastUrl)return false;
  if(ok){layer.style.zIndex='0';await activateBackgroundLayerMedia(layer);layer.classList.add('show');configApi.bgActiveLayerId=layer.id;configApi.bgLastUrl=saved.url;rememberLastBackground(saved.url,false);stopBackgroundRecovery();return true;}
  return false;
}
function localProxyUrl(remoteUrl){
  return serverPath('/proxy?url='+encodeURIComponent(remoteUrl));
}
function backgroundAssetUrl(value){
  const raw=String(value||'');
  return raw.startsWith('/media?')?serverPath(raw):localProxyUrl(raw);
}
function backgroundCacheIndex(){try{const row=JSON.parse(localStorage.getItem(BACKGROUND_CACHE_INDEX_KEY)||'null');return row&&row.sourceKey===backgroundSourceFingerprint(cfg)?row:null;}catch(_e){return null;}}
function saveBackgroundCacheIndex(hot,reserve){try{localStorage.setItem(BACKGROUND_CACHE_INDEX_KEY,JSON.stringify({sourceKey:backgroundSourceFingerprint(cfg),hot:[...hot],reserve:[...reserve],at:Date.now()}));}catch(_e){}}
function cacheableStillBackground(url){return !!url&&backgroundMediaKind(url)==='image'&&!backgroundMediaIsMotion(url);}
function backgroundReserveCandidateLimit(){const mb=Math.max(0,Math.min(384,Number(cfg.backgroundOfflineCacheMaxMb)||0)),cap=pi4BackgroundRuntime()?12:256;return mb>0?Math.min(cap,Math.ceil(mb/1.5)):0;}
async function backgroundCacheBudgetBytes(){const selectedMb=Math.max(0,Math.min(384,Number(cfg.backgroundOfflineCacheMaxMb)||0));if(cfg.backgroundOfflineCacheEnabled===false||selectedMb<=0)return 0;const selected=selectedMb*1024*1024;try{const estimate=await navigator.storage?.estimate?.(),quota=Number(estimate?.quota),usage=Math.max(0,Number(estimate?.usage)||0);if(Number.isFinite(quota)&&quota>0){const free=Math.max(0,quota-usage),quotaShare=quota*.18,freeShare=free*.55;return Math.max(0,Math.min(selected,quotaShare,freeShare));}}catch(_e){}return Math.min(selected,192*1024*1024);}
async function cachedResponseBytes(cache){let total=0;try{for(const req of await cache.keys()){const res=await cache.match(req),size=Number(res?.headers?.get('content-length'))||0;if(size>0)total+=size;}}catch(_e){}return total;}
async function enforceBackgroundCacheBudget(hotUrls,reserveUrls,budget){const hot=[...hotUrls],reserve=[...reserveUrls];if(!('caches' in globalThis))return {hot,reserve,used:0};try{const hotCache=await caches.open(HOT_BACKGROUND_CACHE),reserveCache=await caches.open(RESERVE_BACKGROUND_CACHE);let used=(await cachedResponseBytes(hotCache))+(await cachedResponseBytes(reserveCache));for(const [cache,list] of [[reserveCache,reserve],[hotCache,hot]])while(used>budget&&list.length){const url=list.pop(),asset=backgroundAssetUrl(url),res=await cache.match(asset),size=Number(res?.headers?.get('content-length'))||0;await cache.delete(asset);used=Math.max(0,used-size);}return {hot,reserve,used};}catch(_e){return {hot,reserve,used:0};}}
async function trimBackgroundCache(cacheName,keepUrls){if(!('caches' in globalThis))return;try{const cache=await caches.open(cacheName),keep=new Set(keepUrls.map(backgroundAssetUrl).map(url=>new URL(url,location.href).href));for(const req of await cache.keys())if(!keep.has(req.url))await cache.delete(req);}catch(_e){}}
function backgroundCacheYield(){return new Promise(resolve=>{const slow=!!navigator.connection?.saveData,pi4=pi4BackgroundRuntime(),delay=pi4?3500:slow?220:90;if(typeof requestIdleCallback==='function')requestIdleCallback(()=>setTimeout(resolve,pi4?1200:0),{timeout:pi4?4500:slow?650:300});else setTimeout(resolve,delay);});}
async function waitForBackgroundCacheQuiet(){if(!pi4BackgroundRuntime())return;for(let i=0;i<20&&(configApi.bgTransitionBusy||configApi.bgPreparePromise);i++)await new Promise(resolve=>setTimeout(resolve,300));}
async function cacheBackgroundAsset(cacheName,remoteUrl,remainingBytes){if(!cacheableStillBackground(remoteUrl)||!('caches' in globalThis)||remainingBytes<=0)return {ok:false,size:0};const assetUrl=backgroundAssetUrl(remoteUrl);try{const cache=await caches.open(cacheName),existing=await cache.match(assetUrl);if(existing)return {ok:true,size:Number(existing.headers.get('content-length'))||0,added:false};const res=await resilientFetch(assetUrl,{cache:'force-cache'},{timeoutMs:15000,attempts:1,retry:false});if(!res.ok)return {ok:false,size:0};const type=String(res.headers.get('content-type')||'').toLowerCase(),size=Number(res.headers.get('content-length'))||0;if(type&&!type.startsWith('image/'))return {ok:false,size:0};if(!size||size>32*1024*1024||size>remainingBytes)return {ok:false,size:0};await cache.put(assetUrl,res.clone());backgroundRuntime.cacheAssetsAdded++;return {ok:true,size,added:true};}catch(_e){return {ok:false,size:0};}}
async function fillBackgroundCaches(urls){if(!('caches' in globalThis)||backgroundRuntime.cacheFillActive)return false;const started=performance.now();backgroundRuntime.cacheFillActive=true;backgroundRuntime.cacheFillRuns++;backgroundRuntimeEvent('cache-fill-start');try{const still=[...new Set((urls||[]).filter(cacheableStillBackground))],hot=still.slice(0,HOT_BACKGROUND_LIMIT),reserve=cfg.backgroundOfflineCacheEnabled===false?[]:still.slice(HOT_BACKGROUND_LIMIT,HOT_BACKGROUND_LIMIT+backgroundReserveCandidateLimit());await waitForBackgroundCacheQuiet();await trimBackgroundCache(HOT_BACKGROUND_CACHE,hot);await backgroundCacheYield();await trimBackgroundCache(RESERVE_BACKGROUND_CACHE,reserve);let budget=await backgroundCacheBudgetBytes(),hotCache=await caches.open(HOT_BACKGROUND_CACHE),reserveCache=await caches.open(RESERVE_BACKGROUND_CACHE),used=(await cachedResponseBytes(hotCache))+(await cachedResponseBytes(reserveCache));for(const [name,list] of [[HOT_BACKGROUND_CACHE,hot],[RESERVE_BACKGROUND_CACHE,reserve]])for(const url of list){if(used>=budget)break;await waitForBackgroundCacheQuiet();const row=await cacheBackgroundAsset(name,url,budget-used);if(row.ok&&row.added)used+=row.size;await backgroundCacheYield();}const actualHot=[],actualReserve=[];for(const [name,list,out] of [[HOT_BACKGROUND_CACHE,hot,actualHot],[RESERVE_BACKGROUND_CACHE,reserve,actualReserve]]){const cache=await caches.open(name);for(const url of list)if(await cache.match(backgroundAssetUrl(url)))out.push(url);}const bounded=await enforceBackgroundCacheBudget(actualHot,actualReserve,budget);saveBackgroundCacheIndex(bounded.hot,bounded.reserve);return true;}finally{backgroundRuntime.cacheFillActive=false;backgroundRuntime.lastCacheFillMs=Number((performance.now()-started).toFixed(1));backgroundRuntimeEvent('cache-fill-end',{ms:backgroundRuntime.lastCacheFillMs});}}
function scheduleBackgroundCacheFill(urls=configApi.bgImages){if(backgroundCacheFillTimer)clearTimeout(backgroundCacheFillTimer);const list=[...(urls||[])],delay=pi4BackgroundRuntime()?300000:4500;backgroundCacheFillTimer=setTimeout(()=>{backgroundCacheFillTimer=null;void fillBackgroundCaches(list);},delay);}
async function loadBackgroundFromCache(layer,remoteUrl,valid=()=>true){
  if(!layer||!cacheableStillBackground(remoteUrl)||!('caches' in globalThis))return false;try{const assetUrl=backgroundAssetUrl(remoteUrl);let res=null;for(const name of [HOT_BACKGROUND_CACHE,RESERVE_BACKGROUND_CACHE]){const cache=await caches.open(name);res=await cache.match(assetUrl);if(res?.ok)break;}if(!res?.ok||!valid())return false;const blob=await res.blob();if(!valid()||!blob.size||!String(blob.type||'image/').startsWith('image/'))return false;const img=backgroundLayerImage(layer),video=layer.querySelector('video');if(!img)return false;if(layer._ldCacheObjectUrl){try{URL.revokeObjectURL(layer._ldCacheObjectUrl);}catch(_e){}}layer._ldCacheObjectUrl=URL.createObjectURL(blob);if(video){try{video.pause();}catch(_e){}video.removeAttribute('src');video.style.display='none';}layer.dataset.remoteUrl=remoteUrl;layer.dataset.mediaKind='image';img.style.display='block';return await LibreDisplayRuntime.getModule('backgrounds').waitBackgroundMedia(layer,img,remoteUrl,layer._ldCacheObjectUrl,'image','low');}catch(_e){return false;}
}
async function restoreBackgroundsFromOfflineCache(){
  const row=backgroundCacheIndex(),candidates=[...(row?.hot||[]),...(row?.reserve||[])].filter(cacheableStillBackground);if(!candidates.length)return false;configApi.bgSourceImages=[...new Set(candidates)];prepareBackgroundOrder(configApi.bgSourceImages,false);setBackgroundStatus(`${configApi.bgSourceImages.length} cached still backgrounds available · offline reserve mode`);const ok=await showBg(configApi.bgIdx,0,configApi.bgSourceSerial);if(ok)scheduleBackgroundRotation();return ok;
}
function mediaFoldersFromText(value){
  return [...new Set(String(value||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean))].slice(0,32);
}
function mediaFoldersFromForm(){
  return mediaFoldersFromText(document.getElementById('s-media-folders')?.value||'');
}
let mediaBrowsePath='';
async function loadMediaFolderBrowser(path=''){
  const list=document.getElementById('media-browser-list'),where=document.getElementById('media-browser-path');
  if(list)list.innerHTML='<div class="settings-note" style="padding:10px;">Loading folders…</div>';
  try{
    const url=serverPath('/api/media/browse'+(path?'?path='+encodeURIComponent(path):''));
    const res=await resilientFetch(url,{cache:'no-store'});
    const data=await res.json().catch(()=>({}));
    if(!res.ok||!data.ok)throw new Error(data.error||('HTTP '+res.status));
    mediaBrowsePath=data.path||'';
    if(where)where.textContent=mediaBrowsePath||'Folder browser';
    const panel=document.getElementById('media-folder-browser');if(panel)panel.dataset.parent=data.parent||'';
    if(list){
      list.innerHTML='';
      for(const d of data.directories||[]){
        const b=document.createElement('button');b.type='button';b.className='media-dir';
        b.innerHTML='<span>📁</span><span class="media-dir-name"></span>';b.querySelector('.media-dir-name').textContent=d.name||d.path;
        b.addEventListener('click',()=>loadMediaFolderBrowser(d.path));list.appendChild(b);
      }
      if(!(data.directories||[]).length)list.innerHTML='<div class="settings-note" style="padding:10px;">No subfolders here.</div>';
    }
  }catch(e){
    if(where)where.textContent='Folder browser unavailable';
    if(list)list.innerHTML='<div class="settings-note" style="padding:10px;color:#fecaca;">'+escHtml(e.message||String(e))+'</div>';
  }
}
function openMediaFolderBrowser(){
  const panel=document.getElementById('media-folder-browser');if(!panel)return;
  panel.classList.toggle('show');
  if(panel.classList.contains('show'))loadMediaFolderBrowser(mediaBrowsePath||mediaFoldersFromForm()[0]||'');
}
function browseMediaParent(){
  const parent=document.getElementById('media-folder-browser')?.dataset.parent||'';
  if(parent)loadMediaFolderBrowser(parent);
}
function addCurrentMediaFolder(){
  if(!mediaBrowsePath)return;
  const input=document.getElementById('s-media-folders');if(!input)return;
  const values=mediaFoldersFromText(input.value);if(!values.includes(mediaBrowsePath))values.push(mediaBrowsePath);
  input.value=values.join('\n');markSettingsDirty();scanFolderBackgroundsFromForm();
}
async function loadFolderBackgrounds(paths=cfg.mediaFolders,recursive=cfg.mediaRecursive,motionEnabled=cfg.backgroundMotionEnabled){
  paths=[...new Set((paths||[]).map(x=>String(x||'').trim()).filter(Boolean))].slice(0,32);
  if(!paths.length){setBackgroundStatus('Add at least one local or mounted NAS picture folder.',true);return;}
  const sourceSerial=++configApi.bgSourceSerial;
  try{
    if(bgTimer){clearInterval(bgTimer);bgTimer=null;}
    clearBackgroundPrepared(true);
    configApi.bgImages=[];configApi.bgSourceImages=[];configApi.bgIdx=0;configApi.bgLastUrl='';
    setBackgroundStatus('Scanning local / NAS media folders…');
    const res=await resilientFetch(serverPath('/api/media/scan'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({paths,recursive:recursive!==false}),cache:'no-store'},{timeoutMs:60000,retry:false});
    const data=await res.json().catch(()=>({}));
    if(sourceSerial!==configApi.bgSourceSerial)return;
    if(!res.ok||!data.ok)throw new Error(data.error||('HTTP '+res.status));
    const allMedia=(data.images||[]).map(x=>x.url).filter(Boolean);configApi.bgSourceImages=motionEnabled===false?allMedia.filter(url=>!backgroundMediaIsMotion(url)):allMedia;
    if(!configApi.bgSourceImages.length){
      const problems=(data.sources||[]).filter(x=>x.error).map(x=>x.path+': '+x.error);
      throw new Error(problems[0]||(motionEnabled===false?'No still-image backgrounds were found. Enable animated / video backgrounds to include moving media.':'No supported image, video, or Motion JPEG files were found in the selected folders'));
    }
    prepareBackgroundOrder(configApi.bgSourceImages,false);
    if(!visibleBackgroundReady())configApi.bgIdx=(configApi.bgIdx+backgroundRecoveryCycle()*4)%configApi.bgImages.length;
    const sourceCount=(data.sources||[]).filter(x=>Number(x.count)>0).length;
    const limit=data.limitReached?' · scan limit reached':'';
    const motionSkipped=allMedia.length-configApi.bgSourceImages.length,motionNote=motionSkipped>0?` · ${motionSkipped} moving item${motionSkipped===1?'':'s'} skipped`:'';setBackgroundStatus(`${configApi.bgSourceImages.length} local/network media items · ${sourceCount} source${sourceCount===1?'':'s'}${motionNote}${limit} · ${cfg.photoIntervalSec?formatBackgroundInterval(cfg.photoIntervalSec):'rotation off'}`);
    const shown=await showBg(configApi.bgIdx,0,sourceSerial);
    if(sourceSerial===configApi.bgSourceSerial){if(!shown)scheduleBackgroundRecovery('folder image load failed');scheduleBackgroundRotation();scheduleBackgroundCacheFill(configApi.bgImages);}
  }catch(e){
    if(sourceSerial!==configApi.bgSourceSerial||await restoreBackgroundsFromOfflineCache()||sourceSerial!==configApi.bgSourceSerial)return;
    console.warn('folder background error',e);
    setBackgroundStatus('Folder background error: '+(e?.message||String(e))+' · retrying automatically',true);
    scheduleBackgroundRecovery('folder scan failed');
  }
}
function scanFolderBackgroundsFromForm(){
  loadFolderBackgrounds(mediaFoldersFromForm(),document.getElementById('s-media-recursive')?.checked!==false,document.getElementById('s-background-motion')?.checked===true);
}
function setBackgroundStatus(text,error=false){
  configApi.lastBackgroundStatus={text:String(text||''),error:!!error,updatedAt:Date.now()};
  setTimeout(updateSettingsOverview,0);
  const el=document.getElementById('background-status');
  if(!el)return;
  el.style.display=text?'block':'none';
  el.style.color=error?'#fecaca':'rgba(255,255,255,.58)';
  el.textContent=text||'';
}
function shuffledCopy(items){
  const out=[...items];
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
function prepareBackgroundOrder(images,keepCurrent=false){
  const source=[...images];
  if(!source.length){configApi.bgImages=[];configApi.bgIdx=0;return;}
  const current=keepCurrent?configApi.bgImages[configApi.bgIdx]:null;
  if(cfg.photoOrder==='shuffle'){
    configApi.bgImages=shuffledCopy(source);
    if(current&&configApi.bgImages.length>1&&configApi.bgImages[0]===current){
      [configApi.bgImages[0],configApi.bgImages[1]]=[configApi.bgImages[1],configApi.bgImages[0]];
    }
    configApi.bgIdx=0;
    return;
  }
  configApi.bgImages=source;
  if(current&&keepCurrent){
    const at=configApi.bgImages.indexOf(current);
    configApi.bgIdx=at>=0?at:0;
  }else{
    configApi.bgIdx=cfg.photoRandomStart&&configApi.bgImages.length>1?Math.floor(Math.random()*configApi.bgImages.length):0;
  }
}
function chooseNextBackgroundIndex(){
  if(configApi.bgImages.length<=1)return 0;
  if(cfg.photoOrder==='random'){
    let next=configApi.bgIdx;
    while(next===configApi.bgIdx)next=Math.floor(Math.random()*configApi.bgImages.length);
    return next;
  }
  if(cfg.photoOrder==='shuffle'&&configApi.bgIdx>=configApi.bgImages.length-1){
    const previous=configApi.bgLastUrl||configApi.bgImages[configApi.bgIdx];
    configApi.bgImages=shuffledCopy(configApi.bgSourceImages);
    if(configApi.bgImages.length>1&&configApi.bgImages[0]===previous){
      [configApi.bgImages[0],configApi.bgImages[1]]=[configApi.bgImages[1],configApi.bgImages[0]];
    }
    return 0;
  }
  return (configApi.bgIdx+1)%configApi.bgImages.length;
}
function nextBackgroundIndex(){
  if(configApi.bgPreparedIndex!==null&&configApi.bgPreparedUrl&&configApi.bgImages[configApi.bgPreparedIndex]===configApi.bgPreparedUrl)return configApi.bgPreparedIndex;
  return chooseNextBackgroundIndex();
}
function backgroundLayerById(id){return document.getElementById(id);}
function backgroundLayerImage(layer){return layer?.querySelector('img')||null;}
function activeBackgroundLayer(){return backgroundLayerById(configApi.bgActiveLayerId)||backgroundLayerById('bg');}
function inactiveBackgroundLayer(){return backgroundLayerById(configApi.bgActiveLayerId==='bg'?'bg-next':'bg');}
function backgroundTransitionDurationMs(layer=null){
  if(document.documentElement.classList.contains('ld-reduce-motion'))return 0;
  const el=layer||inactiveBackgroundLayer();
  if(el){
    const css=getComputedStyle(el),durations=String(css.transitionDuration||'').split(','),delays=String(css.transitionDelay||'').split(',');
    const toMs=value=>{const v=String(value||'').trim();return v.endsWith('ms')?(parseFloat(v)||0):v.endsWith('s')?(parseFloat(v)||0)*1000:0;};
    let maxMs=0;
    for(let i=0;i<durations.length;i++)maxMs=Math.max(maxMs,toMs(durations[i])+toMs(delays[Math.min(i,delays.length-1)]));
    if(maxMs>0)return maxMs;
  }
  return Math.max(0,Number(cfg.bgTransitionSec)||0)*1000;
}
function nextAnimationFrame(){return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));}function boundedBackgroundFrames(maxMs=650){return new Promise(resolve=>{let settled=false;const done=ok=>{if(settled)return;settled=true;clearTimeout(timer);resolve(ok);},timer=setTimeout(()=>done(false),maxMs);requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)));});}
function waitForBackgroundLayerVisible(layer){
  const ms=backgroundTransitionDurationMs(layer);
  if(ms<=5)return Promise.resolve();
  return new Promise(resolve=>{
    let settled=false;
    const done=()=>{if(settled)return;settled=true;layer.removeEventListener('transitionend',onEnd);clearTimeout(timer);resolve();};
    const onEnd=e=>{if(e.target===layer&&e.propertyName==='opacity')done();};
    const timer=setTimeout(done,ms+120);
    layer.addEventListener('transitionend',onEnd);
  });
}
function clearBackgroundPrepared(clearLayer=false){
  backgroundScheduleSerial++;
  if(backgroundPreloadTimer){clearTimeout(backgroundPreloadTimer);backgroundPreloadTimer=null;}if(backgroundPrewarmTimer){clearTimeout(backgroundPrewarmTimer);backgroundPrewarmTimer=null;}
  configApi.bgPreparedIndex=null;configApi.bgPreparedUrl='';configApi.bgPreparePromise=null;backgroundPrewarmSerial++;backgroundPrewarmLayer=null;backgroundPrewarmPromise=null;
  if(clearLayer){const layer=inactiveBackgroundLayer();if(layer&&!layer.classList.contains('show'))resetBackgroundLayerMedia(layer);}
}
function clearBackgroundLayers(){
  clearBackgroundPrepared(false);
  for(const id of ['bg','bg-next']){
    const layer=backgroundLayerById(id);if(!layer)continue;layer.classList.remove('show','ld-bg-transitioning','ld-bg-retired','ld-bg-prepared','ld-bg-prewarming','ld-bg-prewarmed','ld-bg-retiring');layer.style.zIndex='0';resetBackgroundTransitionMask(layer);resetBackgroundLayerMedia(layer);
  }
  configApi.bgActiveLayerId='bg';
}
async function loadBackgroundIntoLayer(layer,remoteUrl,priority='low'){claimBackgroundLayer(layer);const claim=backgroundLayerUses.get(layer),valid=()=>backgroundLayerUses.get(layer)===claim;if(layer&&layer!==activeBackgroundLayer()&&smoothBackgroundRuntime()&&cacheableStillBackground(remoteUrl)&&!(layer.dataset.remoteUrl===remoteUrl&&backgroundMediaHasVisual(layer))){layer.classList.remove('show','ld-bg-retired','ld-bg-prewarming','ld-bg-prewarmed','ld-bg-retiring','ld-bg-transitioning');layer.classList.add('ld-bg-prepared');if(layer.style.zIndex!=='0')layer.style.zIndex='0';}else if(layer&&!cacheableStillBackground(remoteUrl))layer.classList.remove('ld-bg-prepared');if(cacheableStillBackground(remoteUrl)&&navigator.onLine===false&&await loadBackgroundFromCache(layer,remoteUrl,valid))return valid();if(!valid())return false;const ok=await loadBackgroundMedia(layer,remoteUrl,priority);if(!valid())return false;if(ok)return true;return cacheableStillBackground(remoteUrl)?loadBackgroundFromCache(layer,remoteUrl,valid):false;}
async function prewarmBackgroundLayer(layer){if(document.hidden||!smoothBackgroundRuntime()||!layer||layer===activeBackgroundLayer()||!backgroundMediaHasVisual(layer)||(layer.dataset.mediaKind||'image')!=='image')return false;if(backgroundPrewarmPromise&&backgroundPrewarmLayer===layer)return backgroundPrewarmPromise;if(layer.classList.contains('ld-bg-prewarmed'))return true;if(pi4BackgroundRuntime()&&performance.now()<pi4PrewarmBackoff.until&&!configApi.bgTransitionBusy){pi4PrewarmBackoff.skips++;return false;}const serial=++backgroundPrewarmSerial,run=async()=>{const active=activeBackgroundLayer(),started=performance.now();backgroundRuntimeEvent('prewarm-start',{layer:layer.id||''});backgroundRenderReservation('background-prewarm',400);if(active&&active.classList.contains('show')&&active.style.zIndex!=='1')active.style.zIndex='1';if(layer.style.zIndex!=='0')layer.style.zIndex='0';layer.classList.remove('show','ld-bg-retired','ld-bg-prepared','ld-bg-prewarmed','ld-bg-retiring','ld-bg-transitioning');layer.classList.add('ld-bg-prewarming');resetBackgroundTransitionMask(layer);const framed=await boundedBackgroundFrames();if(serial!==backgroundPrewarmSerial)return false;if(!framed||!backgroundMediaHasVisual(layer)){layer.classList.remove('ld-bg-prewarming','ld-bg-prewarmed');layer.classList.add('ld-bg-prepared');active&&(active.style.willChange='');backgroundRuntime.prewarmTimeouts++;if(pi4BackgroundRuntime()){pi4PrewarmBackoff.failures++;if(pi4PrewarmBackoff.failures>=2)pi4PrewarmBackoff.until=performance.now()+300000;}backgroundRuntimeEvent('prewarm-timeout',{layer:layer.id||'',ms:Number((performance.now()-started).toFixed(1))});return false;}layer.classList.remove('ld-bg-prewarming');layer.classList.add('ld-bg-prewarmed');pi4PrewarmBackoff.failures=0;pi4PrewarmBackoff.until=0;const elapsed=performance.now()-started;backgroundRuntime.prewarms++;backgroundRuntime.lastPrewarmMs=Number(elapsed.toFixed(1));backgroundRuntime.maxPrewarmMs=Math.max(backgroundRuntime.maxPrewarmMs,backgroundRuntime.lastPrewarmMs);backgroundRuntimeEvent('prewarm-end',{layer:layer.id||'',ms:backgroundRuntime.lastPrewarmMs});return true;},promise=run();backgroundPrewarmLayer=layer;backgroundPrewarmPromise=promise;return promise.finally(()=>{if(serial===backgroundPrewarmSerial){backgroundPrewarmLayer=null;backgroundPrewarmPromise=null;}});}
async function preloadBackgroundIndex(idx){if(!uiCfg().photoPreload||!configApi.bgImages.length)return false;const i=((idx%configApi.bgImages.length)+configApi.bgImages.length)%configApi.bgImages.length,remoteUrl=configApi.bgImages[i];if(!remoteUrl)return false;const layer=inactiveBackgroundLayer(),started=performance.now(),source=configApi.bgSourceSerial;backgroundRuntimeEvent('preload-start',{index:i});try{const ok=await loadBackgroundIntoLayer(layer,remoteUrl,'low');if(source!==configApi.bgSourceSerial||layer===activeBackgroundLayer()||layer.dataset.remoteUrl!==remoteUrl)return false;if(ok&&smoothBackgroundRuntime()&&(layer.dataset.mediaKind||'image')==='image'){layer.classList.remove('show','ld-bg-retired','ld-bg-prewarming','ld-bg-prewarmed','ld-bg-retiring','ld-bg-transitioning');layer.classList.add('ld-bg-prepared');layer.style.zIndex='0';resetBackgroundTransitionMask(layer);backgroundRuntimeEvent('prepared-hidden',{layer:layer.id||''});}else if(ok){await prewarmBackgroundLayer(layer);}return ok;}finally{const elapsed=performance.now()-started;backgroundRuntime.preloads++;backgroundRuntime.lastPreloadMs=Number(elapsed.toFixed(1));backgroundRuntime.maxPreloadMs=Math.max(backgroundRuntime.maxPreloadMs,backgroundRuntime.lastPreloadMs);backgroundRuntimeEvent('preload-end',{index:i,ms:backgroundRuntime.lastPreloadMs});}}
function prepareUpcomingBackgroundNow(){
  if(document.hidden)return;
  if(!uiCfg().photoPreload||configApi.bgImages.length<=1){clearBackgroundPrepared(false);return;}
  let idx=null;
  if(cfg.photoOrder==='random'){
    idx=configApi.bgIdx;
    while(idx===configApi.bgIdx)idx=Math.floor(Math.random()*configApi.bgImages.length);
  }else if(cfg.photoOrder==='shuffle'&&configApi.bgIdx>=configApi.bgImages.length-1){
    clearBackgroundPrepared(false);return;
  }else{
    idx=(configApi.bgIdx+1)%configApi.bgImages.length;
  }
  const remoteUrl=configApi.bgImages[idx];
  if(configApi.bgPreparedIndex===idx&&configApi.bgPreparedUrl===remoteUrl&&configApi.bgPreparePromise)return;
  configApi.bgPreparedIndex=idx;configApi.bgPreparedUrl=remoteUrl;
  const pending=preloadBackgroundIndex(idx).then(ok=>{
    if(!ok&&configApi.bgPreparePromise===pending&&configApi.bgPreparedUrl===remoteUrl){configApi.bgPreparedIndex=null;configApi.bgPreparedUrl='';configApi.bgPreparePromise=null;backgroundPrewarmSerial++;backgroundPrewarmLayer=null;backgroundPrewarmPromise=null;}
    return ok;
  });
  configApi.bgPreparePromise=pending;
}
function prepareUpcomingBackground(){const schedule=++backgroundScheduleSerial;if(backgroundPreloadTimer){clearTimeout(backgroundPreloadTimer);backgroundPreloadTimer=null;}if(backgroundPrewarmTimer){clearTimeout(backgroundPrewarmTimer);backgroundPrewarmTimer=null;}if(!uiCfg().photoPreload||configApi.bgImages.length<=1){clearBackgroundPrepared(false);return;}const sourceSerial=configApi.bgSourceSerial,valid=()=>schedule===backgroundScheduleSerial&&sourceSerial===configApi.bgSourceSerial&&uiCfg().photoPreload&&configApi.bgImages.length>1,interval=Math.max(0,Number(cfg.photoIntervalSec)||0),intervalMs=Math.max(0,interval*1000),delay=pi4BackgroundRuntime()?Math.max(5000,Math.min(12000,(interval>0?intervalMs*.25:7500))):1200;backgroundPreloadTimer=setTimeout(()=>{backgroundPreloadTimer=null;runBackgroundIdleTask(()=>{if(!configApi.bgTransitionBusy)prepareUpcomingBackgroundNow();else prepareUpcomingBackground();},{timeout:pi4BackgroundRuntime()?9000:1800,stage:'background-preload',valid});},delay);if(smoothBackgroundRuntime()&&intervalMs>0){const lead=backgroundPrewarmLead(intervalMs),prewarmDelay=Math.max(delay+250,intervalMs-lead);backgroundPrewarmTimer=setTimeout(()=>{backgroundPrewarmTimer=null;runBackgroundIdleTask(async()=>{if(configApi.bgTransitionBusy)return;const layer=inactiveBackgroundLayer();if(!configApi.bgPreparedUrl||!configApi.bgPreparePromise||!layer)return;const ready=await configApi.bgPreparePromise.catch(()=>false);const commitValid=()=>valid()&&!configApi.bgTransitionBusy&&ready&&layer===inactiveBackgroundLayer()&&layer.classList.contains('ld-bg-prepared'),turn=LibreDisplayRuntime.getModule('performance')?.renderWorkTurn;if(commitValid()&&(!pi4BackgroundRuntime()||!turn||await turn('background-prewarm-commit',{maxWaitMs:1000,valid:commitValid,deferWhileBusy:true}))&&commitValid())await prewarmBackgroundLayer(layer);},{timeout:Math.max(650,Math.min(1000,lead*.18)),stage:'background-prewarm',valid});},prewarmDelay);}}
function deferBackgroundLayerCleanup(layer){
  if(!layer)return;
  const retiredUse=backgroundLayerUses.get(layer);
  if(layer!==activeBackgroundLayer()&&layer.dataset.mediaKind==='video')deactivateBackgroundLayerMedia(layer);
  if(backgroundCleanupTimer){clearTimeout(backgroundCleanupTimer);backgroundCleanupTimer=null;}const run=()=>{if(retiredUse!==backgroundLayerUses.get(layer)||layer.classList.contains('ld-bg-prepared')||layer===activeBackgroundLayer()||layer.classList.contains('show')||layer.classList.contains('ld-bg-prewarming')||layer.classList.contains('ld-bg-prewarmed'))return;const started=performance.now();backgroundRuntimeEvent('cleanup-start',{layer:layer.id||''});resetBackgroundTransitionMask(layer);deactivateBackgroundLayerMedia(layer,true);backgroundRuntime.cleanups++;backgroundRuntime.lastCleanupMs=Number((performance.now()-started).toFixed(1));backgroundRuntimeEvent('cleanup-end',{layer:layer.id||'',ms:backgroundRuntime.lastCleanupMs});};const delay=pi4BackgroundRuntime()?6500:320;backgroundCleanupTimer=setTimeout(()=>{backgroundCleanupTimer=null;runBackgroundIdleTask(run,{timeout:pi4BackgroundRuntime()?4000:500,stage:'background-cleanup'});},delay);}
function smoothStillCrossfadeDurationMs(){if(document.documentElement.classList.contains('ld-reduce-motion'))return 0;const caps=performanceApi.frontendCapabilities?.()||{};if(caps.pi4Class)return 1250;if(caps.pi5Class)return 1400;const configured=Math.max(0,Number(cfg.bgTransitionSec)||0)*1000;return Math.max(700,Math.min(1600,configured||1200));}
async function fadeOutgoingBackgroundLayer(layer,duration=smoothStillCrossfadeDurationMs()){if(!layer||duration<=0)return null;layer.classList.add('ld-bg-outgoing-fade');layer.style.willChange='opacity';let animation;try{animation=layer.animate([{opacity:'1'},{opacity:'0'}],{duration,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'});}catch(_e){layer.style.willChange='';layer.classList.remove('ld-bg-outgoing-fade');return null;}const finished=await Promise.race([animation.finished.then(()=>true).catch(()=>false),new Promise(resolve=>setTimeout(()=>resolve(false),Math.max(900,duration+700)))]);if(!finished){try{animation.cancel();}catch(_e){}layer.style.opacity='';layer.style.willChange='';layer.classList.remove('ld-bg-outgoing-fade');backgroundRuntime.transitionAborts++;backgroundRuntimeEvent('crossfade-timeout',{layer:layer.id||'',duration});return null;}return animation;}
async function revealBackgroundLayer(layer,remoteUrl){
  const transitionStarted=performance.now();backgroundRuntimeEvent('transition-start');backgroundRenderReservation('background-crossfade',smoothStillCrossfadeDurationMs()+350);
  try{
    const active=activeBackgroundLayer(),hasCurrent=!!(active&&active.classList.contains('show')&&backgroundMediaHasVisual(active)),prewarmed=!!(hasCurrent&&smoothBackgroundRuntime()&&smoothStillCrossfadeDurationMs()>0&&typeof active.animate==='function'&&layer!==active&&layer.classList.contains('ld-bg-prewarmed'));await activateBackgroundLayerMedia(layer);
    if(prewarmed){
      const fadeStarted=performance.now();resetBackgroundTransitionMask(active);resetBackgroundTransitionMask(layer);layer.style.opacity='';active.style.opacity='';layer.style.zIndex='0';active.style.zIndex='1';layer.classList.add('ld-bg-prewarmed');
      const revealFramed=await boundedBackgroundFrames();if(!revealFramed){layer.classList.remove('ld-bg-prewarming','ld-bg-prewarmed','ld-bg-transitioning','ld-bg-retiring','ld-bg-retired');layer.classList.add('ld-bg-prepared');layer.style.zIndex='0';active.style.zIndex='1';active.style.willChange='';active.classList.add('show');backgroundRuntime.transitionAborts++;backgroundRuntimeEvent('reveal-frame-timeout',{layer:layer.id||''});return false;}const outgoingAnimation=await fadeOutgoingBackgroundLayer(active);if(!outgoingAnimation){layer.classList.remove('ld-bg-prewarming','ld-bg-prewarmed','ld-bg-transitioning','ld-bg-retiring','ld-bg-retired');layer.classList.add('ld-bg-prepared');layer.style.zIndex='0';active.style.zIndex='1';active.classList.add('show');return false;}
      configApi.bgActiveLayerId=layer.id;layer.style.zIndex='1';active.style.zIndex='0';
      layer.classList.remove('ld-bg-prewarming','ld-bg-prewarmed','ld-bg-transitioning','ld-bg-retiring','ld-bg-retired');layer.classList.add('show');active.classList.remove('show','ld-bg-retiring','ld-bg-transitioning','ld-bg-outgoing-fade');active.classList.add('ld-bg-retired');try{outgoingAnimation?.cancel();}catch(_e){}active.style.opacity='';active.style.willChange='';deferBackgroundLayerCleanup(active);
      backgroundRuntime.crossfades++;backgroundRuntime.outgoingFades++;backgroundRuntime.lastCrossfadeMs=Number((performance.now()-fadeStarted).toFixed(1));backgroundRuntime.maxCrossfadeMs=Math.max(backgroundRuntime.maxCrossfadeMs,backgroundRuntime.lastCrossfadeMs);backgroundRuntimeEvent('crossfade-end',{ms:backgroundRuntime.lastCrossfadeMs});
    }else{
      layer.style.zIndex='1';if(active&&active!==layer)active.style.zIndex='0';layer.classList.remove('show','ld-bg-retired','ld-bg-prepared','ld-bg-prewarming','ld-bg-prewarmed','ld-bg-retiring');layer.classList.add('ld-bg-transitioning');await nextAnimationFrame();layer.classList.add('show');await waitForBackgroundLayerVisible(layer);if(active&&active!==layer){active.classList.add('ld-bg-retired');active.classList.remove('show');await nextAnimationFrame();deferBackgroundLayerCleanup(active);}layer.classList.remove('ld-bg-transitioning');
    }
    configApi.bgActiveLayerId=layer.id;configApi.bgLastUrl=remoteUrl;LibreDisplayRuntime.getModule("remote")?.scheduleDisplayHeartbeat?.(150,{sceneOnly:true});rememberLastBackground(remoteUrl);stopBackgroundRecovery();refreshBackgroundResolutionStatus();return true;
  }finally{const elapsed=performance.now()-transitionStarted;backgroundRuntime.transitions++;backgroundRuntime.lastTransitionMs=Number(elapsed.toFixed(1));backgroundRuntime.maxTransitionMs=Math.max(backgroundRuntime.maxTransitionMs,backgroundRuntime.lastTransitionMs);backgroundRuntimeEvent('transition-end',{ms:backgroundRuntime.lastTransitionMs});}
}
let kioskBackgroundUntil=0;
async function followKioskBackground(url){
  if(LibreDisplayRuntime.getModule('bootstrap').PAGE_PARAMS.get('nativeLive')!=='1'||cfg.backgroundSource==='none')return;
  if(typeof url!=='string'||!(/^(https:\/\/|\/media(?:-mjpeg)?\?)/.test(url))||configApi.bgTransitionBusy)return;
  if(uiCfg().backgroundMotionEnabled===false&&backgroundMediaIsMotion(url))return;
  kioskBackgroundUntil=Date.now()+12000;
  if(configApi.bgLastUrl===url&&visibleBackgroundReady())return;
  const serial=configApi.bgSourceSerial,layer=inactiveBackgroundLayer();
  configApi.bgTransitionBusy=true;
  try{
    const prepared=configApi.bgPreparedUrl===url&&configApi.bgPreparePromise;
    const ready=prepared&&await prepared.catch(()=>false);
    if(serial!==configApi.bgSourceSerial)return;
    const reuse=ready&&layer.dataset.remoteUrl===url&&backgroundMediaHasVisual(layer);
    clearBackgroundPrepared(!reuse);
    if((!reuse&&!await loadBackgroundIntoLayer(layer,url,'high'))||serial!==configApi.bgSourceSerial||Date.now()>kioskBackgroundUntil)return;
    if(document.body.classList.contains('layout-editing'))return;
    if(smoothBackgroundRuntime()&&visibleBackgroundReady()&&layer.dataset.mediaKind==='image'){
      if(!await prewarmBackgroundLayer(layer)||serial!==configApi.bgSourceSerial)return;
    }
    if(await revealBackgroundLayer(layer,url)){
      const idx=configApi.bgImages.indexOf(url);
      if(idx>=0)configApi.bgIdx=idx;
    }
  }finally{configApi.bgTransitionBusy=false;}
}
function scheduleBackgroundRotation(){
  if(bgTimer){clearTimeout(bgTimer);bgTimer=null;}
  const sec=Math.max(0,Number(cfg.photoIntervalSec)||0);
  if(sec<=0)return;
  if(cfg.backgroundSource==='stock'){
    bgTimer=setInterval(()=>{if(!document.hidden&&Date.now()>=kioskBackgroundUntil)void loadStockBackground();},sec*1000);
    return;
  }
  if((cfg.backgroundSource==='google'||cfg.backgroundSource==='folders')&&configApi.bgImages.length>1){
    const sourceSerial=configApi.bgSourceSerial;
    const tick=async()=>{
      bgTimer=null;
      if(sourceSerial!==configApi.bgSourceSerial)return;
      if(pi4BackgroundRuntime())await new Promise(resolve=>runBackgroundIdleTask(resolve,{timeout:2200,stage:'background-rotation'}));
      if(sourceSerial!==configApi.bgSourceSerial)return;
      if(!document.hidden&&Date.now()>=kioskBackgroundUntil)await showBg(nextBackgroundIndex(),0,sourceSerial);
      if(sourceSerial===configApi.bgSourceSerial&&Math.max(0,Number(cfg.photoIntervalSec)||0)>0)bgTimer=setTimeout(tick,Math.max(1000,Number(cfg.photoIntervalSec)*1000));
    };
    bgTimer=setTimeout(tick,sec*1000);
  }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&configApi.bgImages.length>1&&!configApi.bgTransitionBusy)prepareUpcomingBackground();});
function stockSearchTerm(category=cfg.stockCategory,custom=cfg.stockQuery){
  const c=String(category||'nature');
  const q=String(custom||'').trim();
  return c==='custom'?(q||'nature'):c;
}
let stockRequest=null;
async function loadStockBackground(category=cfg.stockCategory,custom=cfg.stockQuery,resolution=cfg.stockResolution){
  const key=JSON.stringify([category,custom,resolution]);
  if(stockRequest?.key===key&&stockRequest.serial===configApi.bgSourceSerial)return;
  const sourceSerial=++configApi.bgSourceSerial;
  stockRequest={key,serial:sourceSerial};
  configApi.stockFetchInFlight=true;
  try{
    if(bgTimer){clearInterval(bgTimer);bgTimer=null;}
    clearBackgroundPrepared(true);
    const query=stockSearchTerm(category,custom);
    const dims=/^(\d{3,4})x(\d{3,4})$/.exec(String(resolution||'3840x2160'))||['',3840,2160];
    const w=Number(dims[1]),h=Number(dims[2]);
    setBackgroundStatus(`Loading stock background · ${query}…`);
    let chosen='';
    for(let attempt=0;attempt<3&&!chosen;attempt++){
      const endpoint='https://www.sourcesplash.com/api/random?'+new URLSearchParams({q:query,w:String(w),h:String(h),_t:String(Date.now()+attempt)}).toString();
      const text=await fetchRemoteText(endpoint);
      if(sourceSerial!==configApi.bgSourceSerial)return;
      let data=null;
      try{data=JSON.parse(text);}catch(e){throw new Error('Stock image service returned an unexpected response');}
      const candidate=typeof data?.url==='string'?data.url:'';
      if(candidate&&(!configApi.stockRecentUrls.includes(candidate)||attempt===2))chosen=candidate;
    }
    if(!chosen)throw new Error('Stock image service did not return an image URL');
    configApi.stockRecentUrls.push(chosen);
    if(configApi.stockRecentUrls.length>40)configApi.stockRecentUrls.splice(0,configApi.stockRecentUrls.length-40);
    configApi.bgSourceImages=[...configApi.stockRecentUrls];
    configApi.bgImages=[chosen];
    configApi.bgIdx=0;
    const shown=await showBg(0,0,sourceSerial);
    if(sourceSerial!==configApi.bgSourceSerial)return;
    if(!shown){scheduleBackgroundRecovery('stock image load failed');return;}
    setBackgroundStatus(`Stock background · ${query} · ${w}×${h} requested · ${cfg.photoIntervalSec?formatBackgroundInterval(cfg.photoIntervalSec):'rotation off'}`);
  }catch(e){
    if(sourceSerial!==configApi.bgSourceSerial)return;
    console.warn('stock background error',e);
    setBackgroundStatus('Stock background error: '+(e?.message||String(e))+' · retrying automatically',true);
    scheduleBackgroundRecovery('stock provider failed');
  }finally{
    if(stockRequest?.serial===sourceSerial){stockRequest=null;configApi.stockFetchInFlight=false;}
    if(sourceSerial===configApi.bgSourceSerial)scheduleBackgroundRotation();
  }
}
async function loadPhotos(albumUrl){
  if(!albumUrl){setBackgroundStatus('No Google Photos album configured.');return;}
  const sourceSerial=++configApi.bgSourceSerial;
  try{
    if(bgTimer){clearInterval(bgTimer);bgTimer=null;}
    clearBackgroundPrepared(true);
    configApi.bgImages=[];configApi.bgSourceImages=[];configApi.bgIdx=0;configApi.bgLastUrl='';
    setBackgroundStatus('Loading shared album…');
    const html=await fetchRemoteText(albumUrl);
    if(sourceSerial!==configApi.bgSourceSerial)return;
    const firstPage=extractGooglePhotoUrls(html);let firstReveal=null;
    if(firstPage.length){
      configApi.bgSourceImages=firstPage;prepareBackgroundOrder(firstPage,false);
      if(!visibleBackgroundReady())configApi.bgIdx=(configApi.bgIdx+backgroundRecoveryCycle()*4)%configApi.bgImages.length;firstReveal=showBg(configApi.bgIdx,0,sourceSerial);
    }
    let album;try{album=await extractAllGooglePhotoUrls(html);}
    catch(error){
      if(sourceSerial!==configApi.bgSourceSerial)return;
      if(!firstPage.length)throw error;
      console.warn('Google Photos continuation unavailable; displaying first page',error);album={urls:firstPage,paginated:false,pages:1,limitReached:false,partial:true};
      scheduleGoogleProviderRecovery(albumUrl);
    }
    if(sourceSerial!==configApi.bgSourceSerial)return;if(firstReveal)await firstReveal;
    if(sourceSerial!==configApi.bgSourceSerial)return;
    if(!album.urls.length){
      throw new Error('No photo records were found in the shared album page. Make sure Link sharing is enabled.');
    }
    configApi.bgSourceImages=album.urls;
    prepareBackgroundOrder(configApi.bgSourceImages,false);
    if(visibleBackgroundReady()){const activeIndex=configApi.bgImages.indexOf(configApi.bgLastUrl);if(activeIndex>=0)configApi.bgIdx=activeIndex;}
    else configApi.bgIdx=(configApi.bgIdx+backgroundRecoveryCycle()*4)%configApi.bgImages.length;
    console.info('Google Photos background: '+configApi.bgSourceImages.length+' candidate images found'+(album.paginated?' across '+album.pages+' pages':''));
    const albumNote=album.limitReached?` · ${GOOGLE_PHOTOS_MAX_ITEMS}-photo limit reached`:(album.paginated?` · ${album.pages} Google pages loaded`:'');
    setBackgroundStatus(`${configApi.bgSourceImages.length} photos found${albumNote} · ${cfg.photoOrder==='shuffle'?'shuffle cycle':cfg.photoOrder==='random'?'random no-repeat':'album order'} · ${cfg.photoIntervalSec?formatBackgroundInterval(cfg.photoIntervalSec):'rotation off'}`);
    if(!visibleBackgroundReady()&&!backgroundRecoveryPending())await showBg(configApi.bgIdx,0,sourceSerial);
    if(sourceSerial===configApi.bgSourceSerial){if(!visibleBackgroundReady())scheduleBackgroundRecovery('album photos unavailable');scheduleBackgroundRotation();scheduleBackgroundCacheFill(configApi.bgImages);if(googleProviderCacheStale(albumUrl))scheduleGoogleProviderRecovery(albumUrl);else stopGoogleProviderRecovery();}
  }catch(e){
    if(sourceSerial!==configApi.bgSourceSerial)return;
    if(googleProviderCacheStale(albumUrl))scheduleGoogleProviderRecovery(albumUrl);
    if(sourceSerial!==configApi.bgSourceSerial||await restoreBackgroundsFromOfflineCache()||sourceSerial!==configApi.bgSourceSerial)return;
    console.warn('photos err',e);
    setBackgroundStatus('Background error: '+(e?.message||String(e))+' · retrying automatically',true);
    scheduleBackgroundRecovery('Google album load failed');
  }
}
function formatBackgroundInterval(sec){
  sec=Number(sec)||0;
  if(sec<=0)return 'off';
  if(sec<60)return sec+'s';
  if(sec%60===0)return (sec/60)+'m';
  return sec+'s';
}
async function showBg(idx,attempt=0,sourceSerial=configApi.bgSourceSerial){
  if(!configApi.bgImages.length||configApi.bgTransitionBusy||sourceSerial!==configApi.bgSourceSerial)return false;
  configApi.bgTransitionBusy=true;
  try{
    let cursor=((idx%configApi.bgImages.length)+configApi.bgImages.length)%configApi.bgImages.length;
    let tries=Math.max(0,Number(attempt)||0);
    while(tries<Math.min(configApi.bgImages.length,4)){
      const remoteUrl=configApi.bgImages[cursor];
      if(uiCfg().backgroundMotionEnabled===false&&backgroundMediaIsMotion(remoteUrl)){cursor=(cursor+1)%configApi.bgImages.length;tries++;continue;}
      const layer=inactiveBackgroundLayer();
      let ready=false;
      if(configApi.bgPreparedUrl===remoteUrl&&configApi.bgPreparePromise){
        ready=await configApi.bgPreparePromise;
        if(ready&&sourceSerial===configApi.bgSourceSerial&&(!backgroundMediaHasVisual(layer)||layer.dataset.remoteUrl!==remoteUrl))ready=await loadBackgroundIntoLayer(layer,remoteUrl,'high');
      }else{
        ready=await loadBackgroundIntoLayer(layer,remoteUrl,'high');
      }
      if(sourceSerial!==configApi.bgSourceSerial)return false;
      if(ready){
        if(visibleBackgroundReady()&&smoothBackgroundRuntime()&&(layer.dataset.mediaKind||'image')==='image'){const warmed=await prewarmBackgroundLayer(layer);if(!warmed){backgroundRuntimeEvent('transition-deferred',{layer:layer.id||'',url:remoteUrl});prepareUpcomingBackground();return false;}}
        const revealed=await revealBackgroundLayer(layer,remoteUrl);if(!revealed){backgroundRuntimeEvent('transition-deferred',{layer:layer.id||'',url:remoteUrl});prepareUpcomingBackground();return false;}
        configApi.bgIdx=cursor;
        if(configApi.bgPreparedUrl===remoteUrl)clearBackgroundPrepared(false);
        prepareUpcomingBackground();
        return true;
      }
      console.warn('Could not load a configured background media item');
      if(configApi.bgPreparedUrl===remoteUrl)clearBackgroundPrepared(true);
      cursor=(cursor+1)%configApi.bgImages.length;
      tries++;
    }
    console.warn('Background: none of the candidate media items could be loaded');
    setBackgroundStatus(cfg.backgroundSource==='stock'?'Stock image was returned but could not be displayed. Retrying automatically…':cfg.backgroundSource==='folders'?'Folder scan succeeded, but images could not be displayed. Retrying automatically…':'Album loaded, but images could not be displayed. Retrying automatically…',true);
    scheduleBackgroundRecovery('image could not be displayed');
    return false;
  }finally{
    configApi.bgTransitionBusy=false;
  }
}
function nextBackgroundNow(){
  const source=document.getElementById('s-bg-source')?.value||cfg.backgroundSource;
  if(source==='stock'){
    const category=document.getElementById('s-stock-category')?.value||cfg.stockCategory;
    const custom=document.getElementById('s-stock-query')?.value||cfg.stockQuery;
    const resolution=document.getElementById('s-stock-resolution')?.value||cfg.stockResolution;
    loadStockBackground(category,custom,resolution);
    return;
  }
  if(!configApi.bgImages.length){reloadBackgroundNow();return;}
  showBg(nextBackgroundIndex());
}
function reshuffleBackgroundNow(){
  if(configApi.bgSourceImages.length<2){
    setBackgroundStatus(configApi.bgSourceImages.length?'Only one photo is available to shuffle.':'Load an album before reshuffling.',!configApi.bgSourceImages.length);
    return;
  }
  const current=configApi.bgLastUrl||configApi.bgImages[configApi.bgIdx];
  clearBackgroundPrepared(true);
  configApi.bgImages=shuffledCopy(configApi.bgSourceImages);
  if(configApi.bgImages[0]===current)[configApi.bgImages[0],configApi.bgImages[1]]=[configApi.bgImages[1],configApi.bgImages[0]];
  configApi.bgIdx=0;
  showBg(0);
  setBackgroundStatus(`${configApi.bgSourceImages.length} photos reshuffled · current session order randomized`);
}
function reloadBackgroundNow(){
  const source=document.getElementById('s-bg-source')?.value||cfg.backgroundSource;
  if(source==='none'){
    ++configApi.bgSourceSerial;
    if(bgTimer){clearInterval(bgTimer);bgTimer=null;}
    configApi.bgImages=[];configApi.bgSourceImages=[];configApi.stockRecentUrls=[];configApi.bgLastUrl='';try{localStorage.removeItem(LAST_BACKGROUND_KEY);}catch(_e){}void clearLastBackgroundAsset();
    clearBackgroundLayers();
    setBackgroundStatus('Photo background disabled.');
    return;
  }
  if(source==='stock'){
    const category=document.getElementById('s-stock-category')?.value||cfg.stockCategory;
    const custom=document.getElementById('s-stock-query')?.value||cfg.stockQuery;
    const resolution=document.getElementById('s-stock-resolution')?.value||cfg.stockResolution;
    loadStockBackground(category,custom,resolution);
    return;
  }
  if(source==='folders'){
    scanFolderBackgroundsFromForm();
    return;
  }
  const input=document.getElementById('s-photos');
  const url=(input?.value||cfg.photosUrl||'').trim();
  if(!url){setBackgroundStatus('Enter a Google Photos shared album URL first.',true);return;}
  setBackgroundStatus('Reloading album… Save & Apply to commit any changed rotation/order settings.');
  loadPhotos(url);
}
function disableBackgroundSource(){
  stopBackgroundRecovery();
  ++configApi.bgSourceSerial;
  if(bgTimer){clearInterval(bgTimer);bgTimer=null;}
  configApi.bgImages=[];configApi.bgSourceImages=[];configApi.stockRecentUrls=[];configApi.bgLastUrl='';
  clearBackgroundLayers();
  if(cfg.backgroundSource==='none')setBackgroundStatus('Photo background disabled.');
}
function updateBackgroundSourceUI(){
  const source=document.getElementById('s-bg-source')?.value||cfg.backgroundSource||'google',privacy=document.getElementById('background-source-privacy');if(privacy){const copy=backgroundPrivacyText(source);privacy.textContent=copy;privacy.style.display=copy?'':'none';}
  document.querySelectorAll('.google-bg-only').forEach(el=>el.style.display=source==='google'?'':'none');
  document.querySelectorAll('.folders-bg-only').forEach(el=>el.style.display=source==='folders'?'':'none');
  document.querySelectorAll('.stock-bg-only').forEach(el=>el.style.display=source==='stock'?'':'none');
  document.querySelectorAll('.rotating-bg-only').forEach(el=>el.style.display=(source==='google'||source==='folders')?'':'none');
  const custom=document.getElementById('stock-custom-row');
  if(custom)custom.style.display=source==='stock'&&document.getElementById('s-stock-category')?.value==='custom'?'':'none';
}
LibreDisplayRuntime.exposeModule("backgrounds", {followKioskBackground,BACKGROUND_SOURCE_PRIVACY,backgroundSourcePrivacy,backgroundPrivacyText,backgroundSourceFingerprint,rememberLastBackground,persistLastBackgroundAsset,clearLastBackgroundAsset,loadCachedLastBackground,restoreLastBackground,localProxyUrl,backgroundAssetUrl,backgroundCacheIndex,saveBackgroundCacheIndex,cacheableStillBackground,backgroundReserveCandidateLimit,backgroundCacheBudgetBytes,cachedResponseBytes,enforceBackgroundCacheBudget,trimBackgroundCache,backgroundCacheYield,waitForBackgroundCacheQuiet,cacheBackgroundAsset,fillBackgroundCaches,scheduleBackgroundCacheFill,loadBackgroundFromCache,restoreBackgroundsFromOfflineCache,mediaFoldersFromText,mediaFoldersFromForm,loadMediaFolderBrowser,openMediaFolderBrowser,browseMediaParent,addCurrentMediaFolder,loadFolderBackgrounds,scanFolderBackgroundsFromForm,setBackgroundStatus,shuffledCopy,prepareBackgroundOrder,chooseNextBackgroundIndex,nextBackgroundIndex,backgroundLayerById,backgroundLayerImage,activeBackgroundLayer,inactiveBackgroundLayer,backgroundTransitionDurationMs,nextAnimationFrame,waitForBackgroundLayerVisible,clearBackgroundPrepared,clearBackgroundLayers,loadBackgroundIntoLayer,prewarmBackgroundLayer,preloadBackgroundIndex,prepareUpcomingBackgroundNow,prepareUpcomingBackground,revealBackgroundLayer,scheduleBackgroundRotation,stockSearchTerm,loadStockBackground,loadPhotos,formatBackgroundInterval,showBg,nextBackgroundNow,reshuffleBackgroundNow,reloadBackgroundNow,disableBackgroundSource,updateBackgroundSourceUI,backgroundRuntimeSnapshot,backgroundRuntimeEvent,googleProviderCacheStale,scheduleGoogleProviderRecovery,revalidateGooglePhotosProvider,stopGoogleProviderRecovery}, {
  "bgTimer": {configurable:true,get:()=>bgTimer,set:(value)=>{bgTimer=value;}},"backgroundPrewarmTimer": {configurable:true,get:()=>backgroundPrewarmTimer,set:(value)=>{backgroundPrewarmTimer=value;}},
  "mediaBrowsePath": {configurable:true,get:()=>mediaBrowsePath,set:(value)=>{mediaBrowsePath=value;}}
}, {globalFunctions:['openMediaFolderBrowser','browseMediaParent','addCurrentMediaFolder','scanFolderBackgroundsFromForm','nextBackgroundNow','reshuffleBackgroundNow','reloadBackgroundNow','updateBackgroundSourceUI'],globalStates:[]});
}
{
const portableConfigApi=LibreDisplayRuntime.getModule('config');
const portableBackgroundsApi=LibreDisplayRuntime.getModule('backgrounds');
const {resilientFetch:portableResilientFetch}=LibreDisplayRuntime.getModule('shared');
const PORTABLE_BACKGROUND_MAX_BYTES=12*1024*1024;
const PORTABLE_LAST_BACKGROUND_KEY='libredisplay_last_background_v2';
const PORTABLE_LAST_BACKGROUND_CACHE='libredisplay-last-background-v1';
function backgroundBytesToBase64(bytes){let binary='',chunk=0x8000;for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode(...bytes.subarray(i,Math.min(bytes.length,i+chunk)));return btoa(binary);}
function backgroundBase64ToBytes(value){const raw=atob(String(value||'')),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
async function createPortableBackgroundSnapshot(sourceCfg=portableConfigApi.cfg){
  if(sourceCfg?.backgroundSource==='none')return null;
  let remoteUrl=String(portableBackgroundsApi.activeBackgroundLayer()?.dataset?.remoteUrl||portableConfigApi.bgLastUrl||'');
  if(!remoteUrl){try{remoteUrl=String(JSON.parse(localStorage.getItem(PORTABLE_LAST_BACKGROUND_KEY)||'null')?.url||'');}catch(_e){}}
  if(!remoteUrl||!portableBackgroundsApi.cacheableStillBackground(remoteUrl))return null;
  try{
    const assetUrl=portableBackgroundsApi.backgroundAssetUrl(remoteUrl),res=await portableResilientFetch(assetUrl,{cache:'force-cache'},{timeoutMs:15000,attempts:1,retry:false});
    if(!res.ok)return null;
    const mime=String(res.headers.get('content-type')||'image/jpeg').toLowerCase();if(!mime.startsWith('image/'))return null;
    const buffer=await res.arrayBuffer();if(!buffer.byteLength||buffer.byteLength>PORTABLE_BACKGROUND_MAX_BYTES)return null;
    return {version:1,remoteUrl,source:String(sourceCfg?.backgroundSource||'none'),sourceKey:portableBackgroundsApi.backgroundSourceFingerprint(sourceCfg),mime,size:buffer.byteLength,dataBase64:backgroundBytesToBase64(new Uint8Array(buffer))};
  }catch(_e){return null;}
}
async function restorePortableBackgroundSnapshot(snapshot,sourceCfg=portableConfigApi.cfg){
  if(!snapshot||Number(snapshot.version)!==1||!snapshot.remoteUrl||!snapshot.dataBase64||!('caches' in globalThis))return false;
  try{
    const mime=String(snapshot.mime||'image/jpeg').toLowerCase();if(!mime.startsWith('image/'))return false;
    const bytes=backgroundBase64ToBytes(snapshot.dataBase64);if(!bytes.length||bytes.length>PORTABLE_BACKGROUND_MAX_BYTES)return false;
    const remoteUrl=String(snapshot.remoteUrl),assetUrl=portableBackgroundsApi.backgroundAssetUrl(remoteUrl),cache=await caches.open(PORTABLE_LAST_BACKGROUND_CACHE);
    for(const req of await cache.keys())await cache.delete(req);
    await cache.put(assetUrl,new Response(bytes,{status:200,headers:{'Content-Type':mime,'Content-Length':String(bytes.length)}}));
    const source=String(sourceCfg?.backgroundSource||snapshot.source||'none'),sourceKey=portableBackgroundsApi.backgroundSourceFingerprint(sourceCfg);
    localStorage.setItem(PORTABLE_LAST_BACKGROUND_KEY,JSON.stringify({url:remoteUrl,source,sourceKey,at:Date.now(),portable:true}));
    return true;
  }catch(_e){return false;}
}
LibreDisplayRuntime.exposeModule('backgrounds',{PORTABLE_BACKGROUND_MAX_BYTES,createPortableBackgroundSnapshot,restorePortableBackgroundSnapshot},{},{globalFunctions:[],globalStates:[]});
}
