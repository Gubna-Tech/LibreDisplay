{
const {resilientFetch}=LibreDisplayRuntime.getModule('shared');
const managedIntervals=new Map();
const managedRuns=new Map();
const managedIntervalStats=new Map();
let currentMaintenanceTask='',lastIdleMaintenanceStart=-Infinity;
let longTaskCount=0,longTaskTotalMs=0,longTaskMaxMs=0,longTaskObserverActive=false,longTaskEntries=[];
const continuity={longFrameSupported:false,longFrameCount:0,longFrameMaxMs:0,longFrameBlockingMs:0,frames:[],work:[],sampleDeltas:new Float64Array(4096),sampleTimes:new Float64Array(4096),sampleIndex:0,sampleCount:0,visibleMs:0,over80:0,over150:0,over250:0,activities:[],activityStarts:new Map(),stalls:[],benchmarkStalls:[],worstStalls:[],buckets:new Array(60),pendingAttribution:[]};
function recordFrameWork(name,started){const end=performance.now(),duration=end-started;if(duration<4||!Number.isFinite(duration))return;continuity.work.push({name:String(name).slice(0,48),startTimeMs:+started.toFixed(1),durationMs:+duration.toFixed(1)});if(continuity.work.length>48)continuity.work.shift();}
function recordRenderActivity(name,phase='start',duration=0){
  const stamp=performance.now(),key=String(name).slice(0,48),kind=String(phase).slice(0,16);
  if(kind==='start'){if(continuity.activityStarts.size>=64)continuity.activityStarts.delete(continuity.activityStarts.keys().next().value);continuity.activityStarts.set(key,stamp);}
  const start=kind==='end'?Math.max(stamp-30000,continuity.activityStarts.get(key)??stamp):stamp,end=kind==='reserve'?stamp+Math.max(0,Math.min(2500,Number(duration)||0)):stamp;
  if(kind==='end')continuity.activityStarts.delete(key);
  continuity.activities.push({name:key,phase:kind,atMs:+stamp.toFixed(1),spanStartMs:+start.toFixed(1),spanEndMs:+end.toFixed(1)});
  if(continuity.activities.length>96)continuity.activities.shift();
}
let displayClockWorker=null,displayClockDisabled=false,displayClockSerial=0;
const displayClockPending=new Map(),displayClockStats={queries:0,completed:0,covered:0,delayed:0,errors:0};
function stopIndependentDisplayClock(){displayClockDisabled=true;displayClockStats.errors++;try{displayClockWorker?.terminate();}catch{}displayClockWorker=null;for(const row of displayClockPending.values())clearTimeout(row.timer);displayClockPending.clear();}
function startIndependentDisplayClock(){
  if(displayClockWorker||displayClockDisabled||typeof Worker!=='function'||!frontendHardwareScope()||!frontendCapabilities().pi4Class||!Number.isFinite(performance.timeOrigin))return;
  try{
    displayClockWorker=new Worker('/js/display-worker.js?v=1.17.0',{name:'libredisplay-display-clock'});
    displayClockWorker.onmessage=event=>{const data=event.data||{},pending=displayClockPending.get(data.id);if(data.type!=='clock-window'||!pending)return;clearTimeout(pending.timer);displayClockPending.delete(data.id);const result={covered:!!data.covered,samples:Math.max(0,Math.min(600,Number(data.samples)||0)),maxGapMs:Math.max(0,Number(data.maxGapMs)||0),delayedSamples:Math.max(0,Number(data.delayedSamples)||0)};pending.row.workerClock=result;displayClockStats.completed++;if(result.covered){displayClockStats.covered++;if(result.delayedSamples)displayClockStats.delayed++;}};
    displayClockWorker.onerror=stopIndependentDisplayClock;displayClockWorker.onmessageerror=stopIndependentDisplayClock;displayClockWorker.postMessage({type:'clock-start'});
  }catch{stopIndependentDisplayClock();}
}
function requestIndependentClock(row){
  if(!displayClockWorker||row.durationMs<250||displayClockPending.size>=8)return;
  const id=++displayClockSerial;displayClockStats.queries++;
  const timer=setTimeout(()=>{displayClockPending.delete(id);},3000);displayClockPending.set(id,{row,timer});
  try{displayClockWorker.postMessage({type:'clock-window',id,start:performance.timeOrigin+row.atMs-row.durationMs,end:performance.timeOrigin+row.atMs});}catch{stopIndependentDisplayClock();}
}
function weatherFieldWorkerSupported(canvas){return frontendHardwareScope()&&frontendCapabilities().pi4Class&&typeof Worker==='function'&&typeof canvas?.transferControlToOffscreen==='function';}
function openWeatherFieldWorker(canvas,initial,onReport,onFailure){
  if(!weatherFieldWorkerSupported(canvas))return null;
  let worker=null,closed=false,ready=false,visible=!!initial.visible,lastReport=performance.now(),watch=0,challenge=0;
  const stop=()=>{if(closed)return;closed=true;clearInterval(watch);clearTimeout(challenge);try{worker?.terminate();}catch{}};
  const fail=reason=>{if(closed)return;stop();onFailure(String(reason||'worker-error').slice(0,100));};
  const send=(type,data={})=>{if(closed)return;try{worker.postMessage({type,...data});}catch{fail('worker-message');}};
  const pack=particles=>particles.map(({kind,x,y,vx,vy,size,alpha,spin,angle,phase,depth,width,height,variant,cloudStyle})=>({kind,x,y,vx,vy,size,alpha,spin,angle,phase,depth,width,height,variant,cloudStyle}));
  try{worker=new Worker('/js/display-worker.js?v=1.17.0',{name:'libredisplay-weather-field'});const surface=canvas.transferControlToOffscreen();worker.onmessage=event=>{if(closed)return;const row=event.data||{};if(row.type==='surface-error'){fail(row.error);return;}if(row.type!=='surface-report')return;ready=true;lastReport=performance.now();clearTimeout(challenge);challenge=0;if(Array.isArray(row.paintTimes)&&row.paintTimes.length<=120&&Number.isFinite(row.frames))onReport(row);};worker.onerror=()=>fail('worker-error');worker.onmessageerror=()=>fail('worker-message-error');worker.postMessage({type:'surface-init',canvas:surface,...initial,origin:performance.timeOrigin,particles:pack(initial.particles)},[surface]);watch=setInterval(()=>{if(closed||ready&&!visible||performance.now()-lastReport<8000||challenge)return;challenge=setTimeout(()=>fail('worker-unresponsive'),3000);send('surface-ping');},2500);}catch{stop();return null;}
  return {stop,resize:dimensions=>send('surface-resize',dimensions),configure:particles=>send('surface-config',{particles:pack(particles)}),visible:next=>{next=!!next;if(visible===next)return;visible=next;lastReport=performance.now();clearTimeout(challenge);challenge=0;send('surface-visible',{visible});}};
}
function retainContinuityStall(dt,stamp,benchmark=false){
  const rows=benchmark?continuity.benchmarkStalls:continuity.stalls;rows.push({atMs:+stamp.toFixed(1),durationMs:+dt.toFixed(1)});
  if(!benchmark){const row=rows.at(-1);continuity.pendingAttribution.push(row);if(dt>=150){continuity.worstStalls.push(row);continuity.worstStalls.sort((a,b)=>b.durationMs-a.durationMs);if(continuity.worstStalls.length>12)continuity.worstStalls.pop();}}
  requestIndependentClock(rows.at(-1));if(rows.length>32)rows.shift();
}
function classifyContinuityStall(row){
  const start=row.atMs-row.durationMs,end=row.atMs,activity=continuity.activities.filter(event=>event.spanEndMs>=start-150&&event.spanStartMs<=end+80).slice(-4);
  const frames=continuity.frames.filter(frame=>frame.startTimeMs<=end+25&&frame.startTimeMs+frame.durationMs>=start-25);
  const work=continuity.work.filter(event=>event.startTimeMs<=end+25&&event.startTimeMs+event.durationMs>=start-25).slice(-4);
  const script=frames.some(frame=>frame.blockingMs>0||frame.scripts.length>0);
  return {...row,activity,work,longFrames:frames.slice(-3),classification:script?'script-overlap':activity.length||work.length?'activity-overlap':frames.length?'render-unattributed':'unattributed'};
}
function recentStallAttribution(rows){return rows.slice(-16).map(row=>row.classification?row:classifyContinuityStall(row));}
function settleContinuityAttribution(now){
  while(continuity.pendingAttribution.length&&now-continuity.pendingAttribution[0].atMs>=300){
    const row=continuity.pendingAttribution.shift(),classified=classifyContinuityStall(row);
    Object.assign(row,classified);
    const slot=Math.floor(row.atMs/10000),bucket=continuity.buckets[slot%60];if(!bucket||bucket.slot!==slot)continue;
    bucket.attribution[classified.classification]=(bucket.attribution[classified.classification]||0)+1;
    const names=new Set([...classified.activity,...classified.work].map(e=>e.name));for(const name of names){if(!Object.hasOwn(bucket.activityNames,name)&&Object.keys(bucket.activityNames).length>=32)continue;bucket.activityNames[name]=(bucket.activityNames[name]||0)+1;}
  }
}
function rollingContinuitySnapshot(now){
  settleContinuityAttribution(now);
  let sampleMs=0,over80=0,over150=0,over250=0;const attribution={'script-overlap':0,'activity-overlap':0,'render-unattributed':0,unattributed:0},activityNames=new Map();
  for(const row of continuity.buckets)if(row&&now-row.slot*10000<600000&&now>=row.slot*10000){
    sampleMs+=row.ms;over80+=row.over80;over150+=row.over150;over250+=row.over250;
    for(const [key,value] of Object.entries(row.attribution))attribution[key]=(attribution[key]||0)+value;
    for(const [key,value] of Object.entries(row.activityNames))activityNames.set(key,(activityNames.get(key)||0)+value);
  }
  return {sampleMs:Math.round(sampleMs),over80,over150,over250,stallsPerMinute:sampleMs?+(over80*60000/sampleMs).toFixed(2):0,attribution,pendingAttribution:Math.max(0,over80-Object.values(attribution).reduce((a,b)=>a+b,0)),activityCounts:[...activityNames].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([name,count])=>({name,count}))};
}
const renderWorkQueue=[],renderWorkStats={slots:0,deferred:0,deadlineStarts:0,maxWaitMs:0,cancelled:0,cadenceDeferrals:0};
let renderWorkTimer=0,renderWorkIdle=0,lastRenderWorkStart=-Infinity,renderQuietUntil=0,renderCadenceQuietUntil=0;
function reserveRenderWindow(name,duration=300){
  if(!frontendCapabilities().pi4Class)return;
  const span=Math.max(0,Math.min(2500,Number(duration)||0));recordRenderActivity(name,'reserve',span);renderQuietUntil=Math.max(renderQuietUntil,performance.now()+span);
}
function renderWorkSnapshot(){return {...renderWorkStats,queued:renderWorkQueue.length,quietRemainingMs:Math.max(0,Math.round(Math.max(renderQuietUntil,renderCadenceQuietUntil)-performance.now()))};}
function scheduleRenderWork(){
  if(renderWorkTimer||renderWorkIdle||!renderWorkQueue.length)return;
  const now=performance.now(),head=renderWorkQueue[0],earliest=head.deferWhileBusy?Math.max(lastRenderWorkStart+180,renderQuietUntil,renderCadenceQuietUntil):Math.min(head.deadline,Math.max(lastRenderWorkStart+180,renderQuietUntil,renderCadenceQuietUntil));
  if(now<renderCadenceQuietUntil&&earliest>now)renderWorkStats.cadenceDeferrals++;
  renderWorkTimer=setTimeout(()=>{
    renderWorkTimer=0;
    const pump=deadline=>{
      renderWorkIdle=0;for(let i=renderWorkQueue.length-1;i>=0;i--){const candidate=renderWorkQueue[i];if(candidate.valid&&!candidate.valid()){renderWorkQueue.splice(i,1);candidate.resolve(false);renderWorkStats.cancelled++;}}const row=renderWorkQueue[0];if(!row)return;
      const now=performance.now(),forced=now>=row.deadline,quiet=Math.max(lastRenderWorkStart+180,renderQuietUntil,renderCadenceQuietUntil);
      if(!document.hidden&&((row.deferWhileBusy&&(now<quiet||deadline&&!deadline.didTimeout&&deadline.timeRemaining()<5))||(!forced&&(now<quiet||(deadline&&!deadline.didTimeout&&deadline.timeRemaining()<3))))){if(now<renderCadenceQuietUntil)renderWorkStats.cadenceDeferrals++;renderWorkTimer=setTimeout(()=>{renderWorkTimer=0;scheduleRenderWork();},Math.max(16,Math.min(100,quiet-now||16,row.deferWhileBusy?Infinity:row.deadline-now)));return;}
      renderWorkQueue.shift();
      if(row.valid&&!row.valid()){row.resolve(false);renderWorkStats.cancelled++;}
      else{
        lastRenderWorkStart=now;renderWorkStats.slots++;const waited=Math.max(0,now-row.queued);if(waited>50)renderWorkStats.deferred++;if(forced)renderWorkStats.deadlineStarts++;renderWorkStats.maxWaitMs=Math.max(renderWorkStats.maxWaitMs,Math.round(waited));
        recordRenderActivity(row.name,'slot');row.resolve(true);
      }
      scheduleRenderWork();
    };
    if(typeof requestIdleCallback==='function'&&!document.hidden)renderWorkIdle=requestIdleCallback(pump,{timeout:Math.max(1,Math.min(100,head.deadline-performance.now()))});else pump(null);
  },Math.max(0,earliest-now));
}
function renderWorkTurn(name,{maxWaitMs=1800,valid=null,deferWhileBusy=false}={}){
  if(!frontendCapabilities().pi4Class||document.hidden)return Promise.resolve(!valid||valid());
  const queued=performance.now(),deadline=queued+Math.max(100,Math.min(4000,Number(maxWaitMs)||1800));
  return new Promise(resolve=>{
    const previous=renderWorkQueue[0];renderWorkQueue.push({name:String(name).slice(0,48),queued,deadline,valid,resolve,deferWhileBusy});
    if(renderWorkQueue.length>1)renderWorkQueue.sort((a,b)=>Number(a.deferWhileBusy)-Number(b.deferWhileBusy)||a.deadline-b.deadline);if(previous&&renderWorkQueue[0]!==previous&&renderWorkTimer){clearTimeout(renderWorkTimer);renderWorkTimer=0;}
    scheduleRenderWork();
  });
}
function recordContinuityGap(dt,stamp){
  if(continuity.pendingAttribution.length)settleContinuityAttribution(stamp);
  continuity.visibleMs+=dt;
  const slot=Math.floor(stamp/10000),index=slot%60;let bucket=continuity.buckets[index];
  if(!bucket||bucket.slot!==slot)bucket=continuity.buckets[index]={slot,ms:0,over80:0,over150:0,over250:0,attribution:Object.create(null),activityNames:Object.create(null)};
  bucket.ms+=dt;
  if(dt>=80){renderCadenceQuietUntil=Math.max(renderCadenceQuietUntil,stamp+Math.min(1200,Math.max(300,dt*1.25)));continuity.over80++;bucket.over80++;retainContinuityStall(dt,stamp);}if(dt>=150){continuity.over150++;bucket.over150++;}if(dt>=250){continuity.over250++;bucket.over250++;}
  continuity.sampleDeltas[continuity.sampleIndex]=dt;continuity.sampleTimes[continuity.sampleIndex]=stamp;continuity.sampleIndex=(continuity.sampleIndex+1)%4096;continuity.sampleCount=Math.min(4096,continuity.sampleCount+1);
}
function observeLongAnimationFrames(){
  if(typeof PerformanceObserver!=='function'||!PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame'))return false;
  try{new PerformanceObserver(list=>{for(const entry of list.getEntries()){
    const duration=Math.max(0,Number(entry.duration)||0),blocking=Math.max(0,Number(entry.blockingDuration)||0),start=Math.max(0,Number(entry.startTime)||0);
    continuity.longFrameCount++;continuity.longFrameMaxMs=Math.max(continuity.longFrameMaxMs,duration);continuity.longFrameBlockingMs+=blocking;
    const scripts=Array.from(entry.scripts||[]).sort((a,b)=>(b.duration||0)-(a.duration||0)).slice(0,3).map(s=>({sourceFile:(()=>{try{return s.sourceURL?new URL(s.sourceURL,location.href).pathname.split('/').pop().replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,64):'';}catch{return '';}})(),functionName:String(s.sourceFunctionName||'').replace(/[^a-zA-Z0-9_$.: -]/g,'').slice(0,80),durationMs:+(Number(s.duration)||0).toFixed(1),forcedStyleMs:+(Number(s.forcedStyleAndLayoutDuration)||0).toFixed(1)}));
    const styleStart=Number(entry.styleAndLayoutStart)||0;
    continuity.frames.push({startTimeMs:+start.toFixed(1),durationMs:+duration.toFixed(1),blockingMs:+blocking.toFixed(1),renderTailMs:styleStart>0?+Math.max(0,start+duration-styleStart).toFixed(1):0,scripts});
    if(continuity.frames.length>32)continuity.frames.shift();
  }}).observe({type:'long-animation-frame',buffered:true});continuity.longFrameSupported=true;return true;}catch{return false;}
}
function frameContinuitySnapshot(){
  const now=performance.now(),sorted=[];let sampleMs=0;for(let i=0;i<continuity.sampleCount;i++)if(now-continuity.sampleTimes[i]<=60000){const dt=continuity.sampleDeltas[i];sorted.push(dt);sampleMs+=dt;}sorted.sort((a,b)=>a-b);const pct=p=>+(sorted[Math.floor((sorted.length-1)*p)]||0).toFixed(1),count=t=>sorted.filter(v=>v>=t).length;
  return {sampleMs:Math.round(sampleMs),sampleCount:sorted.length,p95Ms:pct(.95),p99Ms:pct(.99),maxMs:+(sorted.at(-1)||0).toFixed(1),over80:count(80),over150:count(150),over250:count(250),lifetimeVisibleMs:Math.round(continuity.visibleMs),lifetimeOver80:continuity.over80,lifetimeOver150:continuity.over150,lifetimeOver250:continuity.over250,longFrameSupported:continuity.longFrameSupported,longFrameCount:continuity.longFrameCount,longFrameMaxMs:+continuity.longFrameMaxMs.toFixed(1),longFrameBlockingMs:Math.round(continuity.longFrameBlockingMs),recentLongFrames:continuity.frames.slice(-12),recentWork:continuity.work.slice(-16),rolling10m:rollingContinuitySnapshot(now),recentStalls:recentStallAttribution(continuity.stalls),benchmarkStalls:recentStallAttribution(continuity.benchmarkStalls),worstStalls:recentStallAttribution(continuity.worstStalls),renderScheduler:renderWorkSnapshot(),independentClock:{...displayClockStats,active:!!displayClockWorker}};
}
const ANIMATION_MODES=new Set(['auto','smooth','balanced','fidelity']);
let animationGovernor={running:false,raf:0,lastSample:0,samples:[],sampleTotal:0,fps:0,targetFps:30,droppedPct:0,quality:.72,lastAdjust:0,lastProbe:0,probes:0,frames:0,dropped:0,rescue:false,rescueSince:0,recoverySince:0,dashboardSamples:[],dashboardTotal:0,settingsSamples:[],settingsTotal:0,dashboardFps:0,settingsFps:0,stallCount:0,stallTotalMs:0,stallMaxMs:0,lastStallMs:0,lastStallAt:0,recentStalls:[]};
let runtimeHardware={loaded:false,tier:'',model:'',cpuCount:0,memoryTotalBytes:0,memoryAvailableBytes:0};
let graphicsProbeCache=null,graphicsProbeTime=0,frontendCapabilitiesCache=null,frontendPixelLoadCache=null;
let frontendCacheStats={capabilityHits:0,capabilityMisses:0,pixelHits:0,pixelMisses:0};
function browserGraphicsSnapshot(){
  if(graphicsProbeCache&&(graphicsProbeCache.webgl&&!graphicsProbeCache.software||performance.now()-graphicsProbeTime<90000))return graphicsProbeCache;
  const result={webgl:false,webgl2:false,renderer:'',vendor:'',software:false,probeError:''};
  try{
    const canvas=document.createElement('canvas');canvas.width=8;canvas.height=8;
    canvas.addEventListener('webglcontextcreationerror',event=>{if(!result.probeError)result.probeError=String(event?.statusMessage||'WebGL context creation failed').slice(0,240);},{once:false});
    const opts={alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'};
    const gl2=canvas.getContext('webgl2',opts),gl=gl2||canvas.getContext('webgl',opts)||canvas.getContext('experimental-webgl',opts);
    if(gl){const ext=gl.getExtension('WEBGL_debug_renderer_info'),renderer=String(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)||''),vendor=String(ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR)||'');result.webgl=true;result.webgl2=!!gl2;result.renderer=renderer.slice(0,180);result.vendor=vendor.slice(0,120);result.software=/(swiftshader|llvmpipe|softpipe|software rasterizer|software renderer)/i.test(`${renderer} ${vendor}`);result.probeError='';}
    else if(!result.probeError)result.probeError='WebGL and WebGL2 context creation returned null';
  }catch(error){result.probeError=String(error?.message||error||'WebGL probe failed').slice(0,240);}
  graphicsProbeTime=performance.now();result.sampledAt=Math.max(1,Math.round(graphicsProbeTime));graphicsProbeCache=result;return graphicsProbeCache;
}
function hardwareTierFromModel(model=''){const value=String(model||'').toLowerCase();if(value.includes('raspberry pi 3')||value.includes('raspberry pi zero'))return 'pi3';if(value.includes('raspberry pi 4'))return 'pi4';if(value.includes('raspberry pi 5'))return 'pi5';if(value.includes('raspberry pi'))return 'pi-constrained';return '';}
async function hydrateRuntimeHardware(){try{const bootstrap=LibreDisplayRuntime.getModule('bootstrap'),path=bootstrap?.serverPath?.('/api/runtime-capabilities')||'/api/runtime-capabilities',response=await resilientFetch(path,{cache:'no-store'});if(!response.ok)return runtimeHardware;const previousTier=frontendCapabilities().tier,payload=await response.json(),hardware=payload?.hardware||{},tier=String(payload?.hardwareTier||hardwareTierFromModel(hardware.model)||'');runtimeHardware={loaded:true,tier,model:String(hardware.model||''),cpuCount:Math.max(0,Number(hardware.cpuCount)||0),memoryTotalBytes:Math.max(0,Number(hardware.memoryTotalBytes)||0),memoryAvailableBytes:Math.max(0,Number(hardware.memoryAvailableBytes)||0)};frontendCapabilitiesCache=null;resetAnimationGovernor();applyFrontendPerformanceClass();startIndependentDisplayClock();if(previousTier!==frontendCapabilities().tier)globalThis.dispatchEvent?.(new Event('libredisplay:performancechange'));return runtimeHardware;}catch{return runtimeHardware;}}
function frontendHardwareScope(){try{return LibreDisplayRuntime.getModule('bootstrap')?.managedPhysicalDisplay?.()===true;}catch{return false;}}
function frontendCapabilities(){
  const local=frontendHardwareScope();
  if(frontendCapabilitiesCache?.localHardware===local){frontendCacheStats.capabilityHits++;return frontendCapabilitiesCache;}frontendCacheStats.capabilityMisses++;
  const browserCores=Math.max(0,Number(navigator.hardwareConcurrency)||0),cores=(local?runtimeHardware.cpuCount:0)||browserCores;
  const memoryGB=Math.max(0,Number(navigator.deviceMemory)||0);
  const platform=String(navigator.userAgentData?.platform||navigator.platform||'');
  const ua=String(navigator.userAgent||'');
  const armLinux=/linux/i.test(`${platform} ${ua}`)&&/(arm|aarch64|armv7|armv8)/i.test(`${platform} ${ua}`);
  const detectedTier=local?(runtimeHardware.tier||hardwareTierFromModel(runtimeHardware.model)):'';
  const exactPi=/^pi(?:3|4|5)$/.test(detectedTier)||detectedTier==='pi-constrained';
  const fallbackPi=!detectedTier&&!!(cores&&cores<=4&&armLinux);
  const piClass=exactPi||fallbackPi;
  const pi3Class=detectedTier==='pi3'||detectedTier==='pi-constrained';
  const pi4Class=detectedTier==='pi4'||(fallbackPi&&(!local||!runtimeHardware.loaded));
  const pi5Class=detectedTier==='pi5';
  const lowMemoryFourCore=!!(cores&&cores<=4&&memoryGB&&memoryGB<=4);
  const constrained=pi3Class||pi4Class||(!pi5Class&&(fallbackPi||lowMemoryFourCore));
  const tier=pi3Class?'pi3':pi4Class?'pi4':pi5Class?'pi5':constrained?'constrained':'standard';
  frontendCapabilitiesCache={cores,memoryGB,platform,armLinux,piClass,pi3Class,pi4Class,pi5Class,constrained,tier,localHardware:local,hostModel:local?runtimeHardware.model:'',hostHardwareLoaded:local&&runtimeHardware.loaded,hostMemoryAvailableBytes:local?runtimeHardware.memoryAvailableBytes:0,reason:pi3Class?'Raspberry Pi 3-class hardware detected; Auto keeps the full scene static between synchronized refreshes and keeps companion placement stable instead of animating continuous travel. Explicit animation modes remain available.':pi4Class?'Raspberry Pi 4-class hardware detected; adaptive frame pacing prefers smooth motion without reducing visual detail.':pi5Class?'Raspberry Pi 5-class hardware detected; higher animation headroom is available.':fallbackPi?'Four-core ARM/Linux display detected; conservative Pi-class budgeting is active.':constrained?'Browser reports a four-core low-memory device.':'Standard frontend behavior.'};return frontendCapabilitiesCache;
}
function serverHardwareSnapshot(){return {...runtimeHardware};}
function frontendPixelLoad(){
  const dpr=Math.max(.5,Number(globalThis.devicePixelRatio)||1),screenW=Math.max(Number(globalThis.innerWidth)||0,Number(globalThis.screen?.width)||0),screenH=Math.max(Number(globalThis.innerHeight)||0,Number(globalThis.screen?.height)||0),key=`${screenW}x${screenH}@${dpr}`;if(frontendPixelLoadCache?.key===key){frontendCacheStats.pixelHits++;return frontendPixelLoadCache.value;}frontendCacheStats.pixelMisses++;const physicalWidth=Math.round(screenW*dpr),physicalHeight=Math.round(screenH*dpr),megapixels=physicalWidth*physicalHeight/1e6,value={physicalWidth,physicalHeight,megapixels,tier:megapixels>=7?'4k':megapixels>=3.2?'highres':'standard'};frontendPixelLoadCache={key,value};return value;
}
function baseVisualPerformanceBudget(){
  const caps=frontendCapabilities(),pixels=frontendPixelLoad();
  if(caps.pi3Class)return {tier:'pi3',resolutionTier:pixels.tier,particleScale:.95,wildlifeScale:.78,holidayScale:.20,hazardScale:.24,cloudScale:.24,targetFrameMs:33,blurScale:0,maxParticles:96,maxFogBanks:1,maxClouds:3,secondaryScale:.34,motionAllowed:true};
  if(caps.pi4Class&&pixels.tier==='4k')return {tier:'pi4',resolutionTier:'4k',particleScale:.46,wildlifeScale:.58,holidayScale:.30,hazardScale:.34,cloudScale:.34,targetFrameMs:33,blurScale:0,maxParticles:72,maxFogBanks:2,maxClouds:4,secondaryScale:.44,motionAllowed:true};
  if(caps.pi4Class&&pixels.tier==='highres')return {tier:'pi4',resolutionTier:'highres',particleScale:.68,wildlifeScale:.70,holidayScale:.36,hazardScale:.42,cloudScale:.42,targetFrameMs:33,blurScale:0,maxParticles:96,maxFogBanks:2,maxClouds:5,secondaryScale:.56,motionAllowed:true};
  if(caps.pi4Class)return {tier:'pi4',resolutionTier:'standard',particleScale:.88,wildlifeScale:.82,holidayScale:.44,hazardScale:.50,cloudScale:.50,targetFrameMs:33,blurScale:0,maxParticles:128,maxFogBanks:2,maxClouds:6,secondaryScale:.68,motionAllowed:true};
  if(caps.pi5Class)return {tier:'pi5',resolutionTier:pixels.tier,particleScale:pixels.tier==='4k'?.45:.72,wildlifeScale:.72,holidayScale:.76,hazardScale:.82,cloudScale:.82,targetFrameMs:pixels.tier==='4k'?24:16,blurScale:.35,maxParticles:pixels.tier==='4k'?72:110,maxFogBanks:4,maxClouds:10,secondaryScale:.78,motionAllowed:true};
  if(caps.constrained)return {tier:'constrained',resolutionTier:pixels.tier,particleScale:.40,wildlifeScale:.48,holidayScale:.56,hazardScale:.66,cloudScale:.70,targetFrameMs:33,blurScale:.20,maxParticles:46,maxFogBanks:2,maxClouds:8,secondaryScale:.64,motionAllowed:true};
  return {tier:'standard',resolutionTier:pixels.tier,particleScale:1,wildlifeScale:1,holidayScale:1,hazardScale:1,cloudScale:1,targetFrameMs:16,blurScale:1,maxParticles:240,maxFogBanks:8,maxClouds:20,secondaryScale:1,motionAllowed:true};
}
function currentAnimationPerformanceMode(){try{const value=String(LibreDisplayRuntime.getModule('config')?.cfg?.animationPerformanceMode||'auto').toLowerCase();return ANIMATION_MODES.has(value)?value:'auto';}catch{return 'auto';}}
function animationModeProfile(){const caps=frontendCapabilities(),pixels=frontendPixelLoad(),mode=currentAnimationPerformanceMode();if(caps.pi3Class){if(mode==='fidelity')return {mode,targetFps:30,quality:.78};if(mode==='balanced')return {mode,targetFps:30,quality:.68};if(mode==='smooth')return {mode,targetFps:30,quality:.58};return {mode,targetFps:30,quality:animationGovernor.quality||.62};}if(caps.pi4Class){if(mode==='smooth')return {mode,targetFps:30,quality:.78};if(mode==='balanced')return {mode,targetFps:30,quality:.90};if(mode==='fidelity')return {mode,targetFps:30,quality:1};return {mode,targetFps:animationGovernor.targetFps||30,quality:animationGovernor.quality||.88};}if(caps.pi5Class){if(mode==='smooth')return {mode,targetFps:30,quality:.72};if(mode==='balanced')return {mode,targetFps:45,quality:.88};if(mode==='fidelity')return {mode,targetFps:60,quality:1};return {mode,targetFps:animationGovernor.targetFps||45,quality:animationGovernor.quality||.90};}if(!caps.piClass)return {mode,targetFps:60,quality:1};if(mode==='smooth')return {mode,targetFps:30,quality:.58};if(mode==='balanced')return {mode,targetFps:45,quality:.76};if(mode==='fidelity')return {mode,targetFps:60,quality:1};return {mode,targetFps:pixels.tier==='4k'?30:animationGovernor.targetFps||30,quality:animationGovernor.quality||.68};}
function visualPerformanceBudget(){const base=baseVisualPerformanceBudget(),caps=frontendCapabilities();if(!caps.piClass)return {...base,wildlifeDetail:'full',maxFlyingWildlife:99,maxDetailedFlyingWildlife:99};const profile=animationModeProfile(),factor=Math.max(caps.pi3Class?.52:.38,Math.min(1,profile.quality)),densityFactor=caps.pi3Class?Math.max(.72,factor):factor,frameMs=Math.round(1000/Math.max(30,profile.targetFps)),pi3AutoStatic=caps.pi3Class&&profile.mode==='auto',pi3Detail=caps.pi3Class?(pi3AutoStatic||profile.mode==='fidelity'?'full':'lite'):'',pi4Rescue=caps.pi4Class&&animationGovernor.rescue,wildlifeDetail=caps.pi3Class?pi3Detail:'full',maxFlyingWildlife=caps.pi3Class?(profile.mode==='fidelity'?6:profile.mode==='balanced'?5:4):caps.pi4Class?(profile.mode==='fidelity'?4:3):99,maxDetailedFlyingWildlife=caps.pi3Class?(pi3AutoStatic?maxFlyingWildlife:profile.mode==='fidelity'?2:1):maxFlyingWildlife;return {...base,particleScale:base.particleScale*densityFactor,wildlifeScale:base.wildlifeScale*Math.max(caps.pi3Class?.78:.72,densityFactor),holidayScale:base.holidayScale*Math.max(caps.pi3Class?.50:.54,factor),hazardScale:base.hazardScale*Math.max(caps.pi3Class?.52:.58,factor),cloudScale:base.cloudScale*Math.max(caps.pi3Class?.58:.56,factor),secondaryScale:base.secondaryScale*Math.max(caps.pi3Class?.58:.50,factor),targetFrameMs:frameMs,maxParticles:Math.max(caps.pi3Class?48:8,Math.round(base.maxParticles*densityFactor)),maxClouds:Math.max(caps.pi3Class?2:3,Math.round(base.maxClouds*Math.max(.66,densityFactor))),animationMode:profile.mode,targetFps:Math.max(caps.pi3Class?30:20,profile.targetFps),adaptiveQuality:factor,wildlifeDetail,maxFlyingWildlife,maxDetailedFlyingWildlife,motionAllowed:!pi3AutoStatic,rescueMode:false,underPressure:pi4Rescue};}
function animationPerformanceFrameMs(){return Math.max(16,Math.round(1000/Math.max(30,animationModeProfile().targetFps)));}
function compositorMotionFrameMs(){const caps=frontendCapabilities(),pixels=frontendPixelLoad(),budget=visualPerformanceBudget();if(budget.motionAllowed===false)return 1000;if(caps.pi3Class)return Math.max(28,animationPerformanceFrameMs());if(caps.pi4Class)return Math.max(30,animationPerformanceFrameMs());return 16;}
function settingsPerformanceContextOpen(){const setup=document.getElementById('setup');return !!setup&&!setup.classList.contains('hidden');}
function contextFpsSample(kind,dt){const settings=kind==='settings',key=settings?'settingsSamples':'dashboardSamples',totalKey=settings?'settingsTotal':'dashboardTotal',fpsKey=settings?'settingsFps':'dashboardFps',samples=animationGovernor[key];samples.push(dt);animationGovernor[totalKey]+=dt;if(samples.length>90)animationGovernor[totalKey]-=samples.shift();if(samples.length>=12){const total=animationGovernor[totalKey];animationGovernor[fpsKey]=total>0?samples.length*1000/total:0;}}
function animationPerformanceSnapshot(){const profile=animationModeProfile(),caps=frontendCapabilities(),budget=visualPerformanceBudget(),settingsOpen=settingsPerformanceContextOpen(),now=performance.now?.()||Date.now(),recentStalls=animationGovernor.recentStalls.filter(row=>now-row.at<=10000);return {mode:profile.mode,fps:Number(animationGovernor.fps.toFixed(1)),dashboardFps:Number(animationGovernor.dashboardFps.toFixed(1)),settingsFps:Number(animationGovernor.settingsFps.toFixed(1)),settingsOpen,targetFps:budget.motionAllowed===false?0:profile.targetFps,compositorMotionFrameMs:compositorMotionFrameMs(),droppedPct:Number(animationGovernor.droppedPct.toFixed(1)),quality:Number(profile.quality.toFixed(2)),renderer:caps.pi3Class?(budget.motionAllowed===false?'Pi 3 static overlays':'Pi 3 low-load motion'):caps.pi4Class?'Canvas + illustration compositor':caps.piClass?'Canvas + compositor':'Browser compositor',piClass:caps.piClass,running:animationGovernor.running,rescue:!!animationGovernor.rescue,governorProbes:animationGovernor.probes,frameStalls:{count:animationGovernor.stallCount,totalMs:Math.round(animationGovernor.stallTotalMs),maxMs:Number(animationGovernor.stallMaxMs.toFixed(1)),lastMs:Number(animationGovernor.lastStallMs.toFixed(1)),lastAt:animationGovernor.lastStallAt,recent10s:recentStalls.length,recent:recentStalls.slice(-8).map(row=>({ms:Number(row.ms.toFixed(1)),ageMs:Math.max(0,Math.round(now-row.at)),atEpochMs:row.wall||0,maintenanceTask:row.maintenanceTask||''}))},frontendCache:{...frontendCacheStats}};}
function resetAnimationGovernor(){const caps=frontendCapabilities(),profile=animationModeProfile(),pixels=frontendPixelLoad(),keepRescue=!!(caps.pi4Class&&animationGovernor.rescue),keepDashboardFps=animationGovernor.dashboardFps||0,stamp=performance.now?.()||Date.now();animationGovernor.samples=[];animationGovernor.sampleTotal=0;animationGovernor.frames=0;animationGovernor.dropped=0;animationGovernor.fps=0;animationGovernor.droppedPct=0;animationGovernor.lastSample=0;animationGovernor.lastAdjust=stamp;animationGovernor.lastProbe=stamp;animationGovernor.probes=0;animationGovernor.dashboardSamples=[];animationGovernor.dashboardTotal=0;animationGovernor.settingsSamples=[];animationGovernor.settingsTotal=0;animationGovernor.dashboardFps=keepDashboardFps;animationGovernor.settingsFps=0;animationGovernor.recentStalls=animationGovernor.recentStalls.filter(row=>stamp-row.at<=10000);animationGovernor.targetFps=profile.mode==='auto'?(caps.pi3Class||caps.pi4Class?30:caps.pi5Class?(pixels.tier==='4k'?30:45):30):profile.targetFps;animationGovernor.quality=profile.mode==='auto'?(caps.pi3Class?.62:caps.pi4Class?(pixels.tier==='4k'?.68:pixels.tier==='highres'?.80:.88):caps.pi5Class?.90:(pixels.tier==='4k'?.54:pixels.tier==='highres'?.64:.72)):profile.quality;animationGovernor.rescue=keepRescue;animationGovernor.rescueSince=0;animationGovernor.recoverySince=0;}
function animationGovernorTick(now){
  if(!animationGovernor.running)return;
  const stamp=Number(now)||Date.now(),settingsOpen=settingsPerformanceContextOpen()||document.body?.classList.contains('layout-editing');
  if(displayBenchmarkRunning||document.hidden){animationGovernor.lastSample=0;animationGovernor.raf=requestAnimationFrame(animationGovernorTick);return;}
  if(animationGovernor.lastSettingsOpen!==settingsOpen){animationGovernor.lastSample=0;animationGovernor.lastSettingsOpen=settingsOpen;}
  if(animationGovernor.lastSample){
    const dt=stamp-animationGovernor.lastSample;
    if(dt>0&&!settingsOpen)recordContinuityGap(dt,stamp);
    if(dt>=80&&!settingsOpen){animationGovernor.stallCount++;animationGovernor.stallTotalMs+=dt;animationGovernor.stallMaxMs=Math.max(animationGovernor.stallMaxMs,dt);animationGovernor.lastStallMs=dt;animationGovernor.lastStallAt=Date.now();animationGovernor.recentStalls.push({at:stamp,wall:Date.now(),ms:dt,maintenanceTask:currentMaintenanceTask});if(animationGovernor.recentStalls.length>48)animationGovernor.recentStalls.splice(0,animationGovernor.recentStalls.length-32);}
    if(dt>2&&dt<5000){
      animationGovernor.samples.push(dt);animationGovernor.sampleTotal+=dt;if(animationGovernor.samples.length>180)animationGovernor.sampleTotal-=animationGovernor.samples.shift();
      contextFpsSample(settingsOpen?'settings':'dashboard',dt);
      animationGovernor.frames++;
      const desired=1000/Math.max(20,animationGovernor.targetFps);if(dt>desired*1.50)animationGovernor.dropped++;
      if(animationGovernor.samples.length>=30){animationGovernor.fps=animationGovernor.sampleTotal>0?animationGovernor.samples.length*1000/animationGovernor.sampleTotal:0;animationGovernor.droppedPct=animationGovernor.frames?animationGovernor.dropped/animationGovernor.frames*100:0;}
    }
  }
  animationGovernor.lastSample=stamp;
  const caps=frontendCapabilities(),governorFps=settingsOpen&&animationGovernor.dashboardFps>0?animationGovernor.dashboardFps:animationGovernor.fps;
  if(caps.pi4Class&&animationGovernor.samples.length>=24){
    const fps=governorFps;
    if(!animationGovernor.rescue&&fps>0&&fps<18){animationGovernor.rescueSince=animationGovernor.rescueSince||stamp;if(stamp-animationGovernor.rescueSince>=2500){animationGovernor.rescue=true;animationGovernor.recoverySince=0;}}
    else if(!animationGovernor.rescue){animationGovernor.rescueSince=0;}
    if(animationGovernor.rescue&&fps>=27){animationGovernor.recoverySince=animationGovernor.recoverySince||stamp;if(stamp-animationGovernor.recoverySince>=18000){animationGovernor.rescue=false;animationGovernor.rescueSince=0;animationGovernor.recoverySince=0;}}
    else if(animationGovernor.rescue){animationGovernor.recoverySince=0;}
  }
  if(caps.pi5Class&&currentAnimationPerformanceMode()==='auto'&&!settingsOpen&&stamp-animationGovernor.lastProbe>=5000&&animationGovernor.samples.length>=120){
    const pixels=frontendPixelLoad();animationGovernor.lastProbe=stamp;animationGovernor.probes++;const sorted=[...animationGovernor.samples].sort((a,b)=>a-b),p90=sorted[Math.floor(sorted.length*.90)]||16.7,fps=governorFps,target=animationGovernor.targetFps,drop=animationGovernor.droppedPct;
    if((target>=45&&(p90>31||fps<36||drop>7))||(target===30&&(p90>38||fps<28||drop>8))){const nextTarget=30,qualityFloor=caps.pi4Class?.78:caps.pi5Class?.60:.42,nextQuality=target>=45?animationGovernor.quality:Math.max(qualityFloor,animationGovernor.quality-.12),changed=nextTarget!==animationGovernor.targetFps||Math.abs(nextQuality-animationGovernor.quality)>.001;animationGovernor.targetFps=nextTarget;animationGovernor.quality=nextQuality;animationGovernor.samples=[];animationGovernor.sampleTotal=0;animationGovernor.frames=animationGovernor.dropped=0;animationGovernor.lastAdjust=stamp;if(changed){applyFrontendPerformanceClass();window.dispatchEvent(new CustomEvent('libredisplay:performancechange',{detail:animationPerformanceSnapshot()}));}}
    else if(caps.pi4Class&&target===30){ }
    else if(caps.pi5Class&&target===30&&pixels.tier!=='4k'&&p90<25&&fps>37&&drop<1&&stamp-animationGovernor.lastAdjust>=30000){animationGovernor.targetFps=45;animationGovernor.quality=Math.min(.78,animationGovernor.quality+.06);animationGovernor.samples=[];animationGovernor.sampleTotal=0;animationGovernor.frames=animationGovernor.dropped=0;animationGovernor.lastAdjust=stamp;applyFrontendPerformanceClass();window.dispatchEvent(new CustomEvent('libredisplay:performancechange',{detail:animationPerformanceSnapshot()}));}
    else if(caps.pi5Class&&target===45&&pixels.tier==='standard'&&p90<19&&fps>50&&drop<1&&stamp-animationGovernor.lastAdjust>=45000){animationGovernor.targetFps=60;animationGovernor.quality=Math.min(.86,animationGovernor.quality+.05);animationGovernor.samples=[];animationGovernor.sampleTotal=0;animationGovernor.frames=animationGovernor.dropped=0;animationGovernor.lastAdjust=stamp;applyFrontendPerformanceClass();window.dispatchEvent(new CustomEvent('libredisplay:performancechange',{detail:animationPerformanceSnapshot()}));}
  }
  animationGovernor.raf=requestAnimationFrame(animationGovernorTick);
}
function startAnimationGovernor(){if(animationGovernor.running)return;animationGovernor.running=true;resetAnimationGovernor();animationGovernor.raf=requestAnimationFrame(animationGovernorTick);}
function refreshAnimationPerformanceMode(){frontendCapabilitiesCache=null;frontendPixelLoadCache=null;resetAnimationGovernor();applyFrontendPerformanceClass();return animationPerformanceSnapshot();}
function effectiveVisualConfig(source){
  if(!source)return source;const caps=frontendCapabilities(),pi3AutoStatic=caps.pi3Class&&currentAnimationPerformanceMode()==='auto';
  if(source.lightweightModeEnabled===true)return {...source,weatherAnimationsEnabled:false,weatherWidgetAnimations:false,weatherFullscreenEffects:false,weatherSeasonalEffects:false,weatherHazardEffects:false,backgroundMotionEnabled:false,photoPreload:false,bgBlurPx:0,bgTransitionSec:Math.min(.35,Math.max(0,Number(source.bgTransitionSec)||0))};
  if(pi3AutoStatic)return {...source,backgroundMotionEnabled:false,bgTransitionSec:0};
  return source;
}
function lightweightModeSummary(source){
  return source?.lightweightModeEnabled===true?'Lightweight mode is ON — expensive visuals are paused without changing your saved visual settings.':'Lightweight mode is OFF — your saved visual settings run normally.';
}
function applyFrontendPerformanceClass(){
  const caps=frontendCapabilities(),budget=visualPerformanceBudget(),root=document.documentElement;
  root.dataset.performanceTier=caps.tier;
  root.dataset.performanceResolution=budget.resolutionTier;
  root.classList.toggle('ld-constrained-device',caps.constrained);
  root.classList.toggle('ld-pi3-device',caps.pi3Class);
  root.classList.toggle('ld-pi3-static',caps.pi3Class&&budget.motionAllowed===false);
  root.classList.toggle('ld-pi4-device',caps.pi4Class);
  root.classList.toggle('ld-pi5-device',caps.pi5Class);
  root.classList.toggle('ld-wildlife-lite',budget.wildlifeDetail==='lite');
  root.classList.toggle('ld-wildlife-rescue',budget.wildlifeDetail==='rescue');
  root.classList.toggle('ld-pi4-highres',caps.pi4Class&&budget.resolutionTier==='highres');
  root.classList.toggle('ld-pi4-4k',caps.pi4Class&&budget.resolutionTier==='4k');
  root.dataset.animationTargetFps=String(budget.targetFps||60);
  root.classList.toggle('ld-pi-smooth',caps.piClass&&budget.animationMode!=='fidelity'&&(budget.targetFps||60)<=30);
  root.classList.toggle('ld-pi-steady',caps.piClass&&(budget.targetFps||60)<=45);
  return caps;
}
const pendingRefreshes=new Map();
function runExclusiveTask(key,task,refresh=false){
  const name=String(key||'task');
  if(managedRuns.has(name)){
    const current=managedRuns.get(name);
    if(!refresh)return current;
    if(pendingRefreshes.has(name))return pendingRefreshes.get(name);
    const repeat=()=>{pendingRefreshes.delete(name);return runExclusiveTask(name,task);};
    const next=current.then(repeat,repeat);
    pendingRefreshes.set(name,next);
    return next;
  }
  const run=Promise.resolve().then(task);
  managedRuns.set(name,run);
  run.finally(()=>{if(managedRuns.get(name)===run)managedRuns.delete(name);}).catch(()=>{});
  return run;
}
function stopManagedInterval(key){
  const name=String(key||'');
  const entry=managedIntervals.get(name);
  if(entry?.timer)clearTimeout(entry.timer);
  if(entry?.idleHandle&&typeof cancelIdleCallback==='function')cancelIdleCallback(entry.idleHandle);
  if(entry?.visibilityHandler)document.removeEventListener('visibilitychange',entry.visibilityHandler);
  managedIntervals.delete(name);
}
const managedIntervalSnapshot=()=>[...managedIntervals.entries()].map(([key,entry])=>{const stats=managedIntervalStats.get(key)||{};return {key,intervalMs:entry.intervalMs||0,nextInMs:entry.nextAt?Math.max(0,Math.round(entry.nextAt-Date.now())):0,runs:stats.runs||0,totalMs:Number((stats.totalMs||0).toFixed(1)),maxMs:Number((stats.maxMs||0).toFixed(1)),lastMs:Number((stats.lastMs||0).toFixed(1)),coalesced:stats.coalesced||0,hiddenSkips:stats.hiddenSkips||0,idle:!!entry.idle};});
function startManagedInterval(key,task,intervalMs,options={}){
  const name=String(key||'task');
  stopManagedInterval(name);
  const ms=Math.max(1000,Number(intervalMs)||1000),skipWhenHidden=options.skipWhenHidden!==false,idle=options.idle===true,idleTimeoutMs=Math.max(100,Number(options.idleTimeoutMs)||1200),initialDelay=Math.max(0,Number(options.initialDelayMs??ms)||0);
  if(!managedIntervalStats.has(name))managedIntervalStats.set(name,{runs:0,totalMs:0,maxMs:0,lastMs:0,coalesced:0,hiddenSkips:0});
  const entry={timer:0,idleHandle:0,visibilityHandler:null,intervalMs:ms,nextAt:0,idle,stopped:false};
  const schedule=delay=>{if(entry.stopped||managedIntervals.get(name)!==entry)return;entry.nextAt=Date.now()+Math.max(0,delay);entry.timer=setTimeout(dispatch,Math.max(0,delay));};
  const invoke=async()=>{
    if(entry.stopped||managedIntervals.get(name)!==entry)return;
    const stats=managedIntervalStats.get(name);
    if(skipWhenHidden&&document.hidden){stats.hiddenSkips++;schedule(ms);return;}
    if(managedRuns.has(name)){stats.coalesced++;schedule(ms);return;}
    if(idle&&frontendCapabilities().pi4Class){const gap=performance.now()-lastIdleMaintenanceStart;if(gap<180){schedule(180-gap);return;}const admitted=await renderWorkTurn('maintenance-'+name.split(':')[0],{maxWaitMs:2200,valid:()=>!entry.stopped&&managedIntervals.get(name)===entry});if(!admitted||managedIntervals.get(name)!==entry)return;if(skipWhenHidden&&document.hidden){stats.hiddenSkips++;schedule(ms);return;}if(managedRuns.has(name)){stats.coalesced++;schedule(ms);return;}lastIdleMaintenanceStart=performance.now();}
    const started=performance.now();recordRenderActivity('maintenance-'+name.split(':')[0],'start');
    currentMaintenanceTask=name;try{await runExclusiveTask(name,task);}finally{if(currentMaintenanceTask===name)currentMaintenanceTask='';recordRenderActivity('maintenance-'+name.split(':')[0],'end');const elapsed=performance.now()-started;stats.runs++;stats.totalMs+=elapsed;stats.lastMs=elapsed;stats.maxMs=Math.max(stats.maxMs,elapsed);schedule(ms);}
  };
  const dispatch=()=>{entry.timer=0;if(entry.stopped||managedIntervals.get(name)!==entry)return;if(idle&&typeof requestIdleCallback==='function'){entry.idleHandle=requestIdleCallback(()=>{entry.idleHandle=0;void invoke();},{timeout:idleTimeoutMs});}else void invoke();};
  if(skipWhenHidden&&options.resumeOnVisible!==false){
    entry.visibilityHandler=()=>{if(!document.hidden&&!entry.stopped){if(entry.timer)clearTimeout(entry.timer);if(entry.idleHandle&&typeof cancelIdleCallback==='function')cancelIdleCallback(entry.idleHandle);entry.timer=entry.idleHandle=0;dispatch();}};
    document.addEventListener('visibilitychange',entry.visibilityHandler);
  }
  managedIntervals.set(name,entry);
  if(options.immediate)dispatch();else schedule(initialDelay);
  return entry.timer;
}
function runWhenIdle(task,timeout=1200){
  if(typeof requestIdleCallback==='function')return requestIdleCallback(()=>task(),{timeout:Math.max(100,Number(timeout)||1200)});
  return setTimeout(task,16);
}
let animationWorkloadCache={sampledAt:0};
function structuralAnimationWorkload(now){
  const started=performance.now(),out={sampledAt:Math.round(now),samplingMode:'structural',totalAnimations:null,birds:null,dog:null,weather:null,deadhead:null,other:null,nestedActorAnimations:null,promotedBirdWingParts:null,weatherNodes:0,birdActorCount:0,companionActorCount:0,playingVideos:0,singleTimelineActors:0,actorLayerPolicy:'consolidated-subparts'};
  try{
    out.weatherNodes=document.querySelectorAll('#weather-effects-overlay *').length;
    out.birdActorCount=document.querySelectorAll('#weather-effects-overlay :is(.weather-fx-bird,.weather-fx-owl)').length;
    out.companionActorCount=document.querySelectorAll('#weather-effects-overlay .weather-fx-dog-v2').length;
    out.singleTimelineActors=document.querySelectorAll('.weather-fx-pi-single-motion,.dog-pi-single-motion').length;
    out.playingVideos=[...document.querySelectorAll('video')].filter(v=>!v.paused&&!v.ended&&v.readyState>=2).length;
  }catch{}
  recordFrameWork('animation-workload-structure',started);return out;
}
function animationWorkloadSnapshot(force=false){
  const now=Number(performance?.now?.())||Date.now();
  const ttl=frontendCapabilities().piClass?15000:3000;if(!force){if(animationWorkloadCache.sampledAt>0&&now-animationWorkloadCache.sampledAt<ttl)return animationWorkloadCache;animationWorkloadCache=structuralAnimationWorkload(now);return animationWorkloadCache;}
  const workloadStarted=performance.now();
  const out={sampledAt:Math.round(now),samplingMode:'exact',totalAnimations:0,birds:0,dog:0,weather:0,deadhead:0,other:0,weatherNodes:0,playingVideos:0,singleTimelineActors:0,nestedActorAnimations:0,promotedBirdWingParts:0,actorLayerPolicy:'consolidated-subparts'};
  try{
    const animations=typeof document.getAnimations==='function'?document.getAnimations():[];
    for(const animation of animations){
      if(animation?.playState!=='running')continue;
      out.totalAnimations++;
      const target=animation?.effect?.target;
      if(!(target instanceof Element)){out.other++;continue;}
      const singleActor=target.closest('.weather-fx-pi-single-motion,.dog-pi-single-motion');
      if(singleActor&&target!==singleActor)out.nestedActorAnimations++;
      if(target.closest('.weather-fx-bird,.weather-fx-owl'))out.birds++;
      else if(target.closest('.weather-fx-dog-v2'))out.dog++;
      else if(target.closest('#weather-effects-overlay'))out.weather++;
      else if(target.closest('.deadhead-panel'))out.deadhead++;
      else out.other++;
    }
    out.weatherNodes=document.querySelectorAll('#weather-effects-overlay *').length;
    out.birdActorCount=document.querySelectorAll('#weather-effects-overlay :is(.weather-fx-bird,.weather-fx-owl)').length;
    out.companionActorCount=document.querySelectorAll('#weather-effects-overlay .weather-fx-dog-v2').length;
    out.singleTimelineActors=document.querySelectorAll('.weather-fx-pi-single-motion,.dog-pi-single-motion').length;
    for(const el of document.querySelectorAll('.weather-fx-pi-single-motion :is(.weather-fx-bird-wing-far,.weather-fx-bird-wing-near,.weather-fx-bird-vector-wing-far,.weather-fx-bird-vector-wing-near)'))if(getComputedStyle(el).willChange.includes('transform'))out.promotedBirdWingParts++;
    out.playingVideos=[...document.querySelectorAll('video')].filter(v=>!v.paused&&!v.ended&&v.readyState>=2).length;
  }catch{}
  recordFrameWork('animation-workload-scan',workloadStarted);return out;
}
function animationCostSnapshot(){
  const out={running:0,uniqueTargets:0,forecast:0,currentWeather:0,overlay:0,wildlife:0,dog:0,custom:0,deadhead:0,other:0,filterTargets:0,backdropFilterTargets:0,textShadowTargets:0,boxShadowTargets:0};
  try{
    const targets=new Set(),animations=typeof document.getAnimations==='function'?document.getAnimations():[];
    for(const animation of animations){
      if(animation?.playState!=='running')continue;
      out.running++;const target=animation?.effect?.target;if(!(target instanceof Element)){out.other++;continue;}targets.add(target);
      if(target.closest(':is(.wx-forecast,.wx-hourly) .ld-weather-glyph'))out.forecast++;
      else if(target.closest('.wx-main .ld-weather-glyph'))out.currentWeather++;
      else if(target.closest('.weather-fx-bird,.weather-fx-owl'))out.wildlife++;
      else if(target.closest('.weather-fx-dog-v2'))out.dog++;
      else if(target.closest('#weather-effects-overlay'))out.overlay++;
      else if(target.closest('.deadhead-panel'))out.deadhead++;
      else if(target.closest('.custom-block-card,#custom-block-layer,#layout-showcase-layer'))out.custom++;
      else out.other++;
    }
    out.uniqueTargets=targets.size;
    for(const target of targets){const style=getComputedStyle(target),backdrop=style.backdropFilter||style.webkitBackdropFilter||'none';if(style.filter&&style.filter!=='none')out.filterTargets++;if(backdrop&&backdrop!=='none')out.backdropFilterTargets++;if(style.textShadow&&style.textShadow!=='none')out.textShadowTargets++;if(style.boxShadow&&style.boxShadow!=='none')out.boxShadowTargets++;}
  }catch{}
  return out;
}
function domWorkloadSnapshot(){
  const count=selector=>{try{return document.querySelectorAll(selector).length;}catch{return 0;}};
  return {appNodes:count('#app *'),overlayNodes:count('#weather-effects-overlay *'),forecastGlyphs:count(':is(.wx-forecast,.wx-hourly) .ld-weather-glyph'),forecastGlyphDescendants:count(':is(.wx-forecast,.wx-hourly) .ld-weather-glyph *'),currentWeatherGlyphs:count('.wx-main .ld-weather-glyph'),customBlocks:count('.custom-block-card'),customBlockNodes:count('#custom-block-layer *'),videos:count('video'),canvases:count('canvas')};
}
function integrationObserverTelemetrySnapshot(){try{return LibreDisplayRuntime.getModule('layout')?.integrationObserverSnapshot?.()||{};}catch{return {};}}
function weatherCanvasTelemetrySnapshot(){try{return LibreDisplayRuntime.getModule('weatherCanvas')?.piCanvasHealth?.()||{};}catch{return {};}}
function clockRuntimeTelemetrySnapshot(){try{return LibreDisplayRuntime.getModule('weather')?.clockRuntimeSnapshot?.(false)||{};}catch{return {};}}
let displayBenchmarkRunning=false;
const DISPLAY_BENCHMARK_STAGES=[
  {key:'baseline',label:'Full dashboard'},
  {key:'pauseAutoFit',label:'Custom-layout auto-fit paused',pauseAutoFit:true},
  {key:'pauseCss',label:'CSS and illustration motion paused',className:'ld-bench-pause-css-motion'},
  {key:'pauseGlyphMotion',label:'All weather glyph motion paused',className:'ld-bench-pause-glyph-motion'},
  {key:'pauseForecastMotion',label:'Forecast icon motion/effects paused',className:'ld-bench-pause-forecast-motion'},
  {key:'noWeatherGlyphs',label:'Weather glyphs hidden',className:'ld-bench-no-weather-glyphs'},
  {key:'noCalendar',label:'Calendar hidden',className:'ld-bench-no-calendar'},
  {key:'noCurrent',label:'Current weather hidden',className:'ld-bench-no-current'},
  {key:'noClock',label:'Clock hidden',className:'ld-bench-no-clock'},
  {key:'noDetails',label:'Weather details hidden',className:'ld-bench-no-details'},
  {key:'noDaily',label:'Daily forecast hidden',className:'ld-bench-no-daily'},
  {key:'noHourly',label:'Hourly forecast hidden',className:'ld-bench-no-hourly'},
  {key:'noForecast',label:'Daily/hourly forecasts hidden',className:'ld-bench-no-forecast'},
  {key:'noWindmaps',label:'LibreWindmaps blocks hidden',className:'ld-bench-no-windmaps'},
  {key:'noCustomBlocks',label:'Custom/integration blocks hidden',className:'ld-bench-no-custom-blocks'},
  {key:'noAlerts',label:'Weather alerts hidden',className:'ld-bench-no-alerts'},
  {key:'noAlertsCustom',label:'Alerts and added blocks hidden',className:'ld-bench-no-alerts-custom'},
  {key:'noCanvas',label:'Weather/flora renderers hidden',className:'ld-bench-no-canvas'},
  {key:'noWildlife',label:'CSS wildlife hidden',className:'ld-bench-no-wildlife'},
  {key:'noDog',label:'Companions hidden',className:'ld-bench-no-dog'},
  {key:'noIllustration',label:'Illustrated atmosphere hidden',className:'ld-bench-no-illustration'},
  {key:'noHolidayIllustration',label:'Holiday artwork hidden (decorations retained)',className:'ld-bench-no-holiday-illustration'},
  {key:'hybridArt',label:'Cached native artwork comparison'},
  {key:'vectorArt',label:'Original SVG illustration comparison'},
  {key:'noHoliday',label:'Holiday overlays hidden',className:'ld-bench-no-holiday'},
  {key:'noHazard',label:'Severe-weather illustrations hidden',className:'ld-bench-no-hazard'},
  {key:'noFog',label:'Fog banks and veil hidden',className:'ld-bench-no-fog'},
  {key:'noOverlay',label:'Weather/NatureScape overlay hidden',className:'ld-bench-no-overlay'},
  {key:'noBackground',label:'Background layers and video paused',className:'ld-bench-no-background',pauseVideo:true},
  {key:'noTextShadow',label:'Dashboard text shadows removed',className:'ld-bench-no-text-shadow'},
  {key:'noSurfaceEffects',label:'Glass/filter/shadow surfaces removed',className:'ld-bench-no-surface-effects'},
  {key:'noDashboardUi',label:'All dashboard widgets/layout hidden',className:'ld-bench-no-dashboard-ui'},
  {key:'baselineEnd',label:'Full dashboard repeat',className:''},
  {key:'continuity',label:'Full dashboard sustained motion (180 seconds)',normal:true},
  {key:'minimal',label:'Minimal compositor ceiling',className:'ld-bench-minimal',pauseVideo:true}
];
const DISPLAY_BENCHMARK_CLASSES=DISPLAY_BENCHMARK_STAGES.map(stage=>stage.className).filter(Boolean);
function displayBenchmarkStageCount(){return DISPLAY_BENCHMARK_STAGES.length;}
function waitForBenchmarkFrameDelay(ms){return new Promise(resolve=>setTimeout(resolve,Math.max(0,Number(ms)||0)));}
function physicalBenchmarkReady(){return LibreDisplayRuntime.getModule('bootstrap')?.managedPhysicalDisplay?.()===true&&!document.hidden&&!settingsPerformanceContextOpen()&&!document.body?.classList.contains('layout-editing');}
function sampleDisplayFrameRate(durationMs=1800,trace=false){
  const duration=Math.max(800,Number(durationMs)||1800);
  return new Promise((resolve,reject)=>{
    const deltas=[];let started=0,last=0,frames=0,raf=0,finished=false;
    const cleanup=()=>{finished=true;clearTimeout(watch);cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',check);};
    const fail=()=>{if(!finished){cleanup();reject(new Error('Physical dashboard stopped presenting visible frames during the test.'));}};
    const check=()=>{if(!physicalBenchmarkReady())fail();};
    const watch=setTimeout(fail,duration+10000);document.addEventListener('visibilitychange',check);
    const tick=stamp=>{
      if(finished)return;if(!physicalBenchmarkReady()){fail();return;}
      if(!started){started=stamp;last=stamp;raf=requestAnimationFrame(tick);return;}
      const dt=Math.max(0,stamp-last);last=stamp;frames++;if(dt>0)deltas.push(dt);if(trace&&dt>=80)retainContinuityStall(dt,stamp,true);
      const elapsed=Math.max(1,stamp-started);
      if(elapsed<duration){raf=requestAnimationFrame(tick);return;}
      const sorted=[...deltas].sort((a,b)=>a-b),pct=p=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))]:0,targetMs=1000/30,dropped=sorted.filter(v=>v>targetMs*1.5).length,slow30=sorted.filter(v=>v>targetMs*1.15).length,slow50=sorted.filter(v=>v>50).length;
      const stalls80=sorted.filter(v=>v>=80).length,stalls150=sorted.filter(v=>v>=150).length,stalls250=sorted.filter(v=>v>=250).length;
      cleanup();resolve({fps:frames*1000/elapsed,frameCount:frames,elapsedMs:elapsed,stalls80,stalls150,stalls250,stallsPerMinute:stalls80*60000/elapsed,p50Ms:pct(.50),p90Ms:pct(.90),p95Ms:pct(.95),p99Ms:pct(.99),maxMs:sorted.at(-1)||0,droppedPct:sorted.length?dropped/sorted.length*100:0,slow30Pct:sorted.length?slow30/sorted.length*100:0,over50msPct:sorted.length?slow50/sorted.length*100:0});
    };
    if(physicalBenchmarkReady())raf=requestAnimationFrame(tick);else fail();
  });
}
function longTaskWindow(startMs,endMs){const rows=longTaskEntries.filter(row=>row.startTime<=endMs&&row.startTime+row.duration>=startMs),total=rows.reduce((sum,row)=>sum+row.duration,0),max=rows.reduce((value,row)=>Math.max(value,row.duration),0);return {count:rows.length,totalMs:Math.round(total),maxMs:Math.round(max)};}
function layoutAutoFitSnapshot(){try{return LibreDisplayRuntime.getModule('layout')?.builtInLayoutAutoFitSnapshot?.()||{};}catch{return {};}}
function layoutAutoFitDelta(before,after){return {runs:Math.max(0,(Number(after?.runs)||0)-(Number(before?.runs)||0)),totalMs:Number(Math.max(0,(Number(after?.totalMs)||0)-(Number(before?.totalMs)||0)).toFixed(1)),maxMs:Number(after?.maxMs)||0};}
function illustrationComparisonSignature(rows){return JSON.stringify((rows||[]).map(row=>[row.kind,row.key,row.signature,!!row.prepared,Number(row.hinted)||0]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));}
function validIllustrationComparison(before,after,mode){return before.some(row=>row.prepared)&&illustrationComparisonSignature(before)===illustrationComparisonSignature(after)&&[...before,...after].every(row=>row.mode===(row.prepared?mode:'vector'));}
function diagnoseDisplayBenchmark(stages){
  const byKey=Object.fromEntries(stages.map(row=>[row.key,row])),base=Number(byKey.baseline?.fps)||0,ceiling=Number(byKey.minimal?.fps)||0;
  const candidates=stages.filter(row=>!['baseline','baselineEnd','continuity','minimal'].includes(row.key)&&(!['hybridArt','vectorArt'].includes(row.key)||row.comparisonValid===true)).map(row=>({...row,gain:(Number(row.fps)||0)-base})).sort((a,b)=>b.gain-a.gain),best=candidates[0]||{gain:0,label:'No single layer'};
  const longTaskStage=[...stages].sort((a,b)=>(Number(b.longTasks?.totalMs)||0)-(Number(a.longTasks?.totalMs)||0))[0];
  const repeated=Number(byKey.baselineEnd?.fps)||0;if(repeated&&base&&Math.abs(repeated-base)>Math.max(2,base*.35))return {kind:'variable',summary:`The full dashboard changed from ${base.toFixed(1)} to ${repeated.toFixed(1)} FPS during the test. The ${ceiling.toFixed(1)} FPS minimal ceiling and per-layer results remain useful, but exact isolated gains may be affected by changing load or temperature.`,largestSingleGain:best.gain||0,largestSingleStage:best.key||'',longTaskStage:longTaskStage?.key||''};
  const baseP90=Number(byKey.baseline?.p90Ms)||0,baseP99=Number(byKey.baseline?.p99Ms)||0,baseMax=Number(byKey.baseline?.maxMs)||0,baseOver50=Number(byKey.baseline?.over50msPct)||0,baseDropped=Number(byKey.baseline?.droppedPct)||0,sustained=byKey.continuity||{},continuityDefect=baseP99>=50||baseMax>=80||baseOver50>=.75||Number(sustained.maxMs)>=80;if(base>=27&&baseP90<=38&&baseDropped<=5&&!continuityDefect)return {kind:'healthy',summary:`The full dashboard sustained ${base.toFixed(1)} FPS with stable pacing (p90 ${baseP90.toFixed(1)} ms, p99 ${baseP99.toFixed(1)} ms) and a ${ceiling.toFixed(1)} FPS minimal compositor ceiling.`,largestSingleGain:best.gain||0,largestSingleStage:best.key||'',longTaskStage:longTaskStage?.key||''};if(base>=27&&(baseP90>38||baseDropped>5||continuityDefect)){return {kind:'pacing',summary:`Average throughput reached ${base.toFixed(1)} FPS, but frame continuity is uneven (p90 ${baseP90.toFixed(1)} ms, p99 ${baseP99.toFixed(1)} ms, max ${baseMax.toFixed(1)} ms, ${baseDropped.toFixed(1)}% dropped). The sustained full-dashboard sample had a worst gap of ${Number(sustained.maxMs||baseMax).toFixed(1)} ms${Number.isFinite(sustained.stallsPerMinute)?` and ${sustained.stallsPerMinute.toFixed(1)} gaps ≥80 ms/min (target ≤3)`:''}. The strongest isolated gain is ${best.label}: +${best.gain.toFixed(1)} FPS, while the minimal compositor ceiling reaches ${ceiling.toFixed(1)} FPS.`,largestSingleGain:best.gain||0,largestSingleStage:best.key||'',longTaskStage:longTaskStage?.key||''};}
  if(ceiling<18||ceiling-base<4)return {kind:'platform',summary:`The minimal compositor ceiling is only ${ceiling.toFixed(1)} FPS versus ${base.toFixed(1)} FPS with the dashboard visible. The bottleneck remains below individual LibreDisplay layers.`,largestSingleGain:best.gain||0,largestSingleStage:best.key||'',longTaskStage:longTaskStage?.key||''};
  if(best.gain>=3){
    const names={pauseCss:'all CSS animation/transition motion',pauseGlyphMotion:'all weather-glyph motion',pauseForecastMotion:'forecast icon motion/effects',pauseAutoFit:'custom-layout auto-fit work',noWeatherGlyphs:'weather glyph paint/compositing',noCalendar:'calendar rendering',noCurrent:'current-weather rendering',noClock:'clock rendering',noDetails:'weather-details rendering',noDaily:'daily forecast rendering',noHourly:'hourly forecast rendering',noForecast:'combined daily/hourly forecast rendering',noWindmaps:'LibreWindmaps rendering',noCustomBlocks:'custom/integration blocks',noAlerts:'weather alert rendering',noAlertsCustom:'alerts and added/custom blocks',noCanvas:'the weather/flora renderers',noWildlife:'CSS wildlife motion',noDog:'companion animation',noIllustration:'illustrated atmosphere',noHolidayIllustration:'holiday illustrated artwork',hybridArt:'cached native artwork rendering',vectorArt:'original SVG illustration rendering',noHoliday:'holiday overlay rendering',noHazard:'severe-weather illustrations',noFog:'fog banks and veil',noOverlay:'the Weather/NatureScape overlay',noBackground:'background image/video rendering',noTextShadow:'dashboard text shadows',noSurfaceEffects:'glass/filter/shadow surfaces',noDashboardUi:'dashboard widgets/layout'};
    const stall=Number(longTaskStage?.longTasks?.maxMs)||0,stallText=stall>=1000?` Long-task instrumentation also saw up to ${(stall/1000).toFixed(1)} s in ${longTaskStage.label}.`:'';
    return {kind:'layer',summary:`The strongest isolated gain came from ${names[best.key]||best.label}: +${best.gain.toFixed(1)} FPS (${base.toFixed(1)} → ${Number(best.fps).toFixed(1)}). The minimal ceiling reaches ${ceiling.toFixed(1)} FPS.${stallText}`,largestSingleGain:best.gain,largestSingleStage:best.key,longTaskStage:longTaskStage?.key||''};
  }
  return {kind:'combined',summary:`No single isolated layer recovered at least 3 FPS, but the minimal ceiling reaches ${ceiling.toFixed(1)} FPS from a ${base.toFixed(1)} FPS baseline. Compare the per-stage long-task and auto-fit timings for cumulative dashboard pressure.`,largestSingleGain:best.gain||0,largestSingleStage:best.key||'',longTaskStage:longTaskStage?.key||''};
}
async function runDisplayPerformanceBenchmark(options={}){
  if(!physicalBenchmarkReady())throw new Error('Performance testing requires the visible managed physical dashboard. Close Settings and Arrange on the display.');
  if(displayBenchmarkRunning)throw new Error('Display performance test is already running.');
  displayBenchmarkRunning=true;continuity.benchmarkStalls.length=0;
  const layout=(()=>{try{return LibreDisplayRuntime.getModule('layout');}catch{return null;}})(),root=document.documentElement,startedAt=new Date().toISOString(),initialClasses=DISPLAY_BENCHMARK_CLASSES.filter(name=>root.classList.contains(name)),wasActive=root.classList.contains('ld-performance-benchmark-active'),playingVideos=[...document.querySelectorAll('video')].filter(v=>!v.paused&&!v.ended),stageDuration=Math.max(800,Number(options.stageDurationMs)||3000),settleMs=Math.max(120,Number(options.settleMs)||280),warmupMs=Math.max(600,Number(options.warmupMs)||1200);
  const stages=DISPLAY_BENCHMARK_STAGES;
  const results=[],pausedTracks=new Set(),atmosphere=LibreDisplayRuntime.getModule('atmosphere');let baselineWorkload=null,baselineFestival=null;
  const resumeTracks=()=>{for(const a of pausedTracks)try{if(a.playState==='paused')a.play();}catch(_e){}pausedTracks.clear();};
  const pauseHiddenTracks=stage=>{
    const selectors={noAlerts:'#alert-belt',noAlertsCustom:'#alert-belt,#custom-block-layer',noDashboardUi:'#alert-belt',noCanvas:'.weather-fx-sparse-crystals,.weather-fx-pi-sprite-layer',noWildlife:'.weather-fx-bird,.weather-fx-owl',noDog:'.weather-fx-dog-v2',noIllustration:'.at-frame',noHoliday:'.holiday-overlay',noHolidayIllustration:'.festival :is(.fe-sky,.fe-ground,.fe-trim)',noHazard:'.weather-fx-hazard,.at-frame.at-warning',noOverlay:'#weather-effects-overlay',minimal:'#weather-effects-overlay,#app'};
    const selector=selectors[stage.key];if(!selector)return;
    for(const node of document.querySelectorAll(selector))for(const a of node.getAnimations?.({subtree:true})||[])try{if(a.playState==='running'&&!(typeof CSSAnimation==='function'&&a instanceof CSSAnimation)){a.pause();pausedTracks.add(a);}}catch(_e){}
  };
  const restoreVideos=()=>{for(const video of playingVideos){try{if(video.paused)video.play().catch(()=>{});}catch{}}};
  try{
    atmosphere?.setIllustrationBenchmark?.(true);
    root.classList.add('ld-performance-benchmark-active');DISPLAY_BENCHMARK_CLASSES.forEach(name=>root.classList.remove(name));layout?.setBuiltInLayoutAutoFitSuspended?.(false,{reschedule:false});await waitForBenchmarkFrameDelay(settleMs);await sampleDisplayFrameRate(warmupMs);await waitForBenchmarkFrameDelay(0);baselineWorkload=animationWorkloadSnapshot(true);baselineFestival=LibreDisplayRuntime.getModule('atmosphere')?.festivalTelemetry?.()||{};
    for(let index=0;index<stages.length;index++){
      const stage=stages[index];resumeTracks();pauseHiddenTracks(stage);DISPLAY_BENCHMARK_CLASSES.forEach(name=>root.classList.remove(name));restoreVideos();layout?.setBuiltInLayoutAutoFitSuspended?.(!!stage.pauseAutoFit,{reschedule:false});
      root.classList.toggle('ld-performance-benchmark-active',!stage.normal);atmosphere?.setIllustrationComparisonStage?.(stage.key);if(stage.className)root.classList.add(stage.className);if(stage.pauseVideo)for(const video of playingVideos){try{video.pause();}catch{}}
      options.onStage?.({index:index+1,total:stages.length,key:stage.key,label:stage.label});
      await waitForBenchmarkFrameDelay(settleMs);
      const workloadBefore=stage.normal?structuralAnimationWorkload(performance.now()):null,beforeModes=atmosphere?.illustrationModeSnapshot?.()||[],sampleStart=performance.now(),fitBefore=layoutAutoFitSnapshot(),sample=await sampleDisplayFrameRate(stage.normal?Math.max(stageDuration,Number(options.continuityDurationMs)||180000):['vectorArt','hybridArt'].includes(stage.key)?Math.max(stageDuration,6000):stageDuration,!!stage.normal);await waitForBenchmarkFrameDelay(0);const sampleEnd=performance.now(),fitAfter=layoutAutoFitSnapshot(),row={key:stage.key,label:stage.label,...sample,longTasks:longTaskWindow(sampleStart,sampleEnd),layoutAutoFit:layoutAutoFitDelta(fitBefore,fitAfter),illustrationModes:atmosphere?.illustrationModeSnapshot?.()||[]};if(stage.normal){row.workloadBefore=workloadBefore;row.workloadAfter=structuralAnimationWorkload(performance.now());}if(['hybridArt','vectorArt'].includes(stage.key))row.comparisonValid=validIllustrationComparison(beforeModes,row.illustrationModes,stage.key==='hybridArt'?'hybrid':'vector');results.push(row);
      options.onStage?.({index:index+1,total:stages.length,key:stage.key,label:stage.label,result:row});
    }
    const hybrid=results.find(row=>row.key==='hybridArt'),vector=results.find(row=>row.key==='vectorArt');if(hybrid&&vector&&(!hybrid.comparisonValid||!vector.comparisonValid||illustrationComparisonSignature(hybrid.illustrationModes)!==illustrationComparisonSignature(vector.illustrationModes)))hybrid.comparisonValid=vector.comparisonValid=false;
    const baseline=Number(results[0]?.fps)||0;for(const row of results)row.deltaFps=(Number(row.fps)||0)-baseline;
    return {startedAt,finishedAt:new Date().toISOString(),stageDurationMs:stageDuration,warmupMs,baselineFps:baseline,ceilingFps:Number(results.find(r=>r.key==='minimal')?.fps)||0,stages:results,diagnosis:diagnoseDisplayBenchmark(results),performance:animationPerformanceSnapshot(),workload:baselineWorkload||animationWorkloadSnapshot(true),atmosphereRenderer:LibreDisplayRuntime.getModule('atmosphere')?.illustrationTelemetry?.()||{},festivalRenderer:baselineFestival||{},animationCosts:animationCostSnapshot(),domWorkload:domWorkloadSnapshot(),graphics:browserGraphicsSnapshot(),layoutAutoFit:layoutAutoFitSnapshot(),integrationObservers:integrationObserverTelemetrySnapshot(),forecastRendering:forecastRenderTelemetrySnapshot(),
    alertMotion:LibreDisplayRuntime.getModule('weather')?.alertLoopState?.()||{},weatherCanvas:weatherCanvasTelemetrySnapshot(),clockRuntime:clockRuntimeTelemetrySnapshot()};
  }finally{
    layout?.setBuiltInLayoutAutoFitSuspended?.(false,{reschedule:false});DISPLAY_BENCHMARK_CLASSES.forEach(name=>root.classList.remove(name));for(const name of initialClasses)root.classList.add(name);if(!wasActive)root.classList.remove('ld-performance-benchmark-active');atmosphere?.setIllustrationBenchmark?.(false);resumeTracks();restoreVideos();displayBenchmarkRunning=false;animationWorkloadCache.sampledAt=0;resetAnimationGovernor();
  }
}
function forecastRenderTelemetrySnapshot(){try{return LibreDisplayRuntime.getModule('weather')?.forecastRenderSnapshot?.()||{};}catch{return {};}}
function backgroundRuntimeTelemetrySnapshot(){try{return LibreDisplayRuntime.getModule('backgrounds')?.backgroundRuntimeSnapshot?.()||{};}catch{return {};}}
function calendarRuntimeTelemetrySnapshot(){try{return LibreDisplayRuntime.getModule('calendar')?.calendarRuntimeSnapshot?.()||{};}catch{return {};}}
function recentLongTaskSnapshot(){const now=Math.max(0,Number(performance?.now?.())||0);return longTaskEntries.slice(-16).map(row=>({startTimeMs:Number(row.startTime.toFixed(1)),durationMs:Number(row.duration.toFixed(1)),ageMs:Math.max(0,Math.round(now-row.startTime-row.duration))}));}
function frontendPerformanceSnapshot(){
  const heap=performance?.memory?{
    usedBytes:Math.max(0,Number(performance.memory.usedJSHeapSize)||0),
    totalBytes:Math.max(0,Number(performance.memory.totalJSHeapSize)||0),
    limitBytes:Math.max(0,Number(performance.memory.jsHeapSizeLimit)||0)
  }:undefined;
  return {
    ...frontendCapabilities(),
    pixelLoad:frontendPixelLoad(),
    visualBudget:visualPerformanceBudget(),
    animation:animationPerformanceSnapshot(),
    frameContinuity:frameContinuitySnapshot(),
    animationWorkload:animationWorkloadSnapshot(),
    graphics:browserGraphicsSnapshot(),
    pageUptimeMs:Math.max(0,Math.round(Number(performance?.now?.())||0)),
    hidden:!!document.hidden,
    reducedMotion:document.documentElement.classList.contains('ld-reduce-motion'),
    activeIntervals:managedIntervals.size,
    activeExclusiveRuns:managedRuns.size,
    maintenanceTasks:managedIntervalSnapshot(),
    longTaskObserverActive,
    layoutAutoFit:layoutAutoFitSnapshot(),
    integrationObservers:integrationObserverTelemetrySnapshot(),
    forecastRendering:forecastRenderTelemetrySnapshot(),
    atmosphereRenderer:LibreDisplayRuntime.getModule('atmosphere')?.illustrationTelemetry?.()||{},festivalRenderer:LibreDisplayRuntime.getModule('atmosphere')?.festivalTelemetry?.()||{},
    weatherCanvas:weatherCanvasTelemetrySnapshot(),clockRuntime:clockRuntimeTelemetrySnapshot(),'dogRuntime':(()=>{try{return LibreDisplayRuntime.getModule('weatherScenery')?.dogRuntimeSnapshot?.()||null;}catch{return null;}})(),
    'backgroundRuntime':backgroundRuntimeTelemetrySnapshot(),
    'calendarRuntime':calendarRuntimeTelemetrySnapshot(),
    longTasks:{count:longTaskCount,totalMs:Math.round(longTaskTotalMs),maxMs:Math.round(longTaskMaxMs),recent:recentLongTaskSnapshot()},
    ...(heap?{heap}: {})
  };
}
function observeFrontendLongTasks(){
  if(typeof PerformanceObserver!=='function')return false;
  try{
    const observer=new PerformanceObserver(list=>{
      for(const entry of list.getEntries()){
        const duration=Math.max(0,Number(entry.duration)||0);
        longTaskCount++;longTaskTotalMs+=duration;longTaskMaxMs=Math.max(longTaskMaxMs,duration);longTaskEntries.push({startTime:Math.max(0,Number(entry.startTime)||0),duration});if(longTaskEntries.length>512)longTaskEntries=longTaskEntries.slice(-384);
      }
    });
    observer.observe({type:'longtask',buffered:true});
    longTaskObserverActive=true;
    return true;
  }catch{return false;}
}
applyFrontendPerformanceClass();
queueMicrotask(hydrateRuntimeHardware);
observeFrontendLongTasks();
observeLongAnimationFrames();
startAnimationGovernor();
LibreDisplayRuntime.exposeModule('performance',{hardwareTierFromModel,hydrateRuntimeHardware,serverHardwareSnapshot,physicalBenchmarkReady,frontendCapabilities,frontendPixelLoad,baseVisualPerformanceBudget,visualPerformanceBudget,animationPerformanceMode:currentAnimationPerformanceMode,animationModeProfile,animationPerformanceFrameMs,compositorMotionFrameMs,animationPerformanceSnapshot,frameContinuitySnapshot,weatherFieldWorkerSupported,openWeatherFieldWorker,recordFrameWork,recordRenderActivity,renderWorkTurn,reserveRenderWindow,browserGraphicsSnapshot,startAnimationGovernor,refreshAnimationPerformanceMode,effectiveVisualConfig,lightweightModeSummary,applyFrontendPerformanceClass,runExclusiveTask,startManagedInterval,stopManagedInterval,managedIntervalSnapshot,runWhenIdle,sampleDisplayFrameRate,displayBenchmarkStageCount,runDisplayPerformanceBenchmark,diagnoseDisplayBenchmark,frontendPerformanceSnapshot,animationWorkloadSnapshot,animationCostSnapshot,domWorkloadSnapshot,integrationObserverTelemetrySnapshot,weatherCanvasTelemetrySnapshot,clockRuntimeTelemetrySnapshot,observeFrontendLongTasks,recentLongTaskSnapshot,backgroundRuntimeTelemetrySnapshot,calendarRuntimeTelemetrySnapshot},{displayBenchmarkRunning:{configurable:true,get:()=>displayBenchmarkRunning}},{globals:false});
}
