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
  setLoading(true);setProgress(2);setError('');setStatus('Preparando video individual…');
  if(resultUrl)URL.revokeObjectURL(resultUrl);
  setResultUrl('');
  const iv='source.'+(video.name.split('.').pop()||'mp4'),ia=audio?'sound-source.'+(audio.name.split('.').pop()||'mp3'):null;
  let f=null;
  try{
   f=await load();
   for(const name of [iv,ia,'sticker-with-sound.mp4'].filter(Boolean)){try{await f.deleteFile(name)}catch{}}
   setProgress(12);setStatus('Leyendo el contenido seleccionado…');
   await f.writeFile(iv,await fetchFile(video));
   if(audio)await f.writeFile(ia,await fetchFile(audio));
   const sourceIsVideo=mediaKind(video)==='video';
   const hasAudio=Boolean(audio||sourceIsVideo);
   const inputArgs=sourceIsVideo?['-ss',String(start),'-t',String(duration),'-i',iv]:['-loop','1','-framerate','30','-t',String(duration),'-i',iv];
   let args=[...inputArgs];
   if(audio){
    args.push('-ss',String(audioStart),'-t',String(duration),'-i',ia,'-map','0:v:0','-map','1:a:0');
   }else if(sourceIsVideo){
    args.push('-map','0:v:0','-map','0:a:0?');
   }else{
    throw new Error('Añade un archivo de audio para acompañar esta imagen.');
   }
   const vf='scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black,fps=30';
   setProgress(28);setStatus('Uniendo animación y sonido en un solo archivo…');
   args.push('-vf',vf,'-t',String(duration),'-c:v','libx264','-preset','ultrafast','-crf','27','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-ac','1','-ar','48000','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-movflags','+faststart','-shortest','-map_metadata','-1','-y','sticker-with-sound.mp4');
   const code=await f.exec(args);
   if(code!==0)throw new Error('No se pudo generar el video MP4 con audio. '+ffmpegLog.current.split('\n').slice(-5).join(' '));
   const data=await f.readFile('sticker-with-sound.mp4');
   if(!data||data.length<1000)throw new Error('El archivo generado está vacío o incompleto.');
   const blob=new Blob([data],{type:'video/mp4'});
   setResultUrl(URL.createObjectURL(blob));
   setProgress(100);setStatus('Video individual listo para crear el sticker con sonido en WhatsApp.');
  }catch(e){
   console.error(e,ffmpegLog.current);
   setError('No se pudo crear el archivo: '+(e?.message||String(e)).slice(0,420));
   setStatus('');
  }finally{
   if(f)for(const name of [iv,ia,'sticker-with-sound.mp4'].filter(Boolean)){try{await f.deleteFile(name)}catch{}}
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
 <Step n="03" title="Crea tu sticker por separado" desc="Se genera un solo video cuadrado con el sonido integrado. Después WhatsApp lo convierte en sticker desde su editor."/><div className="export">
 <div className="native-note"><b>Un archivo por sticker</b><p>Genera un MP4 cuadrado de 512 × 512 con el audio unido al video. No crea paquetes ni ZIP. WhatsApp utiliza ese MP4 como origen para crear el sticker con sonido desde su editor.</p><p>Duración configurable hasta 10 segundos. Si tu WhatsApp muestra la opción de sonido, selecciona “Conservar sonido original” al crear el sticker.</p></div>
 <button className="create-button" disabled={loading||!video} onClick={createSticker}>{loading?<><LoaderCircle className="spin"/> Preparando archivo…</>:<><Sparkles/> Crear archivo del sticker</>}</button>
 {loading&&<div className="progress-wrap"><div className="progress-track"><span style={{width:progress+'%'}}/></div><small>{status} · {progress}%</small></div>}
 {error&&<p className="error">{error}</p>}
 {!loading&&status&&<p className="success"><Check/> {status}</p>}
 {resultUrl&&<div className="generated"><b><Check/> Tu sticker individual está listo</b><video src={resultUrl} controls playsInline/><button className="primary-download" onClick={()=>downloadAsset(resultUrl,'sticker-con-sonido.mp4')}><Download/> Descargar este sticker</button><p>En WhatsApp: abre un chat → Stickers → Crear → elige este MP4 → activa el sonido original en el editor y envíalo. El MP4 es el archivo de preparación; WhatsApp genera el sticker nativo al guardarlo o enviarlo.</p></div>}
 </div>
 </section><footer><b><AudioLines/> Sticker Audio Studio</b><p>Los archivos se procesan localmente en tu navegador; no se envían a nuestros servidores.</p><small>Proyecto independiente, no afiliado a WhatsApp, Meta ni TikTok.</small></footer></main>;
}
function Step({n,title,desc}){return <div className="step"><span>{n}</span><div><h2>{title}</h2><p>{desc}</p></div></div>}
function Range({label,value,min,max,step,onChange,suffix}){return <div className="range"><label>{label}<b>{Number(value).toFixed(1)} {suffix}</b></label><input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></div>}
createRoot(document.getElementById('root')).render(<App/>);