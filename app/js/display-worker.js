let calendarApi=null,workerClockTimer=0,clockSamples=[],clockPrevious=0;
function workerStamp(){return performance.timeOrigin+performance.now();}
function startWorkerClock(){
  if(workerClockTimer)return;clockSamples=[];clockPrevious=workerStamp();
  workerClockTimer=setInterval(()=>{const now=workerStamp();clockSamples.push({start:clockPrevious,end:now});clockPrevious=now;if(clockSamples.length>600)clockSamples.shift();},100);
}
function clockWindow(start,end){
  const rows=clockSamples.filter(row=>row.end>=start&&row.start<=end);
  const covered=rows.length>0&&rows[0].start<=start&&rows.at(-1).end>=end;
  const maxGapMs=rows.reduce((max,row)=>Math.max(max,row.end-row.start),0);
  return {samples:rows.length,covered,maxGapMs:Math.round(maxGapMs*10)/10,delayedSamples:rows.filter(row=>row.end-row.start>=180).length};
}
let weatherField=null,weatherFieldPainter=null,weatherFieldTick=0,weatherFieldTickKind='',surfaceVisibleState=false,weatherFieldLastFrame=0,weatherFieldNextFrame=0,weatherFieldLastReport=0,weatherFieldOrigin=0,weatherFieldGaps=0,weatherFieldMaxGap=0,weatherFieldVisibleMs=0,weatherFieldSkipped=0;
const WEATHER_FIELD_INTERVAL=1000/30;
function fieldDimensions(value){
  const {width,height,pixelWidth,pixelHeight,renderScale}=value;
  if(![width,height,pixelWidth,pixelHeight].every(n=>Number.isInteger(n)&&n>=1&&n<=16384)||pixelWidth*pixelHeight>16777216||!Number.isFinite(renderScale)||renderScale<=0||renderScale>4)throw new Error('Invalid weather field dimensions');
  return {width,height,pixelWidth,pixelHeight,renderScale};
}
function fieldParticles(value){
  if(!Array.isArray(value)||value.length>512)throw new Error('Invalid weather particle count');
  const kinds=new Set(['rain','snow','leaves','grass','petals','crystals','fireflies','birds','owls','cloud']);
  return value.map(p=>{if(!p||!kinds.has(p.kind)||![p.x,p.y,p.vx,p.vy,p.size,p.alpha,p.phase].every(Number.isFinite)||p.size<0||p.alpha<0||p.alpha>1.01)throw new Error('Invalid weather particle');if(p.kind==='cloud'){if(![p.width,p.height,p.variant].every(Number.isFinite)||p.width<=0||p.height<=0||!['soft','overcast','storm'].includes(p.cloudStyle))throw new Error('Invalid cloud particle');}else if(![p.angle,p.spin,p.depth].every(Number.isFinite))throw new Error('Invalid weather particle motion');return {...p};});
}
function fieldResize(value){
  const dimensions=fieldDimensions(value),s=weatherField;
  if(s.pixelWidth!==dimensions.pixelWidth||s.pixelHeight!==dimensions.pixelHeight){s.canvas.width=dimensions.pixelWidth;s.canvas.height=dimensions.pixelHeight;s.ctx.imageSmoothingEnabled=true;s.ctx.imageSmoothingQuality='high';}
  Object.assign(s,dimensions);
}
function fieldConfigure(value){
  const particles=fieldParticles(value),old=new Map();
  for(const p of weatherField.particles){if(!old.has(p.kind))old.set(p.kind,[]);old.get(p.kind).push(p);}
  const offsets=new Map();for(const p of particles){const index=offsets.get(p.kind)||0;offsets.set(p.kind,index+1);const prior=old.get(p.kind)?.[index];if(prior){p.x=prior.x;p.y=prior.y;if(Number.isFinite(prior.angle))p.angle=prior.angle;}}
  weatherField.particles=particles;
}
function fieldCancel(){
  if(weatherFieldTick){if(weatherFieldTickKind==='raf')cancelAnimationFrame(weatherFieldTick);else clearTimeout(weatherFieldTick);}
  weatherFieldTick=0;weatherFieldLastFrame=0;weatherFieldNextFrame=0;
}
function fieldReport(){
  if(!weatherField)return;const s=weatherField;self.postMessage({type:'surface-report',frames:s.frames,lastPaint:s.lastPaint,paintTimes:s.paintTimes.slice(0,s.paintCount),gaps80:weatherFieldGaps,maxGapMs:Math.round(weatherFieldMaxGap*10)/10,visibleMs:Math.round(weatherFieldVisibleMs),skippedCadence:weatherFieldSkipped});weatherFieldLastReport=performance.now();
}
function fieldSchedule(){
  if(weatherFieldTick||!surfaceVisibleState||!weatherField?.particles.length)return;
  if(typeof requestAnimationFrame==='function'&&typeof cancelAnimationFrame==='function'){weatherFieldTickKind='raf';weatherFieldTick=requestAnimationFrame(fieldPaint);}
  else{weatherFieldTickKind='timer';weatherFieldTick=setTimeout(()=>fieldPaint(performance.now()),weatherFieldNextFrame?Math.max(1,weatherFieldNextFrame-performance.now()):0);}
}
function fieldPaint(stamp){
  weatherFieldTick=0;if(!surfaceVisibleState||!weatherField?.particles.length)return;
  try{
    const elapsed=weatherFieldLastFrame?stamp-weatherFieldLastFrame:WEATHER_FIELD_INTERVAL;
    if(weatherFieldNextFrame&&stamp+2<weatherFieldNextFrame){weatherFieldSkipped++;fieldSchedule();return;}
    weatherFieldNextFrame=weatherFieldNextFrame?weatherFieldNextFrame+Math.max(1,Math.floor((stamp-weatherFieldNextFrame)/WEATHER_FIELD_INTERVAL)+1)*WEATHER_FIELD_INTERVAL:stamp+WEATHER_FIELD_INTERVAL;
    if(weatherFieldLastFrame){weatherFieldVisibleMs+=elapsed;if(elapsed>=80)weatherFieldGaps++;weatherFieldMaxGap=Math.max(weatherFieldMaxGap,elapsed);}
    const dt=Math.max(.008,Math.min(.05,elapsed/1000));weatherFieldLastFrame=stamp;
    weatherFieldPainter(weatherField,performance.timeOrigin+stamp-weatherFieldOrigin,dt);
    if(stamp-weatherFieldLastReport>=2000||weatherField.frames===1)fieldReport();fieldSchedule();
  }catch(error){fieldCancel();surfaceVisibleState=false;self.postMessage({type:'surface-error',error:String(error?.message||error).slice(0,100)});}
}
function fieldMessage(data){
  try{
    switch(data.type){
    case 'surface-init':{
      if(weatherField)throw new Error('Weather field already initialized');
      if(!globalThis.LibreDisplayRuntime)importScripts('/js/runtime.js?v=1.17.0');
      LibreDisplayRuntime.exposeModule('performance',{},{},{globals:false});
      importScripts('/js/modules/weather.js?v=1.17.0');weatherFieldPainter=LibreDisplayRuntime.getModule('weatherCanvas').paintWeatherField;
      const canvas=data.canvas,ctx=canvas?.getContext('2d',{alpha:true,desynchronized:true});if(!ctx)throw new Error('Worker canvas unavailable');
      weatherField={canvas,ctx,particles:[],frames:0,lastPaint:0,paintTimes:new Array(120),paintCount:0,paintIndex:0};weatherFieldOrigin=Number.isFinite(data.origin)?data.origin:performance.timeOrigin;
      fieldResize(data);fieldConfigure(data.particles);surfaceVisibleState=!!data.visible;fieldReport();fieldSchedule();break;
    }
    case 'surface-config':if(weatherField){fieldConfigure(data.particles);if(!weatherField.particles.length)fieldCancel();else fieldSchedule();}break;
    case 'surface-resize':if(weatherField){fieldResize(data);fieldSchedule();}break;
    case 'surface-visible':if(weatherField){surfaceVisibleState=!!data.visible;if(!surfaceVisibleState)fieldCancel();else fieldSchedule();fieldReport();}break;
    case 'surface-ping':if(weatherField){if(surfaceVisibleState&&weatherField.particles.length&&Date.now()-weatherField.lastPaint>6000)throw new Error('Worker frame presentation stopped');fieldReport();}break;
    }
  }catch(error){fieldCancel();surfaceVisibleState=false;self.postMessage({type:'surface-error',error:String(error?.message||error).slice(0,100)});}
}
self.onmessage=event=>{
  const {type,id,text,start,end,calIdx}=event.data||{};if(typeof type==='string'&&type.startsWith('surface-')){fieldMessage(event.data);return;}
  if(type==='clock-start'){startWorkerClock();return;}
  if(type==='clock-stop'){clearInterval(workerClockTimer);workerClockTimer=0;clockSamples=[];return;}
  if(type==='clock-window'){
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end-start>60000)return;
    const reply=()=>self.postMessage({type,id,...clockWindow(start,end)});
    if(clockPrevious<end&&workerClockTimer)setTimeout(reply,120);else reply();return;
  }
  if(type!=='calendar'||!Number.isSafeInteger(id))return;
  try{
    if(typeof text!=='string'||!Number.isFinite(start)||!Number.isFinite(end)||!Number.isInteger(calIdx)||end<start)throw new Error('Invalid calendar request');
    if(!calendarApi){importScripts('/js/runtime.js?v=1.17.0','/js/modules/calendar.js?v=1.17.0');calendarApi=LibreDisplayRuntime.getModule('calendar');}
    const parsedAt=performance.now(),parsed=calendarApi.parseICS(text),parseMs=performance.now()-parsedAt,expandedAt=performance.now(),expanded=calendarApi.expandCalendarFeed(parsed,new Date(start),new Date(end),calIdx);
    self.postMessage({type,id,expanded,parseMs,expandMs:performance.now()-expandedAt});
  }catch(error){self.postMessage({type,id,error:String(error?.message||error).slice(0,240)});}
};
