import React,{useEffect,useRef,useState} from 'react';
import{createRoot}from'react-dom/client';
import{FFmpeg}from'@ffmpeg/ffmpeg';
import JSZip from 'jszip';
import{fetchFile,toBlobURL}from'@ffmpeg/util';
import{AudioLines,Check,ChevronRight,Download,Film,Link2,LoaderCircle,Music2,ShieldCheck,Sparkles,Upload,Volume2,X}from'lucide-react';
import'./styles.css';
const CORE='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';
const mediaKind=f=>{const ext=(f?.name||'').split('.').pop().toLowerCase();if(f?.type?.startsWith('video/')||['mp4','mov','m4v','webm','mkv','3gp','avi'].includes(ext))return 'video';if(f?.type?.startsWith('image/')||['jpg','jpeg','png','webp','gif','bmp'].includes(ext))return 'image';return 'unknown';};
function App(){
 const[video,setVideo]=useState(null),[audio,setAudio]=useState(null),[videoUrl,setVideoUrl]=useState(''),[audioUrl,setAudioUrl]=useState(''),[tiktok,setTiktok]=useState(''),[embedUrl,setEmbedUrl]=useState(''),[duration,setDuration]=useState(5),[start,setStart]=useState(0),[audioStart,setAudioStart]=useState(0),[videoDuration,setVideoDuration]=useState(30),[audioDuration,setAudioDuration]=useState(30),[loading,setLoading]=useState(false),[progress,setProgress]=useState(0),[status,setStatus]=useState(''),[resultUrl,setResultUrl]=useState(''),[error,setError]=useState(''),[stickerUrl,setStickerUrl]=useState(''),[soundUrl,setSoundUrl]=useState(''),[soundName,setSoundName]=useState(''),[packageUrl,setPackageUrl]=useState('');
 const ffmpegRef=useRef(null),videoInput=useRef(null),audioInput=useRef(null),ffmpegLog=useRef('');
 useEffect(()=>()=>{[videoUrl,audioUrl,resultUrl,stickerUrl,soundUrl,packageUrl].forEach(u=>u&&URL.revokeObjectURL(u));},[videoUrl,audioUrl,resultUrl]);
 const chooseVideo=f=>{if(!f)return;if(mediaKind(f)==='unknown')return setError('No se reconoce el archivo. Selecciona un video MP4, MOV o WebM, o una imagen JPG/PNG.');setVideo(f);setVideoUrl(URL.createObjectURL(f));setResultUrl('');setStickerUrl('');setSoundUrl('');setSoundName('');setPackageUrl('');setStart(0);setVideoDuration(30);if(videoInput.current)videoInput.current.value='';setError('');};
 const chooseAudio=f=>{if(!f)return;if(!f.type.startsWith('audio/'))return setError('Selecciona un archivo de audio.');setAudio(f);setAudioUrl(URL.createObjectURL(f));setResultUrl('');setStickerUrl('');setSoundUrl('');setPackageUrl('');setAudioStart(0);setAudioDuration(30);if(audioInput.current)audioInput.current.value='';setError('');};
 const previewTikTok=async()=>{try{const raw=tiktok.trim();if(!raw)throw new Error('Pega un enlace de TikTok.');const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);if(!/(^|\.)tiktok\.com$/i.test(u.hostname))throw new Error('El enlace no pertenece a TikTok.');let id=u.pathname.match(/\/video\/(\d+)/)?.[1];if(!id){setStatus('Resolviendo enlace corto de TikTok…');const response=await fetch('https://www.tiktok.com/oembed?url='+encodeURIComponent(u.href));if(!response.ok)throw new Error('TikTok no pudo resolver este enlace.');const data=await response.json();id=String(data.html||'').match(/video\/(\d+)/)?.[1]||String(data.embed_product_id||'').match(/(\d+)/)?.[1];}if(!id)throw new Error('No se encontró un video público en ese enlace.');setEmbedUrl('https://www.tiktok.com/embed/v2/'+id);setError('');setStatus('');}catch(e){setStatus('');setError((e.message||'No se pudo abrir el enlace.')+' Si es privado, eliminado o restringido, abre el video en TikTok y comparte el enlace público.');}};
 const load=async()=>{if(ffmpegRef.current)return ffmpegRef.current;const f=new FFmpeg();f.on('log',({message})=>{ffmpegLog.current=(ffmpegLog.current+'\n'+message).slice(-1800);});f.on('progress',({progress:p})=>{setProgress(Math.max(35,Math.min(97,35+Math.round(p*62))));setStatus('Convirtiendo video y codificando audio…');});setStatus('Preparando motor multimedia…');await f.load({coreURL:await toBlobURL(CORE+'/ffmpeg-core.js','text/javascript'),wasmURL:await toBlobURL(CORE+'/ffmpeg-core.wasm','application/wasm')});ffmpegRef.current=f;return f;};
 const createSticker=async()=>{
  if(!video){setError('Selecciona un video o una imagen.');return;}
  if(mediaKind(video)==='image'&&!audio){setError('Para crear un sticker desde una imagen necesitas añadir un audio.');return;}
  setLoading(true);setProgress(2);setError('');setStatus('Preparando conversión…');
  for(const u of [stickerUrl,soundUrl,packageUrl])if(u)URL.revokeObjectURL(u);
  setStickerUrl('');setSoundUrl('');setSoundName('');setPackageUrl('');
  const iv='source.'+(video.name.split('.').pop()||'mp4'),ia=audio?'sound-source.'+(audio.name.split('.').pop()||'mp3'):null;
  let f=null;
  try{
   f=await load();
   for(const name of [iv,ia,'sticker.webp','sticker.opus','sticker.m4a','tray.png'].filter(Boolean)){try{await f.deleteFile(name)}catch{}}
   setProgress(15);setStatus('Leyendo video y preparando fotogramas…');
   await f.writeFile(iv,await fetchFile(video));
   if(audio)await f.writeFile(ia,await fetchFile(audio));
   const sourceIsVideo=mediaKind(video)==='video';
   const inputArgs=sourceIsVideo?['-ss',String(start),'-t',String(duration),'-i',iv]:['-loop','1','-framerate','15','-t',String(duration),'-i',iv];
   const vf='fps=15,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000';
   setProgress(30);setStatus('Generando sticker WebP animado…');
   const webpArgs=[...inputArgs,'-vf',vf,'-an','-c:v','libwebp','-lossless','0','-q:v','65','-preset','default','-loop','0','-vsync','0','-t',String(duration),'-f','webp','sticker.webp'];
   const webpCode=await f.exec(webpArgs);
   if(webpCode!==0)throw new Error('No se pudo codificar WebP animado. '+ffmpegLog.current.split('\n').slice(-4).join(' '));
   const webpData=await f.readFile('sticker.webp');
   if(!webpData||webpData.length<100)throw new Error('El sticker WebP generado está vacío.');
   if(webpData.length>500*1024){throw new Error('El sticker supera 500 KB, el límite de WhatsApp. Prueba con un fragmento más corto o menos movimiento.');}
   const trayCode=await f.exec(['-i','sticker.webp','-frames:v','1','-vf','scale=96:96:force_original_aspect_ratio=decrease,pad=96:96:(ow-iw)/2:(oh-ih)/2:color=0x00000000','-f','image2','tray.png']);
   if(trayCode!==0)throw new Error('No se pudo crear el icono del paquete.');
   const trayData=await f.readFile('tray.png');
   let audioName=null,audioData=null;
   const hasEmbeddedAudio=sourceIsVideo&&!audio;
   if(audio||hasEmbeddedAudio){
    setProgress(62);setStatus('Extrayendo y codificando el sonido en Opus…');
    const audioInput=audio?ia:iv;
    const audioSeek=audio?audioStart:start;
    const opusArgs=['-ss',String(audioSeek),'-t',String(duration),'-i',audioInput,'-vn','-map','0:a:0?','-ac','1','-ar','48000','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-c:a','libopus','-b:a','32k','-vbr','on','-application','audio','-map_metadata','-1','sticker.opus'];
    let audioCode=await f.exec(opusArgs);
    if(audioCode===0){const candidate=await f.readFile('sticker.opus');if(candidate&&candidate.length>=100){audioName='sticker.opus';audioData=candidate;}}
    else{
     setStatus('Preparando audio AAC compatible…');
     const aacArgs=['-ss',String(audioSeek),'-t',String(duration),'-i',audioInput,'-vn','-map','0:a:0','-ac','1','-ar','48000','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-c:a','aac','-b:a','64k','-use_editlist','0','-map_metadata','-1','-movflags','+faststart','sticker.m4a'];
     audioCode=await f.exec(aacArgs);
     if(audioCode===0){const candidate=await f.readFile('sticker.m4a');if(candidate&&candidate.length>=100){audioName='sticker.m4a';audioData=candidate;}}
     if(!audioData&&audio)throw new Error('No se pudo codificar el archivo de audio seleccionado. '+ffmpegLog.current.split('\n').slice(-4).join(' '));
    }
    if(audioData&&audioData.length>1024*1024)throw new Error('El audio supera el límite de 1 MB de WhatsApp. Reduce la duración o usa un fragmento con menos sonido.');
   }
   const zip=new JSZip();
   const folder=zip.folder('sticker-audio-studio');
   folder.file('sticker.webp',webpData);
   folder.file('tray.png',trayData);
   if(audioName)folder.file(audioName,audioData);
   const manifest={sticker_packs:[{identifier:'sticker_audio_studio_'+Date.now(),name:'Sticker Audio Studio',publisher:'Sticker Audio Studio',tray_image_file:'tray.png',image_data_version:'1',animated_sticker_pack:true,stickers:[{image_file:'sticker.webp',emojis:['✨'],...(audioName?{sound_file:audioName}:{})}]}]};
   folder.file('contents.json',JSON.stringify(manifest,null,2));
   folder.file('LEEME.txt','Sticker animado generado por Sticker Audio Studio.\nIncluye sticker.webp y '+(audioName||'sin archivo de sonido')+'.\nWhatsApp requiere un paquete de al menos 3 stickers distintos para instalarlo. Este ZIP contiene un sticker individual y aún no es instalable como paquete.');
   setProgress(88);setStatus('Empaquetando sticker y sonido…');
   const zipBlob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:5}});
   setStickerUrl(URL.createObjectURL(new Blob([webpData],{type:'image/webp'})));
   if(audioData)setSoundUrl(URL.createObjectURL(new Blob([audioData],{type:audioName==='sticker.opus'?'audio/ogg':'audio/mp4'})));setSoundName(audioName);
   setPackageUrl(URL.createObjectURL(zipBlob));
   setProgress(100);setStatus('Sticker animado generado correctamente.');
  }catch(e){
   console.error(e,ffmpegLog.current);
   const detail=(e?.message||String(e)).slice(0,420);
   setError('No se pudo crear el sticker: '+detail);
   setStatus('');
  }finally{
   if(f)for(const name of [iv,ia,'sticker.webp','sticker.opus','sticker.m4a','tray.png'].filter(Boolean)){try{await f.deleteFile(name)}catch{}}
   setLoading(false);
  }
 };
 const downloadAsset=(url,name)=>{if(!url)return;const a=document.createElement('a');a.href=url;a.download=name;a.click();};

 return <main className="shell"><header><a className="brand"><i><AudioLines/></i><span>STICKER <b>AUDIO</b><small>STUDIO</small></span></a><em>BETA</em></header>
 <section className="hero"><label><Sparkles size={14}/> CREADOR DE STICKERS CON SONIDO</label><h1>Tu momento favorito.<br/><strong>Con su propio sonido.</strong></h1><p>Convierte videos, imágenes y audios en archivos preparados para crear stickers con sonido en WhatsApp.</p><div className="trust"><span><ShieldCheck/> Procesamiento en tu navegador</span><span><Film/> Video + audio</span></div></section>
 <section className="work"><Step n="01" title="Importa tu contenido" desc="Empieza con un video, una imagen o un enlace."/><div className="grid"><button className="pick" onClick={()=>videoInput.current.click()}><i><Film/></i><b>{video?.name||'Video o imagen'}</b><small>{video?'Toca para cambiar':'MP4, MOV, WebM, JPG, PNG'}</small><span><Upload/> Seleccionar archivo</span></button><input ref={videoInput} hidden type="file" accept="video/*,image/*" onChange={e=>chooseVideo(e.target.files?.[0])}/><div className="pick"><i><Link2/></i><b>Enlace de TikTok</b><small>Acepta enlaces completos y cortos de TikTok.</small><div className="url"><input value={tiktok} onChange={e=>setTiktok(e.target.value)} placeholder="https://vm.tiktok.com/... o enlace completo"/><button onClick={previewTikTok}><ChevronRight/></button></div></div></div>
 {embedUrl&&<div className="embed"><div>Vista previa de TikTok <button onClick={()=>setEmbedUrl('')}><X/></button></div><iframe src={embedUrl} title="Vista previa TikTok" allow="encrypted-media; fullscreen"/><p>La vista previa no descarga el video. La vista previa resuelve enlaces cortos públicos cuando TikTok lo permite. No descarga el video: si quieres editarlo, guárdalo con las opciones oficiales de TikTok e impórtalo como archivo.</p></div>}
 {video&&<div className="preview"><div className="row"><b><Check/> Contenido seleccionado</b><button className="remove" onClick={()=>{setVideo(null);setVideoUrl('');}}>Quitar</button></div>{mediaKind(video)==='video'?<video src={videoUrl} controls playsInline onLoadedMetadata={e=>{const d=Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:30;setVideoDuration(Math.max(1,d));setStart(v=>Math.min(v,Math.max(0,d-0.5)));}}/>:<img src={videoUrl} alt="Vista previa"/>}<Range label="Duración del sticker" value={duration} min="1" max="10" step=".5" onChange={setDuration} suffix="s"/>{mediaKind(video)==='video'&&<Range label="Inicio del video" value={Math.min(start,Math.max(0,videoDuration-0.1))} min="0" max={Math.max(0,videoDuration-0.1)} step=".1" onChange={setStart} suffix="s"/>}</div>}
 <Step n="02" title="Añade el sonido" desc={mediaKind(video)==='video'?'El video puede usar su propio sonido; añade otro audio solo si quieres sustituirlo.':'Para una imagen, elige el audio que acompañará tu sticker.'}/><button className="audio-pick" onClick={()=>audioInput.current.click()}><i><Music2/></i><span><b>{audio?.name||(mediaKind(video)==='video'?'Usar audio integrado del video':'Seleccionar archivo de audio')}</b><small>{audio?'Audio cargado · toca para cambiar':(mediaKind(video)==='video'?'Opcional: sustituir el sonido original':'MP3, M4A, AAC, WAV, OGG')}</small></span><Upload/></button><input ref={audioInput} hidden type="file" accept="audio/*" onChange={e=>chooseAudio(e.target.files?.[0])}/>
 {audio&&<div className="preview"><div className="row"><b><Volume2/> Vista previa del sonido</b><button className="remove" onClick={()=>{setAudio(null);setAudioUrl('');}}>Quitar</button></div><audio src={audioUrl} controls onLoadedMetadata={e=>{const d=Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:30;setAudioDuration(Math.max(1,d));setAudioStart(v=>Math.min(v,Math.max(0,d-0.1)));}}/><Range label="Inicio del audio" value={Math.min(audioStart,Math.max(0,audioDuration-0.1))} min="0" max={Math.max(0,audioDuration-0.1)} step=".1" onChange={setAudioStart} suffix="s"/></div>}
 <Step n="03" title="Sticker nativo de WhatsApp" desc="La salida debe ser un sticker animado con su sonido asociado, no un video MP4."/><div className="export">
 <div className="native-note"><b>Crear sticker animado con sonido</b><p>Convierte el fragmento seleccionado a WebP animado de 512 × 512 y extrae el audio del video en Opus. Si Opus no está disponible, intenta AAC/M4A.</p><p>El sonido debe durar como máximo 10 segundos y ocupar 1 MB o menos.</p></div>
 <button className="create-button" disabled={loading||!video} onClick={createSticker}>{loading?<><LoaderCircle className="spin"/> Creando sticker…</>:<><Sparkles/> Crear sticker animado</>}</button>
 {loading&&<div className="progress-wrap"><div className="progress-track"><span style={{width:progress+'%'}}/></div><small>{status} · {progress}%</small></div>}
 {error&&<p className="error">{error}</p>}
 {!loading&&status&&<p className="success"><Check/> {status}</p>}
 {stickerUrl&&<div className="generated"><b><Check/> Sticker WebP generado</b><img src={stickerUrl} alt="Sticker generado"/><button onClick={()=>downloadAsset(stickerUrl,'sticker.webp')}><Download/> Descargar sticker WebP</button>{soundUrl&&<button onClick={()=>downloadAsset(soundUrl,soundName||'sticker.opus')}><Download/> Descargar audio</button>}<button className="primary-download" onClick={()=>downloadAsset(packageUrl,'sticker-audio-studio.zip')}><Download/> Descargar paquete ZIP</button><p>Este ZIP contiene un sticker. Para instalarlo como paquete en WhatsApp hacen falta al menos 3 stickers distintos y la integración Android.</p></div>}
 </div>
 </section><footer><b><AudioLines/> Sticker Audio Studio</b><p>Los archivos se procesan localmente en tu navegador; no se envían a nuestros servidores.</p><small>Proyecto independiente, no afiliado a WhatsApp, Meta ni TikTok.</small></footer></main>;
}
function Step({n,title,desc}){return <div className="step"><span>{n}</span><div><h2>{title}</h2><p>{desc}</p></div></div>}
function Range({label,value,min,max,step,onChange,suffix}){return <div className="range"><label>{label}<b>{Number(value).toFixed(1)} {suffix}</b></label><input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></div>}
createRoot(document.getElementById('root')).render(<App/>);