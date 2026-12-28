function transparentBounds(data,width,height){
  let left=width,top=height,right=-1,bottom=-1;
  for(let y=0;y<height;y++){
    const row=y*width*4;let first=-1,last=-1;
    for(let x=0;x<width;x++)if(data[row+x*4+3]){first=x;break;}
    if(first<0)continue;
    for(let x=width-1;x>=first;x--)if(data[row+x*4+3]){last=x;break;}
    left=Math.min(left,first);right=Math.max(right,last);top=Math.min(top,y);bottom=y;
  }
  if(right<0)return {x:0,y:0,w:width,h:height};
  const x=Math.max(0,left-2),y=Math.max(0,top-2),w=Math.min(width,right+3)-x,h=Math.min(height,bottom+3)-y;
  return w*h<=width*height*.9?{x,y,w,h}:{x:0,y:0,w:width,h:height};
}
self.onmessage=async event=>{
  const {id,bitmap,width,height}=event.data||{};
  try{
    if(!bitmap||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>4096||height>4096||width*height>4194304||bitmap.width!==width||bitmap.height!==height)throw new Error('Invalid texture dimensions');
    const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true});
    if(!ctx)throw new Error('Texture canvas unavailable');
    ctx.drawImage(bitmap,0,0);
    let crop={x:0,y:0,w:width,h:height},encoded=canvas;
    if(width*height>=65536&&typeof ctx.getImageData==='function'){
      try{
        const bounds=transparentBounds(ctx.getImageData(0,0,width,height).data,width,height);
        if(bounds.w*bounds.h<width*height){
          const trimmed=new OffscreenCanvas(bounds.w,bounds.h),target=trimmed.getContext('2d',{alpha:true});
          if(target){target.drawImage(canvas,bounds.x,bounds.y,bounds.w,bounds.h,0,0,bounds.w,bounds.h);crop=bounds;encoded=trimmed;}
        }
      }catch(_error){}
    }
    const blob=await encoded.convertToBlob({type:'image/png'});
    self.postMessage({id,blob,crop});
  }catch(_error){self.postMessage({id,error:true});}
  finally{bitmap?.close?.();}
};
