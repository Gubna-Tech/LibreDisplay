self.onmessage=async event=>{
  const {id,bitmap,width,height}=event.data||{};
  try{
    if(!bitmap||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>4096||height>4096||width*height>4194304||bitmap.width!==width||bitmap.height!==height)throw new Error('Invalid texture dimensions');
    const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx)throw new Error('Texture canvas unavailable');
    ctx.drawImage(bitmap,0,0);
    const blob=await canvas.convertToBlob({type:'image/png'});
    self.postMessage({id,blob});
  }catch(_error){self.postMessage({id,error:true});}
  finally{bitmap?.close?.();}
};
