import React,{useEffect,useRef,useState} from 'react';
import{createRoot}from'react-dom/client';
import{FFmpeg}from'@ffmpeg/ffmpeg';
import{fetchFile,toBlobURL}from'@ffmpeg/util';
import JSZip from'jszip';
import{AudioLines,Check,ChevronRight,Download,Film,Link2,LoaderCircle,Music2,PackagePlus,Plus,Share2,ShieldCheck,Sparkles,Trash2,Upload,Volume2,X}from'lucide-react';
import'./styles.css';

const CORE='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';
const DB_NAME='sticker-audio-studio',STORE='stickers';
const mediaKind=f=>{const ext=(f?.name||'').split('.').pop().toLowerCase();if(f?.type?.startsWith('video/')||['mp4','mov','m4v','webm','mkv','3gp','avi'].includes(ext))return'video';if(f?.type?.startsWith('image/')||['jpg','jpeg','png','webp','gif','bmp'].includes(ext))return'image';return'unknown';};
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function dbAll(){const db=await openDB();return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error);});}
async function dbPut(value){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
async function dbDelete(id){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
const makeId=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
const ascii=(bytes,start=0,length=4)=>String.fromCharCode(...Array.from(bytes.slice(start,start+length)));
function App(){
 const[video,setVideo]=useState(null),[batchVideos,setBatchVideos]=useState([]),[retryQueue,setRetryQueue]=useState([]),[cropZoom,setCropZoom]=useState(1),[cropX,setCropX]=useState(50),[cropY,setCropY]=useState(50),[audio,setAudio]=useState(null),[videoUrl,setVideoUrl]=useState(''),[audioUrl,setAudioUrl]=useState(''),[tiktok,setTiktok]=useState(''),[embedUrl,setEmbedUrl]=useState(''),[duration,setDuration]=useState(5),[start,setStart]=useState(0),[audioStart,setAudioStart]=useState(0),[videoDuration,setVideoDuration]=useState(30),[audioDuration,setAudioDuration]=useState(30),[loading,setLoading]=useState(false),[progress,setProgress]=useState(0),[status,setStatus]=useState(''),[error,setError]=useState(''),[stickerName,setStickerName]=useState('Mi sticker'),[stickers,setStickers]=useState([]),[packName,setPackName]=useState('Mis stickers con sonido'),[packBusy,setPackBusy]=useState(false),[packStatus,setPackStatus]=useState(''),[pendingPackage,setPendingPackage]=useState(null);
 const ffmpegRef=useRef(null),videoInput=useRef(null),audioInput=useRef(null),ffmpegLog=useRef(''),batchInput=useRef(null);
 useEffect(()=>{dbAll().then(rows=>setStickers(rows.map(x=>({...x,imageUrl:URL.createObjectURL(x.imageBlob)})))).catch(e=>setError('No se pudo abrir la colección local: '+e.message));},[]);
 useEffect(()=>{return()=>[videoUrl,audioUrl].forEach(u=>u&&URL.revokeObjectURL(u));},[videoUrl,audioUrl]);
 const chooseVideo=f=>{if(!f)return;if(mediaKind(f)!=='video')return setError('Para que todos los stickers sean animados, importa un video.');setVideo(f);setVideoUrl(URL.createObjectURL(f));setStart(0);setVideoDuration(30);setCropZoom(1);setCropX(50);setCropY(50);if(videoInput.current)videoInput.current.value='';setError('');setStatus('');};
 const chooseBatchVideos=files=>{const incoming=Array.from(files||[]).filter(f=>mediaKind(f)==='video');const capacity=Math.max(0,10-(video?1:0)-batchVideos.length);const accepted=incoming.slice(0,capacity);setBatchVideos(prev=>[...prev,...accepted.map(file=>({id:makeId(),file,url:URL.createObjectURL(file),duration:Number(duration),start:0,videoDuration:30,cropZoom:1,cropX:50,cropY:50}))]);if(incoming.length>capacity)setError('El máximo es de 10 stickers por lote. Se añadieron '+accepted.length+' video(s).');else setError('');if(batchInput.current)batchInput.current.value='';};
 const updateBatchVideo=(id,changes)=>setBatchVideos(prev=>prev.map(item=>item.id===id?{...item,...changes}:item));
 const clearBatchVideos=()=>{batchVideos.forEach(item=>URL.revokeObjectURL(item.url));setBatchVideos([]);if(batchInput.current)batchInput.current.value='';};
 const chooseAudio=f=>{if(!f)return;if(!f.type.startsWith('audio/'))return setError('Selecciona un archivo de audio.');setAudio(f);setAudioUrl(URL.createObjectURL(f));setAudioStart(0);setAudioDuration(30);if(audioInput.current)audioInput.current.value='';setError('');};
 const previewTikTok=async()=>{try{const raw=tiktok.trim();if(!raw)throw new Error('Pega un enlace de TikTok.');const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);if(!/(^|\.)tiktok\.com$/i.test(u.hostname))throw new Error('El enlace no pertenece a TikTok.');let id=u.pathname.match(/\/video\/(\d+)/)?.[1];if(!id){setStatus('Resolviendo enlace público de TikTok…');const response=await fetch('https://www.tiktok.com/oembed?url='+encodeURIComponent(u.href));if(!response.ok)throw new Error('TikTok no pudo resolver este enlace.');const data=await response.json();id=String(data.html||'').match(/video\/(\d+)/)?.[1]||String(data.embed_product_id||'').match(/(\d+)/)?.[1];}if(!id)throw new Error('No se encontró un video público.');setEmbedUrl('https://www.tiktok.com/embed/v2/'+id);setError('');setStatus('');}catch(e){setStatus('');setError((e.message||'No se pudo abrir el enlace.')+' La vista previa no descarga el video; importa el archivo de video guardado en tu dispositivo.');}};
 const load=async()=>{if(ffmpegRef.current)return ffmpegRef.current;const f=new FFmpeg();f.on('log',({message})=>{ffmpegLog.current=(ffmpegLog.current+'\n'+message).slice(-1800);});f.on('progress',({progress:p})=>{setProgress(Math.max(15,Math.min(92,15+Math.round(p*75))));});setStatus('Preparando motor multimedia…');await f.load({coreURL:await toBlobURL(CORE+'/ffmpeg-core.js','text/javascript'),wasmURL:await toBlobURL(CORE+'/ffmpeg-core.wasm','application/wasm')});ffmpegRef.current=f;return f;};
 const createOneSticker=async(video,index,total,clipSettings={})=>{
  const clipDuration=Number(clipSettings.duration??duration),clipStart=Number(clipSettings.start??start),zoom=Math.max(1,Math.min(3,Number(clipSettings.cropZoom??1))),panX=Math.max(0,Math.min(100,Number(clipSettings.cropX??50))),panY=Math.max(0,Math.min(100,Number(clipSettings.cropY??50)));
  setProgress(2);setError('');setStatus('Preparando sticker '+(index+1)+' de '+total+'…');
  const id=makeId(),iv='source-'+id+'.'+(video.name.split('.').pop()||'mp4'),ia=audio?'sound-source-'+id+'.'+(audio.name.split('.').pop()||'mp3'):null,webp='sticker-'+id+'.webp',tray='tray-'+id+'.png';
  let sound='sound-'+id+'.opus',soundFormat='opus';
  let f=null,code=0;
  try{
   ffmpegLog.current='';
   f=await load();for(const n of [iv,ia,webp,sound,'sound-'+id+'.opus','sound-'+id+'.m4a',tray].filter(Boolean)){try{await f.deleteFile(n)}catch{}}
   await f.writeFile(iv,await fetchFile(video));if(audio)await f.writeFile(ia,await fetchFile(audio));
   setProgress(18);setStatus('Codificando WebP y ajustando automáticamente la duración al límite de 500 KB…');
   const profiles=[{fps:12,q:48},{fps:10,q:38},{fps:8,q:30},{fps:8,q:24},{fps:6,q:20}];
   const sizeLimit=500*1024;
   let finalDuration=clipDuration,image=null,fit=false,candidate=clipDuration;
   for(let attempt=0;attempt<profiles.length;attempt++){
    const profile=profiles[attempt];
    try{await f.deleteFile(webp)}catch{}
    setStatus('Optimizando sticker '+(index+1)+' de '+total+' · intento '+(attempt+1)+'/'+profiles.length+'…');
    const videoArgs=['-ss',String(clipStart),'-t',String(candidate),'-i',iv];
    code=await f.exec([...videoArgs,'-vf',`scale=${Math.round(512*zoom)}:${Math.round(512*zoom)}:force_original_aspect_ratio=increase,crop=512:512:(in_w-512)*${panX/100}:(in_h-512)*${panY/100},fps=${profile.fps},format=yuva420p`,'-an','-c:v','libwebp','-lossless','0','-q:v',String(profile.q),'-compression_level','3','-loop','0','-t',String(candidate),'-y',webp]);
    if(code!==0)throw new Error('No se pudo codificar la animación WebP.');
    image=await f.readFile(webp);
    if(image.length<=sizeLimit){finalDuration=Number(candidate.toFixed(2));fit=true;break;}
    const ratio=Math.sqrt(sizeLimit/image.length)*0.88;
    candidate=Number(Math.max(1,Math.min(candidate-0.25,candidate*ratio)).toFixed(2));
   }
   if(!fit)throw new Error('No se pudo ajustar la animación al límite de 500 KB ni reduciendo automáticamente la duración hasta 1 segundo. Prueba con un video de menor complejidad visual.');
   const videoArgs=['-ss',String(clipStart),'-t',String(finalDuration),'-i',iv];
   if(finalDuration<clipDuration){setStatus('Sticker '+(index+1)+': duración ajustada automáticamente a '+finalDuration.toFixed(1)+' s para respetar el límite de 500 KB.');}
   setProgress(55);setStatus('Generando audio Opus optimizado…');
   const audioInputArgs=audio?['-ss',String(audioStart),'-t',String(finalDuration),'-i',ia]:[];
   const map=audio?['-map','1:a:0']:['-map','0:a:0'];
   const inputs=audio?[...videoArgs,...audioInputArgs]:videoArgs;
   const audioBase=[...inputs,...map,'-vn','-t',String(finalDuration),'-ac','1','-ar','48000','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-map_metadata','-1'];
   code=await f.exec([...audioBase,'-c:a','libopus','-b:a','32k','-vbr','on','-compression_level','10','-y',sound]);
   if(code!==0){
    try{await f.deleteFile(sound)}catch{}
    sound='sound-'+id+'.m4a';soundFormat='m4a';
    setStatus('Este motor no dispone de codificación Opus. Generando M4A AAC compatible…');
    code=await f.exec([...audioBase,'-c:a','aac','-b:a','64k','-use_editlist','0','-y',sound]);
   }
   if(code!==0)throw new Error('No se pudo codificar el audio. Comprueba que el video tenga sonido o selecciona una pista externa.');
   const soundData=await f.readFile(sound);
   if(!soundData?.length||soundData.length>1000000)throw new Error('El audio generado supera 1 MB o está vacío.');
   if(soundFormat==='opus'&&ascii(soundData)!=='OggS')throw new Error('El codificador Opus no generó un contenedor Ogg válido.');
   if(soundFormat==='m4a'&&ascii(soundData,4,4)!=='ftyp')throw new Error('El codificador AAC no generó un contenedor MP4/M4A válido.');
   setProgress(82);setStatus('Creando icono de portada y validando…');
   code=await f.exec(['-ss',String(clipStart),'-i',iv,'-frames:v','1','-vf',`scale=${Math.round(96*zoom)}:${Math.round(96*zoom)}:force_original_aspect_ratio=increase,crop=96:96:(in_w-96)*${panX/100}:(in_h-96)*${panY/100}`,'-y',tray]);
   if(code!==0)throw new Error('No se pudo crear la portada del paquete.');
   const trayData=await f.readFile(tray);if(trayData.length>50*1024)throw new Error('La portada supera el límite de 50 KB.');
   const record={id,name:(stickerName.trim().slice(0,48)||'Sticker')+(total>1?' '+(index+1):''),imageBlob:new Blob([image],{type:'image/webp'}),soundBlob:new Blob([soundData],{type:soundFormat==='opus'?'audio/ogg':'audio/mp4'}),soundFormat,trayBlob:new Blob([trayData],{type:'image/png'}),duration:Number(finalDuration),createdAt:Date.now()};
   await dbPut(record);setStickers(prev=>[...prev,{...record,imageUrl:URL.createObjectURL(record.imageBlob)}]);setProgress(100);setStatus('Sticker animado con sonido guardado en tu colección.');
  }catch(e){console.error(e,ffmpegLog.current);throw new Error('Sticker '+(index+1)+': '+(e?.message||String(e)).slice(0,300));}
  finally{
   if(f){
    for(const n of [iv,ia,webp,sound,'sound-'+id+'.opus','sound-'+id+'.m4a',tray].filter(Boolean)){try{await f.deleteFile(n)}catch{}}
    // Mantener el worker durante el lote evita descargar y cargar FFmpeg para cada sticker.
   
   }
  }
 };
 const createSticker=async()=>{
  const initialQueue=retryQueue.length?retryQueue:[...(video?[{file:video,settings:{duration,start,cropZoom,cropX,cropY},sourceId:'primary',primary:true}]:[]),...batchVideos.map(item=>({file:item.file,settings:{duration:item.duration,start:item.start,cropZoom:item.cropZoom,cropX:item.cropX,cropY:item.cropY},sourceId:item.id}))].slice(0,10);
  if(!initialQueue.length)return setError('Selecciona al menos un video.');
  const queue=initialQueue;
  setLoading(true);setProgress(0);setError('');setStatus((retryQueue.length?'Reintentando ':'Iniciando creación de ')+queue.length+' stickers…');
  const failures=[],successful=[];
  try{
   for(let i=0;i<queue.length;i++){
    const item=queue[i];
    try{
     try{await createOneSticker(item.file,i,queue.length,item.settings);}
     catch(firstError){
      const reason=String(firstError?.message||firstError);
      const canRetry=/File could not be read|Code=-1|memory|worker|terminated|fetch failed|network/i.test(reason);
      if(!canRetry)throw firstError;
      if(ffmpegRef.current){try{ffmpegRef.current.terminate()}catch{}ffmpegRef.current=null;}
      setStatus('Recuperando el motor multimedia para reintentar '+item.file.name+'…');
      await new Promise(resolve=>setTimeout(resolve,250));
      await createOneSticker(item.file,i,queue.length,item.settings);
     }
     successful.push(item);setProgress(Math.round(((i+1)/queue.length)*100));setStatus('Sticker '+(i+1)+' de '+queue.length+' creado.');
    }catch(e){failures.push({...item,message:e.message||String(e)});}
    // Reiniciar FFmpeg periódicamente para liberar memoria y archivos temporales.
    if((i+1)%3===0&&ffmpegRef.current){try{ffmpegRef.current.terminate()}catch{}ffmpegRef.current=null;}
   }
  }finally{
   if(ffmpegRef.current){try{ffmpegRef.current.terminate()}catch{}ffmpegRef.current=null;}
   setLoading(false);
  }
  const failedItems=failures.map(({message,...item})=>item);
  setRetryQueue(failedItems);
  const successfulBatchIds=new Set(successful.filter(item=>!item.primary).map(item=>item.sourceId));
  if(successfulBatchIds.size){
   setBatchVideos(prev=>{prev.filter(item=>successfulBatchIds.has(item.id)).forEach(item=>URL.revokeObjectURL(item.url));return prev.filter(item=>!successfulBatchIds.has(item.id));});
  }
  if(successful.some(item=>item.primary)){
   setVideo(null);if(videoUrl)URL.revokeObjectURL(videoUrl);setVideoUrl('');
  }
  if(failures.length){
   setError('Se crearon '+successful.length+' de '+queue.length+'. Quedaron '+failures.length+' pendiente(s); puedes reintentar solo esos videos. '+failures.map(item=>item.message).join(' | '));setStatus('');
  }else setStatus('Se crearon y guardaron '+successful.length+' stickers en tu colección.');
 };
ngth+' stickers en tu colección.');
 };
 const removeSticker=async id=>{const found=stickers.find(x=>x.id===id);if(found?.imageUrl)URL.revokeObjectURL(found.imageUrl);await dbDelete(id);setStickers(s=>s.filter(x=>x.id!==id));setPackStatus('Sticker eliminado de la colección.');};
 const downloadPendingPackage=()=>{
  if(!pendingPackage?.blob)return;
  const url=URL.createObjectURL(pendingPackage.blob),a=document.createElement('a');
  a.href=url;a.download=pendingPackage.name;a.style.display='none';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  setPackStatus('Descarga solicitada. Busca el ZIP en Descargas; después ábrelo o compártelo con Sticker Audio Studio para importarlo.');
 };
 const createPackage=async()=>{
  if(stickers.length<3)return setPackStatus('Necesitas al menos 3 stickers animados con sonido.');
  if(stickers.length>30)return setPackStatus('Un paquete admite un máximo de 30 stickers. Divide la colección en varios paquetes.');
  setPackBusy(true);setPackStatus('Preparando paquete compatible…');
  try{
   const zip=new JSZip(),entries=[];
   for(let i=0;i<stickers.length;i++){const s=stickers[i],imageName='sticker_'+(i+1)+'.webp',soundFormat=s.soundFormat==='opus'?'opus':'m4a',soundName='sound_'+(i+1)+'.'+soundFormat;if(s.imageBlob.size>500*1024||s.soundBlob.size>1000000)throw new Error('El sticker '+s.name+' supera los límites de WhatsApp.');const signature= new Uint8Array(await s.soundBlob.slice(0,12).arrayBuffer());if(soundFormat==='opus'&&ascii(signature)!=='OggS')throw new Error('El audio Opus de '+s.name+' no contiene una cabecera Ogg válida.');if(soundFormat==='m4a'&&ascii(signature,4,4)!=='ftyp')throw new Error('El audio M4A de '+s.name+' no contiene una cabecera MP4 válida.');zip.file(imageName,s.imageBlob);zip.file(soundName,s.soundBlob);entries.push({image_file:imageName,emojis:['✨'],accessibility_text:s.name.slice(0,255),sound_file:soundName});}
   zip.file('tray.png',stickers[0].trayBlob);
   const manifest={sticker_packs:[{identifier:'sax_'+Date.now().toString(36),name:packName.trim().slice(0,128)||'Mis stickers',publisher:'Sticker Audio Studio',tray_image_file:'tray.png',image_data_version:String(Date.now()),animated_sticker_pack:true,stickers:entries}]};
   zip.file('contents.json',JSON.stringify(manifest,null,2));
   const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});
   if(window.AndroidStickerStudio&&blob.size>20*1024*1024)throw new Error('El paquete supera 20 MB. Reduce el número de stickers o la duración del audio y vuelve a prepararlo.');
   const file=new File([blob],(packName.trim().replace(/[^a-z0-9_-]/gi,'_')||'stickers')+'.zip',{type:'application/zip'});
   setPendingPackage({blob,name:file.name});
   if(window.AndroidStickerStudio?.importZipBase64){
    setPackStatus('Transfiriendo el paquete a la aplicación Android…');
    const encoded=await new Promise((resolve,reject)=>{
     const reader=new FileReader();
     reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');
     reader.onerror=()=>reject(new Error('No se pudo preparar el archivo para la aplicación.'));
     reader.readAsDataURL(blob);
    });
    const nativeResult=window.AndroidStickerStudio.importZipBase64(file.name,encoded);
    if(nativeResult==='OK'){
     setPendingPackage(null);
     setPackStatus('Paquete importado. La app abrió Mis paquetes automáticamente; pulsa Agregar paquete a WhatsApp.');
    }else{
     setPendingPackage(null);
     setPackStatus('La aplicación rechazó el paquete: '+String(nativeResult||'error de importación')+'. Revisa que contenga entre 3 y 30 stickers válidos y respete los límites de tamaño.');
    }
    return;
   }
   if(navigator.share&&navigator.canShare?.({files:[file]})){
    try{
     await navigator.share({title:packName,text:'Paquete de stickers animados con sonido para Sticker Audio Studio',files:[file]});
     setPendingPackage(null);setPackStatus('Paquete compartido. Elige Sticker Audio Studio en el menú de Android para importarlo y agregarlo a WhatsApp.');
    }catch(shareError){
     if(shareError?.name==='AbortError'){setPackStatus('Compartir cancelado. El ZIP está preparado; puedes descargarlo con el botón de abajo.');}
     else if(shareError?.name==='NotAllowedError'||shareError?.name==='SecurityError'||/permission denied|not allowed|user activation/i.test(shareError?.message||'')){
      setPackStatus('Android bloqueó el menú de compartir. El paquete está preparado; pulsa Descargar ZIP y luego ábrelo desde Descargas con Sticker Audio Studio.');
     }else throw shareError;
    }
   }else{
    setPackStatus('Tu navegador no permite compartir archivos directamente. Pulsa Descargar ZIP y después ábrelo desde Descargas con Sticker Audio Studio.');
   }
  }catch(e){if(e?.name==='AbortError')setPackStatus('Compartir cancelado.');else setPackStatus('No se pudo preparar el paquete: '+(e?.message||String(e)));}
  finally{setPackBusy(false);}
 };
 return <main className="shell"><header><a className="brand"><i><AudioLines/></i><span>STICKER <b>AUDIO</b><small>STUDIO</small></span></a><em>BETA</em></header>
 <section className="hero"><label><Sparkles size={14}/> CREADOR DE STICKERS ANIMADOS CON AUDIO</label><h1>Tu momento favorito.<br/><strong>Con su propio sonido.</strong></h1><p>Crea cada sticker por separado, guárdalo en tu colección y reúne de 3 a 30 para agregar un paquete a WhatsApp.</p><div className="trust"><span><ShieldCheck/> Procesamiento en tu navegador</span><span><Film/> WebP animado</span><span><Volume2/> Audio individual</span></div></section>
 <section className="work">
 <Step n="01" title="Importa un video" desc="Cada sticker debe tener animación. El enlace de TikTok permite vista previa; para editar, importa el video guardado en tu dispositivo."/>
 <div className="grid"><button className="pick" onClick={()=>videoInput.current.click()}><i><Film/></i><b>{video?.name||'Video para animar'}</b><small>{video?'Toca para cambiar':'MP4, MOV, WebM'}</small><span><Upload/> Seleccionar video</span></button><input ref={videoInput} hidden type="file" accept="video/*" onChange={e=>chooseVideo(e.target.files?.[0])}/><button className="audio-pick" onClick={()=>batchInput.current.click()}><i><Plus/></i><span><b>Añadir videos al lote</b><small>{(video?1:0)+batchVideos.length} / 10 stickers seleccionados · puedes editar cada video</small></span><Upload/></button><input ref={batchInput} hidden type="file" accept="video/*" multiple onChange={e=>chooseBatchVideos(e.target.files)}/>{batchVideos.map((item,index)=><div className="preview" key={item.id}><div className="row"><b><Check/> Video adicional {index+1}</b><button className="remove" onClick={()=>{URL.revokeObjectURL(item.url);setBatchVideos(prev=>prev.filter(x=>x.id!==item.id));}}>Quitar</button></div><b>{item.file.name}</b><video src={item.url} controls playsInline onLoadedMetadata={e=>{const d=Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:30;updateBatchVideo(item.id,{videoDuration:Math.max(1,d),start:Math.min(item.start,Math.max(0,d-0.1))});}}/><Range label="Duración de este sticker" value={item.duration} min="1" max="10" step=".5" onChange={v=>updateBatchVideo(item.id,{duration:v})} suffix="s"/><CropEditor videoUrl={item.url} zoom={item.cropZoom} x={item.cropX} y={item.cropY} onChange={changes=>updateBatchVideo(item.id,changes)}/><Range label="Inicio de este video" value={Math.min(item.start,Math.max(0,item.videoDuration-0.1))} min="0" max={Math.max(0,item.videoDuration-0.1)} step=".1" onChange={v=>updateBatchVideo(item.id,{start:v})} suffix="s"/></div>)}<div className="pick"><i><Link2/></i><b>Vista previa de TikTok</b><small>Enlaces completos y cortos públicos.</small><div className="url"><input value={tiktok} onChange={e=>setTiktok(e.target.value)} placeholder="https://vm.tiktok.com/..."/><button onClick={previewTikTok}><ChevronRight/></button></div></div></div>
 {embedUrl&&<div className="embed"><div>Vista previa de TikTok <button onClick={()=>setEmbedUrl('')}><X/></button></div><iframe src={embedUrl} title="Vista previa TikTok" allow="encrypted-media; fullscreen"/><p>La vista previa no descarga el video. Guarda el video con las opciones disponibles en TikTok e impórtalo arriba.</p></div>}
 {video&&<div className="preview"><div className="row"><b><Check/> Video seleccionado</b><button className="remove" onClick={()=>{setVideo(null);setVideoUrl('');}}>Quitar</button></div><video src={videoUrl} controls playsInline onLoadedMetadata={e=>{const d=Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:30;setVideoDuration(Math.max(1,d));setStart(v=>Math.min(v,Math.max(0,d-0.5)));}}/><Range label="Duración de la animación" value={duration} min="1" max="10" step=".5" onChange={setDuration} suffix="s"/><CropEditor videoUrl={videoUrl} zoom={cropZoom} x={cropX} y={cropY} onChange={changes=>{if('cropZoom'in changes)setCropZoom(changes.cropZoom);if('cropX'in changes)setCropX(changes.cropX);if('cropY'in changes)setCropY(changes.cropY);}}/><Range label="Inicio del video" value={Math.min(start,Math.max(0,videoDuration-0.1))} min="0" max={Math.max(0,videoDuration-0.1)} step=".1" onChange={setStart} suffix="s"/></div>}
 <Step n="02" title="Asocia el audio" desc="Puedes usar el sonido original del video o seleccionar una pista para este sticker."/>
 <button className="audio-pick" onClick={()=>audioInput.current.click()}><i><Music2/></i><span><b>{audio?.name||'Usar audio original del video'}</b><small>{audio?'Audio externo seleccionado · toca para cambiar':'Opcional: sustituye el audio del video por otra pista'}</small></span><Upload/></button><input ref={audioInput} hidden type="file" accept="audio/*" onChange={e=>chooseAudio(e.target.files?.[0])}/>
 {audio&&<div className="preview"><div className="row"><b><Volume2/> Audio seleccionado</b><button className="remove" onClick={()=>{setAudio(null);setAudioUrl('');}}>Usar audio del video</button></div><audio src={audioUrl} controls onLoadedMetadata={e=>{const d=Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:30;setAudioDuration(Math.max(1,d));setAudioStart(v=>Math.min(v,Math.max(0,d-0.1)));}}/><Range label="Inicio del audio" value={Math.min(audioStart,Math.max(0,audioDuration-0.1))} min="0" max={Math.max(0,audioDuration-0.1)} step=".1" onChange={setAudioStart} suffix="s"/></div>}
 <div className="native-note"><b>Edición individual de videos adicionales</b><p>Cada video adicional tiene su propia duración y punto de inicio. El sistema ajusta automáticamente la duración de cada sticker si necesita cumplir el límite de 500 KB.</p></div>
 <Step n="03" title="Guarda un sticker individual" desc="Se generan dos archivos compatibles: animación WebP y sonido Opus optimizado (M4A AAC automático como alternativa). No se crea un MP4 final."/>
 <div className="export"><label className="field-label">Nombre del sticker</label><input className="text-field" value={stickerName} onChange={e=>setStickerName(e.target.value)} maxLength="60" placeholder="Ej. Risa con sonido"/><div className="native-note"><b>Validación automática</b><p>WebP animado 512 × 512, máximo 500 KB y hasta 10 segundos. Audio Opus/Ogg recomendado (M4A AAC como alternativa), máximo 1 MB y hasta 10 segundos. Se guarda localmente en este navegador.</p></div>
 <button className="create-button" disabled={loading||(!retryQueue.length&&!video&&!batchVideos.length)} onClick={createSticker}>{loading?<><LoaderCircle className="spin"/> Procesando stickers…</>:retryQueue.length?<><LoaderCircle/> Reintentar {retryQueue.length} sticker(s) pendientes</>:<><Plus/> Crear {Math.min(10,(video?1:0)+batchVideos.length)} sticker(s) en lote</>}</button>
 {loading&&<div className="progress-wrap"><div className="progress-track"><span style={{width:progress+'%'}}/></div><small>{status} · {progress}%</small></div>}{error&&<p className="error">{error}</p>}{!loading&&status&&<p className="success"><Check/> {status}</p>}</div>
 <Step n="04" title="Tu colección" desc="Cada sticker se conserva por separado en este dispositivo."/>
 <div className="collection-head"><b>{stickers.length} / 30 stickers</b><small>Se necesitan 3 para importar un paquete.</small></div>
 {stickers.length===0?<div className="empty-collection">Todavía no hay stickers guardados. Crea el primero arriba.</div>:<div className="sticker-grid">{stickers.map((s,i)=><article className="sticker-card" key={s.id}><img src={s.imageUrl} alt={s.name}/><b>{s.name}</b><small><Volume2/> Audio asociado · {(s.imageBlob.size/1024).toFixed(0)} KB WebP</small><button onClick={()=>removeSticker(s.id)}><Trash2/> Eliminar</button></article>)}</div>}
 <Step n="05" title="Crea tu paquete para WhatsApp" desc="Todos los elementos serán stickers animados y cada uno llevará su propio audio."/>
 <div className="export"><label className="field-label">Nombre del paquete</label><input className="text-field" value={packName} onChange={e=>setPackName(e.target.value)} maxLength="128"/><div className="native-note"><b>{stickers.length<3?'Faltan '+(3-stickers.length)+' stickers':'Paquete listo para preparar'}</b><p>WhatsApp exige de 3 a 30 stickers animados por paquete. En Android, el paquete se envía directamente a Sticker Audio Studio y se abre Mis paquetes para agregarlo a WhatsApp.</p></div><button className="create-button" disabled={packBusy||stickers.length<3||stickers.length>30} onClick={createPackage}>{packBusy?<><LoaderCircle className="spin"/> Preparando paquete…</>:<><PackagePlus/> Enviar paquete a Sticker Audio Studio</>}</button>{packStatus&&<p className="success"><Check/> {packStatus}</p>}{pendingPackage&&<button className="audio-pick" onClick={downloadPendingPackage}><i><Download/></i><span><b>Descargar paquete ZIP</b><small>Descarga manual iniciada por ti para evitar el bloqueo de Android.</small></span><Download/></button>}{window.AndroidStickerStudio?.openZipPicker&&<button className="audio-pick" onClick={()=>window.AndroidStickerStudio.openZipPicker()}><i><PackagePlus/></i><span><b>Importar ZIP desde el dispositivo</b><small>Selecciona un paquete descargado usando el selector seguro de Android.</small></span><Upload/></button>}</div>
 </section><footer><b><AudioLines/> Sticker Audio Studio</b><p>Los videos, sonidos y stickers se procesan y guardan localmente en tu navegador.</p><small>Proyecto independiente, no afiliado a WhatsApp, Meta ni TikTok.</small></footer></main>;
}
function Step({n,title,desc}){return <div className="step"><span>{n}</span><div><h2>{title}</h2><p>{desc}</p></div></div>}
function CropEditor({videoUrl,zoom,x,y,onChange}){const drag=useRef(null);const clamp=v=>Math.max(0,Math.min(100,v));const startDrag=e=>{if(e.button!==undefined&&e.button!==0)return;e.currentTarget.setPointerCapture?.(e.pointerId);drag.current={pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,x,y};};const moveDrag=e=>{if(!drag.current||drag.current.pointerId!==e.pointerId)return;const rect=e.currentTarget.getBoundingClientRect();onChange({cropX:clamp(drag.current.x-(e.clientX-drag.current.startX)/rect.width*100),cropY:clamp(drag.current.y-(e.clientY-drag.current.startY)/rect.height*100)});};const endDrag=()=>{drag.current=null;};return <div className="crop-editor"><div className="crop-title"><b>Encuadre cuadrado 1:1</b><small>Arrastra directamente el video para encuadrarlo o usa los controles de precisión.</small></div><div className="crop-frame" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} style={{touchAction:"none",cursor:"move"}}><video src={videoUrl} muted playsInline loop autoPlay draggable="false" style={{objectPosition:`${x}% ${y}%`,transform:`scale(${zoom})`,pointerEvents:"none"}}/></div><Range label="Zoom" value={zoom} min="1" max="3" step=".05" onChange={v=>onChange({cropZoom:v})} suffix="×"/><Range label="Posición horizontal" value={x} min="0" max="100" step="1" onChange={v=>onChange({cropX:v})} suffix="%"/><Range label="Posición vertical" value={y} min="0" max="100" step="1" onChange={v=>onChange({cropY:v})} suffix="%"/><button type="button" className="crop-reset" onClick={()=>onChange({cropZoom:1,cropX:50,cropY:50})}>Restablecer encuadre</button></div>}
function Range({label,value,min,max,step,onChange,suffix}){return <div className="range"><label>{label}<b>{Number(value).toFixed(1)} {suffix}</b></label><input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></div>}
createRoot(document.getElementById('root')).render(<App/>);
