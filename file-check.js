export async function verifyMedia(file,video=false){
 const fail=()=>{throw Error(video?'Choose a valid MP4, MOV or WebM video.':'Choose a valid JPEG, PNG or WebP image.')};
 if(!file||file.size<12)fail();
 const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const word=(i,n)=>String.fromCharCode(...bytes.slice(i,i+n));
 const match=(...seq)=>seq.every((b,i)=>bytes[i]===b);
 if(video){
  if(file.type==='video/webm'&&match(26,69,223,163))return;
  if(['video/mp4','video/quicktime'].includes(file.type)&&word(4,4)==='ftyp')return;
  fail();
 }
 if(file.type==='image/jpeg'&&match(255,216,255))return;
 if(file.type==='image/png'&&match(137,80,78,71,13,10,26,10))return;
 if(file.type==='image/webp'&&word(0,4)==='RIFF'&&word(8,4)==='WEBP')return;
 fail();
}
