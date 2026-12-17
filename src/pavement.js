// Offline materials: images and measurements are authored here. Nothing in
// this module reads the owner's photographs at runtime, or consumes the
// layout PRNG (which also controls seat and tree coordinates).
import * as T from 'three';
import {canvasMap} from './kit.js';
import {getBakedTexture} from './baked.js';

export function seed(n){
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
}

// One repeating data map: fine exposed grains, ~8 cm patches, broad mottling.
// Wrap every octave across the edges, otherwise a seam shows in the plaza.
function stoneField(){
  const baked=getBakedTexture('stone-field',{colorSpace:T.NoColorSpace,repeat:true,anisotropy:4,fallbackColor:'#808080'});
  if(baked)return baked;
  const r=seed(86214);
  const texture=canvasMap(512,512,(c,w,h)=>{
    const im=c.getImageData(0,0,w,h),d=im.data;
    if(!d.length)return;
    const field=(n,channel,gain)=>{
      const lattice=Float32Array.from({length:n*n},()=>r()-.5);
      for(let y=0;y<h;y++){
        const v=y*n/h,b=v|0,lo=b*n,hi=((b+1)%n)*n,t=v-b,vy=t*t*(3-2*t);
        for(let x=0;x<w;x++){
          const u=x*n/w,a=u|0,z=(a+1)%n,s=u-a,sx=s*s*(3-2*s);
          const l=lattice[lo+a]*(1-sx)+lattice[lo+z]*sx;
          const q=lattice[hi+a]*(1-sx)+lattice[hi+z]*sx;
          d[4*(x+y*w)+channel]+=gain*(l+(q-l)*vy);
        }
      }
    };
    for(let i=0;i<d.length;i+=4){
      d[i]=40+175*r();d[i+1]=d[i+2]=128;d[i+3]=255;
    }
    field(97,1,113);field(237,1,105);
    field(8,2,112);field(21,2,73);field(42,2,45);field(78,2,25);
    c.putImageData(im,0,0);
  });
  texture.colorSpace=T.NoColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
  return texture;
}

function spot(c,x,z,w,h,power){
  c.save();c.translate(x,z);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,`rgba(0,0,0,${power})`);
  g.addColorStop(.44,`rgba(0,0,0,${power*.60})`);g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}

// Small occlusion atlas in site coordinates, sampled only by the ground.
// No render target or screen-space full-screen filter; a single texture
// lookup ties the planters/trees/steps/columns to the road underneath.
function footMap(k){
  const baked=getBakedTexture('foot-ao',{colorSpace:T.NoColorSpace,anisotropy:2,fallbackColor:'#ffffff'});
  if(baked)return baked;
  const tex=canvasMap(2048,1024,(c,w,h)=>{
    c.fillStyle='#fff';c.fillRect(0,0,w,h);
    c.setTransform(w/640,0,0,h/320,w/2,h*286/320);
    for(const [a,b,p,q] of k.obstacles){
      const x=.5*(a+b),z=.5*(p+q),u=b-a,v=q-p;
      if(u>4||v>4){
        if(u>6&&v>5){
          // Soft ambient return under high walls, not a hard black footprint.
          for(const [feather,alpha] of [[2,.04],[1,.06],[.52,.09],[.22,.12]]){
            c.fillStyle=`rgba(0,0,0,${alpha})`;
            c.fillRect(a-feather,p-feather,u+2*feather,v+2*feather);
          }
        }else{
          c.fillStyle='rgba(0,0,0,.24)';c.fillRect(a-.09,p-.09,u+.18,v+.18);
          c.fillStyle='rgba(0,0,0,.09)';c.fillRect(a-.36,p-.36,u+.72,v+.72);
        }
        continue;
      }
      spot(c,x,z,.76*u+.5,.76*v+.5,.48);
      spot(c,x,z,.54*u+.135,.54*v+.135,.6);
    }
    for(const {x,z,w,d,kind} of k.plans){
      if(kind!=='road')continue;
      const length=Math.max(w,d),width=Math.min(w,d);
      c.save();c.translate(x,z);if(d>w)c.rotate(Math.PI*.5);
      for(const side of [-1,1]){
        const edge=side*width*.5;
        for(const [u,p] of [[.95,.04],[.48,.06],[.18,.12]]){
          c.fillStyle=`rgba(0,0,0,${p})`;c.fillRect(-length/2,edge-u,length,u*2);
        }
        if(width>6)for(const offset of [-.78,.78]){
          const range=side*width*.235+offset;
          spot(c,0,range,length*.62,.52,.145);
        }
      }
      c.restore();
    }
  });
  tex.colorSpace=T.NoColorSpace;tex.anisotropy=2;return tex;
}

// Attach once per shared material, after geometry and collisions are final.
export function finishPavements(k,surfaces){
  const wear=stoneField(),ao=footMap(k);
  for(const [mat,type] of surfaces){
    const tiled=Number(mat.customProgramCacheKey())||0;
    const prior=mat.onBeforeCompile;
    const micro={asphalt:.87,grass:.76,concrete:.48,track:.66,court:.55,brick:.52}[type]||.39;
    const rough=type==='asphalt'||type==='grass';
    mat.onBeforeCompile=shader=>{
      prior.call(mat,shader);
      shader.uniforms.siteWear={value:wear};
      shader.uniforms.siteFoot={value:ao};
      shader.vertexShader='varying vec2 pavingXZ;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          pavingXZ=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xz;
        #else
          pavingXZ=(modelMatrix*vec4(transformed,1.)).xz;
        #endif`);
      shader.fragmentShader='varying vec2 pavingXZ; uniform sampler2D siteWear, siteFoot;\n'+shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
          vec2 uvSite=vec2((320.+pavingXZ.x)/640.,(34.-pavingXZ.y)/320.);
          float seal=texture2D(siteFoot,uvSite).r;
          vec3 pit=texture2D(siteWear,pavingXZ*.34).rgb-.5;
          vec3 patina=texture2D(siteWear,mat2(.021,.012,-.012,.021)*pavingXZ).rgb-.5;
          float grit=pit.r*.64+pit.g*.59+pit.b*.36+patina.g*.34+patina.b*.72;
          diffuseColor.rgb*=max(.40,1.+${micro.toFixed(2)}*grit)*mix(.18,1.,seal);
          diffuseColor.rgb*=vec3(1.+patina.b*.085,1.,1.-patina.b*${rough?'.24':'.105'});
        `);
    };
    mat.customProgramCacheKey=()=>`site-${type}-${tiled}`;
    // Blender exporter uses this value for world-registered paving.
    mat.userData.repeatingMetres=tiled;
  }
}

// Worn, square relief pavers from DS18. Each corner gets three concentric
// quarter circles; four adjacent units complete a full rosette.
export function knotPavers(c,w,h){
  const n=12,q=w/n,r=seed(91736);
  c.fillStyle='#6b544b';c.fillRect(0,0,w,h);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=14*r()+7*Math.sin(.9*x+.7*y);
    c.save();c.translate(x*q,y*q);
    c.fillStyle=`rgb(${183+k},${140+k},${130+k})`;
    c.fillRect(.8,.8,q-1.6,q-1.6);
    c.scale(q/64,q/64);
    c.strokeStyle='#61413c69';c.lineWidth=1.03;
    c.beginPath();
    for(let j=0;j<4;j++){
      for(const radius of [9,18,27]){c.moveTo(radius,0);c.arc(0,0,radius,0,Math.PI/2)}
      for(const a of [27,36]){
        c.moveTo(a,0);c.lineTo(a,64);
        c.moveTo(0,a);c.lineTo(64,a);
      }
      c.translate(64,0);c.rotate(Math.PI/2);
    }
    c.stroke();
    c.translate(.55,.64);c.strokeStyle='#fff7e953';c.lineWidth=.58;c.stroke();
    c.restore();
  }
}

// Reuse the road mesh, avoiding z-fighting strips and geometry for chipped
// asphalt. Hairline aggregate repairs and score marks are irregular, not grids.
export function asphalt(c,w,h){
  const r=seed(8972);
  c.save();c.lineJoin='round';c.lineCap='round';
  for(let i=0;i<5;i++){
    const x0=42+(w-90)*r(),y0=44+(h-90)*r();
    let x=x0,y=y0,a=r()*6.28;
    c.beginPath();c.moveTo(x,y);
    for(let j=0;j<34;j++){
      a+=1.48*(r()-.5);
      x+=Math.cos(a)*(1+r()*3);y+=Math.sin(a)*(1+r()*3);
      if(x<15||y<15||x>w-15||y>h-15)break;
      c.lineTo(x,y);
      if(r()<.11){c.lineTo(x+8*Math.cos(a+1.3),y+7*Math.sin(a+1.3));c.moveTo(x,y)}
    }
    c.strokeStyle='#796e6422';c.lineWidth=2.2;c.stroke();
    c.strokeStyle='#443e3731';c.lineWidth=.51;c.stroke();
  }
  for(let i=0;i<3900;i++){
    c.fillStyle=i%2?'#65564556':'#ffffffe8';
    c.fillRect(r()*w,r()*h,.35+r(),.28+r()*.77);
  }
  c.restore();
}

export function insetBrick(c,w,h){
  const r=seed(8319);
  c.beginPath();c.moveTo(70,34);c.lineTo(w-70,34);c.lineTo(w-24,96);
  c.lineTo(w-24,h-96);c.lineTo(w-70,h-34);c.lineTo(70,h-34);
  c.lineTo(24,h-96);c.lineTo(24,96);c.closePath();c.clip();
  c.fillStyle='#976e62';c.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=5)for(let x=-10;x<w;x+=10){
    const d=r()*24+7*Math.sin(x*.017+y*.041)+4*r();
    c.fillStyle=`rgb(${159+d},${117+d},${98+d})`;
    c.fillRect(x+5*((y/5)%2),y,9.51,4.58);
  }
}

// A few surface-specific repairs and stains, before the old court receives
// the common grain and occlusion fields. Units are metres, not pixels.
export function wornConcrete(c,width,depth){
  const r=seed(11763);
  for(let i=0;i<495;i++){
    const x=(r()-.5)*width,z=(r()-.5)*depth;
    spot(c,x,z,.55+r()*2.6,.27+r()*1.21,.016+r()*.064);
  }
  for(let i=0;i<32;i++){
    let x=(r()-.5)*(width-3),y=-depth/2+3.85*(1+(r()*13|0));
    c.beginPath();c.moveTo(x,y);
    for(let j=0;j<21;j++){x+=(r()-.5)*.37;y+=r()*.128;c.lineTo(x,y)}
    c.strokeStyle='rgba(85,71,55,.54)';c.lineWidth=.018;c.stroke();
  }
}
