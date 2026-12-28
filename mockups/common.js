// Shared by the mockups: painted planets, suns and gas, a simple camera, and real repos from ../data.js
const W=1440,H=900,TAU=Math.PI*2,V=new URLSearchParams(location.search).get('v')||'galaxy',DATA=window.GALAXY;
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const gauss=r=>(r()+r()+r()+r()-2)*.9,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const h3=(x,y,z)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967296};
function noise(x,y,z){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);x-=X;y-=Y;z-=Z;const u=x*x*(3-2*x),v=y*y*(3-2*y),w=z*z*(3-2*z),l=(a,b,t)=>a+(b-a)*t;
 return l(l(l(h3(X,Y,Z),h3(X+1,Y,Z),u),l(h3(X,Y+1,Z),h3(X+1,Y+1,Z),u),v),l(l(h3(X,Y,Z+1),h3(X+1,Y,Z+1),u),l(h3(X,Y+1,Z+1),h3(X+1,Y+1,Z+1),u),v),w)}
const fbm=(x,y,z,o=5)=>{let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*noise(x,y,z);n+=a;a*=.5;x=x*2.03+7;y=y*2.03+3;z=z*2.03+11}return s/n};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const ramp=(cs,t)=>{t=clamp(t)*(cs.length-1);const i=Math.min(cs.length-2,t|0),f=t-i;return[0,1,2].map(k=>mix(cs[i][k],cs[i+1][k],f))};
const canvas=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const PAL={blue:['#10294d','#2f6da8','#9cc4dc','#e9efe9'],sand:['#5a3a22','#b98350','#e6c593','#f6ead0'],yellow:['#6d5312','#c9a032','#ecd77d','#fbf3cf'],rust:['#3a1712','#94402a','#cf7d50','#edc39a'],green:['#16331f','#3f7b4c','#8fb57b','#e2e6c4'],grey:['#26272b','#64666d','#a3a4a6','#dcdad5'],violet:['#2a1d49','#6b4f9c','#ab93cc','#e8dff0'],teal:['#0d3439','#2b7e82','#86bdb4','#e0ece2']};
const LP={TypeScript:'blue',Python:'blue',JavaScript:'yellow',Go:'teal',Rust:'rust',C:'grey','C++':'rust','C#':'green',GDScript:'teal',Java:'sand',Shell:'green'},palOf=r=>LP[r.l]||'sand';
function sphere(g,x,y,R,{pal='blue',type=0,seed=1,light=[-.7,-.3,.6],atm='#9cc8ff',ring=false}={}){
 const cs=PAL[pal].map(rgb),L=Math.hypot(...light),l=light.map(v=>v/L),A=rgb(atm);
 const band=f=>{g.save();g.translate(x,y);g.rotate(-.32);for(let i=0;i<26;i++){const q=1.35+i*.036;g.globalAlpha=.12+.55*noise(i*.7,seed,2)*(i===15||i===16?.12:1);g.strokeStyle=PAL[pal][2];g.lineWidth=R*.034;g.beginPath();g.ellipse(0,0,R*q,R*q*.27,0,f?0:Math.PI,f?Math.PI:TAU);g.stroke()}g.restore();g.globalAlpha=1};
 if(R>14){const q=g.createRadialGradient(x+l[0]*R*.12,y+l[1]*R*.12,R*.9,x+l[0]*R*.12,y+l[1]*R*.12,R*1.22);q.addColorStop(0,`rgba(${A},.4)`);q.addColorStop(1,`rgba(${A},0)`);g.fillStyle=q;g.beginPath();g.arc(x,y,R*1.4,0,TAU);g.fill()}
 if(ring)band(0);
 const n=Math.ceil(R)+2,c=canvas(2*n),k=c.getContext('2d'),im=k.createImageData(2*n,2*n),d=im.data,oct=R>60?6:4;
 for(let j=0;j<2*n;j++)for(let i=0;i<2*n;i++){const X=(i-n+.5)/R,Y=(j-n+.5)/R,D=X*X+Y*Y;if(D>=1.02)continue;const Z=Math.sqrt(Math.max(0,1-D)),a=clamp((1-Math.sqrt(D))*R+.5);
  const px=X*.93-Y*.36,py=X*.36+Y*.93,s=seed*9.7;let c3;
  if(type===0){const w=fbm(px*2+s,py*3,Z*2,oct);c3=ramp(cs,clamp((fbm(px*.6+s,py*5.5+w*2.1,Z*.6,oct)-.25)*1.9))}
  else if(type===1){const w=fbm(px*3+s,py*3,Z*3,oct),q=Math.abs(noise(px*5+s,py*5,Z*5)-.5)*2;c3=ramp(cs,clamp((w-.25)*1.7)*.8);const e=q<.16?.6:1;c3=c3.map(v=>v*e)}
  else{const w=fbm(px*1.9+s,py*1.9,Z*1.9,oct),cl=smooth(.52,.72,fbm(px*2.6+s+40,py*4.2,Z*2.6,oct));c3=w>.52?ramp([cs[1],cs[2],cs[3]],(w-.52)*5):ramp([cs[0],cs[1]],w*1.3);c3=c3.map(v=>mix(v,245,cl*.85))}
  const li=X*l[0]+Y*l[1]+Z*l[2],b=smooth(-.12,.95,li)*1.18+.012,rim=Math.pow(1-Z,2.6)*smooth(-.25,.6,li)*.9,o=(j*2*n+i)*4;
  for(let q=0;q<3;q++)d[o+q]=c3[q]*b+A[q]*rim;d[o+3]=a*255}
 k.putImageData(im,0,0);g.drawImage(c,x-n,y-n);if(ring)band(1)}
function sun(g,x,y,R,cols=['#a8330a','#f08a24','#ffd676','#fffbe6'],glow='#f59a3c',k=1){
 const cs=cols.map(rgb),G=rgb(glow);g.save();g.globalCompositeOperation='lighter';
 for(const[q,a]of[[1.5,.55],[2.6,.3],[5.5,.16]]){const f=g.createRadialGradient(x,y,R*.8,x,y,R*q);f.addColorStop(0,`rgba(${G},${a*k})`);f.addColorStop(.4,`rgba(${G},${a*k*.32})`);f.addColorStop(1,`rgba(${G},0)`);g.fillStyle=f;g.fillRect(x-R*q,y-R*q,2*R*q,2*R*q)}g.restore();
 const n=Math.ceil(R)+2,c=canvas(2*n),kx=c.getContext('2d'),im=kx.createImageData(2*n,2*n),d=im.data;
 for(let j=0;j<2*n;j++)for(let i=0;i<2*n;i++){const X=(i-n+.5)/R,Y=(j-n+.5)/R,D=X*X+Y*Y;if(D>=1.02)continue;const Z=Math.sqrt(Math.max(0,1-D)),a=clamp((1-Math.sqrt(D))*R+.5),f=R<16?.5:fbm(X*7,Y*7,Z*7,5),q=R<16?.5:Math.abs(fbm(X*3+5,Y*3,Z*3,4)-.5)*2,t=clamp(.34+Z*.52+(f-.5)*.75-smooth(.0,.12,.1-q)*.16),c3=ramp(cs,t),o=(j*2*n+i)*4;d[o]=c3[0];d[o+1]=c3[1];d[o+2]=c3[2];d[o+3]=a*255}
 kx.putImageData(im,0,0);g.drawImage(c,x-n,y-n)}
const BLUE=[['#2d5fb8','#7fb0f2','#d8e8ff','#ffffff'],'#6fa4ee'];
// gas: f(x,y) in screen units gives [r,g,b,a]
function gas(g,f,s=4){const w=W/s,h=H/s,c=canvas(w,h),k=c.getContext('2d'),im=k.createImageData(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const p=f(i*s,j*s),o=(j*w+i)*4;im.data[o]=p[0];im.data[o+1]=p[1];im.data[o+2]=p[2];im.data[o+3]=p[3]*255}k.putImageData(im,0,0);g.save();g.globalCompositeOperation='lighter';g.imageSmoothingQuality='high';g.drawImage(c,0,0,W,H);g.restore()}
function stars(g,n,seed=1,tint=1){const r=rng(seed);for(let i=0;i<n;i++){const x=r()*W,y=r()*H,b=r(),s=b>.985?1.7:b>.9?1.1:.7;g.globalAlpha=.15+r()*r()*.8;g.fillStyle=tint&&r()<.3?(r()<.5?'#ffd9b0':'#bcd4ff'):'#f4f0e6';g.beginPath();g.arc(x,y,s,0,TAU);g.fill()}g.globalAlpha=1}
const camera=(pitch,dist,f,cx,cy,yaw=0)=>(x,y,z)=>{const a=x*Math.cos(yaw)-z*Math.sin(yaw),b=x*Math.sin(yaw)+z*Math.cos(yaw),Y=y*Math.cos(pitch)-b*Math.sin(pitch),Z=dist+b*Math.cos(pitch)+y*Math.sin(pitch);return[cx+a*f/Z,cy-Y*f/Z,f/Z,Z]};
const fmt=n=>n>=1e4?Math.round(n/1e3)+'k':n>=1e3?(n/1e3).toFixed(1)+'k':''+n,short=r=>r.n.split('/')[1];
const LABEL={css:'CSS',llm:'LLMs',ios:'iOS',cad:'CAD',nodejs:'Node.js',nextjs:'Next.js',pytorch:'PyTorch',wordpress:'WordPress','ai-agents':'AI agents','3d-printing':'3D printing','self-hosted':'Self-hosted'},pretty=t=>LABEL[t]||t.replace(/-/g,' ').replace(/^\w/,c=>c.toUpperCase());
const HUE={Web:205,AI:16,Games:135,Systems:46,Data:172,Infrastructure:225,Security:352,Making:88,Mobile:300},REG=Object.entries(DATA.regions);
const inTopic=t=>DATA.repos.filter(r=>r.c===t),find=n=>DATA.repos.find(r=>r.n.toLowerCase().endsWith('/'+n));
function lab(x,y,html,cls=''){const e=document.createElement('div');e.className='l '+cls;e.style.left=x+'px';e.style.top=y+'px';e.innerHTML=html;document.body.append(e);return e}
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),ui=h=>document.body.insertAdjacentHTML('beforeend',h);
const g=document.querySelector('canvas').getContext('2d');
