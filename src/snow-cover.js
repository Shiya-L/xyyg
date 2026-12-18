import {BufferGeometry,DataTexture,Float32BufferAttribute,Matrix4,Mesh,MeshLambertMaterial,RedFormat,NearestFilter,MathUtils} from 'three';

const maskBounds=[-304,-288,640,328];
const indoorGroup=/本机访客|十九班内景|高三（19）班|教室\s*·\s*示意|室内|Classroom Interior/i;
// Snow registers to the existing campus geometry, not to texture UVs.
// Neither the plaza override nor the hedge overlay has collision.
const branchVertex=`
  vec4 snowPoint=vec4(transformed,1.);
  #ifdef USE_BATCHING
    snowPoint=batchingMatrix*snowPoint;
  #endif
  #ifdef USE_INSTANCING
    snowPoint=instanceMatrix*snowPoint;
  #endif
  snowWorld=(modelMatrix*snowPoint).xyz;
`;
const coverFragment=`
  if(snowEnabled>.5){
    vec2 uv=(snowWorld.xz-vec2(-304.,-288.))/vec2(640.,328.);
    float roomCeiling=0.;
    if(snowWorld.y<10.&&all(greaterThanEqual(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
      roomCeiling=texture2D(snowShelter,uv).r*12.75;
    }
    if(roomCeiling==0.||snowWorld.y>roomCeiling){
      float slope=dot(normal,normalize(viewMatrix[1].xyz));
      // Clamp the spatial frequencies using the fragment footprint, so an
      // aerial view doesn't sparkle while the camera moves across subpx grain.
      vec2 xz=snowWorld.xz;
      float footprint=max(length(dFdx(xz)),length(dFdy(xz)));
      float detail=1.-smoothstep(.035,.27,footprint);
      float drift=sin(.64*xz.x+.42*xz.y)*cos(.78*xz.y-.19*xz.x);
      float powder=sin(13.2*xz.x+10.1*snowWorld.y)*cos(10.6*xz.y-11.4*snowWorld.y);
      float colorLight=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      // Foliage from the tiled kits also includes green mesh crowns. Give
      // these (and dedicated leaf cards) the same uneven caps as hedge leaves.
      float greenery=diffuseColor.g-max(diffuseColor.r,diffuseColor.b);
      float foliage=max(snowFoliage,smoothstep(.021,.082,greenery)*smoothstep(.32,.54,snowWorld.y));
      float cap=smoothstep(.60,.94,slope+drift*.071);
      float dust=smoothstep(.34,.83,slope+drift*.17+powder*.088*detail);
      float cover=mix(cap,dust,foliage);
      // The center square has actual independent strip meshes above the
      // stone material. Use the same WORLD-XZ snow color for both, with no
      // tile tint, underlying texture, joint, or stripe contribution.
      // This also covers painted lane strips, courts, low hardscape,
      // grass and exterior pavement. Interior/shelter filtering above is
      // independent of material and higher furniture/walls aren't ground.
      bool groundHeight=snowWorld.y>=-.75&&snowWorld.y<=.24;
      bool elevatedPavement=snowPaving>.5&&snowWorld.y>.24&&snowWorld.y<1.1;
      if((groundHeight||elevatedPavement)&&snowFoliage<.5&&slope>.56){
        // Flat snow replaces both the original material and its apparent
        // ground texture. Keep only broad real lighting/shadows, no generated
        // grain, crosshatch, drift bands or source bump/normal-map variations.
        diffuseColor.rgb=vec3(.866,.896,.927);
        normal=normalize(viewMatrix[1].xyz);
      }else{
        // The thin treatment on vertical features preserves structure;
        // low hedge spray cards must not show white inside the shrub.
        float pack=.87+.063*drift+.018*powder*detail;
        float tint=clamp(.69+.22*sqrt(max(0.,colorLight))+.025*drift+.029*powder*detail,0.,1.);
        vec3 fresh=tint*vec3(.94,.974,1.);
        float leaveLowBranchesGreen=mix(1.,smoothstep(1.25,1.65,snowWorld.y),snowFoliage);
        diffuseColor.rgb=mix(diffuseColor.rgb,fresh,cover*mix(pack,.91,foliage)*leaveLowBranchesGreen);
      }
    }
  }
`;
function makeShelter(rooms){
  const [x,z,w,d]=maskBounds,s=2,W=w*s,H=d*s;
  const data=new Uint8Array(W*H);
  for(const r of rooms){
    if(!Number.isFinite(r.x0)||!Number.isFinite(r.x1)||!Number.isFinite(r.z0)||!Number.isFinite(r.z1))continue;
    const x0=MathUtils.clamp(Math.ceil((r.x0-x)*s-.5),0,W-1),x1=MathUtils.clamp(Math.floor((r.x1-x)*s-.5),0,W-1);
    const z0=MathUtils.clamp(Math.ceil((r.z0-z)*s-.5),0,H-1),z1=MathUtils.clamp(Math.floor((r.z1-z)*s-.5),0,H-1);
    for(let j=z0;j<=z1;j++)data.fill(Math.ceil((r.ceiling??4.08)*20),j*W+x0,j*W+x1+1);
  }
  const texture=new DataTexture(data,W,H,RedFormat);
  texture.minFilter=texture.magFilter=NearestFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  return texture;
}
// One indexed overlay follows the outdoor hedge leaf-tip height field. Upper
// envelope = actual highest triangle at each (x,z), not shrub bounding-box
// top or a separate snow mound. Disconnected / steep neighbor samples never
// bridge foliage gaps. This mesh stays cosmetic, and is made only once.
const hedgeSnowSources=/^garden\/(?:hedge|hedge-leaf)$/;
export function makeHedgeSnow(sources){
  const step=.105,keyStride=8192,scale=1/step,height=new Map();
  const instance=new Matrix4(),m=new Matrix4();
  const key=(i,j)=>i+j*keyStride;
  for(const mesh of sources){
    const g=mesh.geometry,p=g.attributes.position,idx=g.index?.array;
    if(!p||!mesh.isInstancedMesh)continue;
    const vertices=new Float32Array(p.count*3),n=idx?.length??p.count;
    mesh.updateWorldMatrix(true,false);
    for(let k=0;k<mesh.count;k++){
      mesh.getMatrixAt(k,instance);m.multiplyMatrices(mesh.matrixWorld,instance);
      const e=m.elements;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=i*3;
        vertices[a]=e[0]*x+e[4]*y+e[8]*z+e[12];
        vertices[a+1]=e[1]*x+e[5]*y+e[9]*z+e[13];
        vertices[a+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
      }
      for(let i=0;i<n;i+=3){
        const a=3*(idx?idx[i]:i),b=3*(idx?idx[i+1]:i+1),c=3*(idx?idx[i+2]:i+2);
        const ax=vertices[a],az=vertices[a+2],bx=vertices[b],bz=vertices[b+2],cx=vertices[c],cz=vertices[c+2];
        const ay=vertices[a+1],by=vertices[b+1],cy=vertices[c+1];
        if(Math.max(ay,by,cy)<.25)continue;
        const x0=Math.ceil(Math.min(ax,bx,cx)*scale),x1=Math.floor(Math.max(ax,bx,cx)*scale);
        const z0=Math.ceil(Math.min(az,bz,cz)*scale),z1=Math.floor(Math.max(az,bz,cz)*scale);
        if(x0>x1||z0>z1)continue;
        const ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az,den=ux*vz-uz*vx;
        if(Math.abs(den)<1e-7)continue;
        for(let j=z0;j<=z1;j++)for(let ii=x0;ii<=x1;ii++){
          const dx=ii*step-ax,dz=j*step-az,u=(dx*vz-dz*vx)/den,v=(ux*dz-uz*dx)/den;
          if(u<-.0001||v<-.0001||u+v>1.0001)continue;
          const y=ay+u*(by-ay)+v*(cy-ay),id=key(ii,j);
          if(y>.25&&y>(height.get(id)??-Infinity))height.set(id,y);
        }
      }
    }
  }
  const positions=[],colors=[],tri=[],reused=new Map();
  const snowdrift=(x,z)=>.64*Math.sin(4.92*x+3.05*z)*Math.cos(2.73*x-7.15*z)+.38*Math.sin(8.4*x-10.1*z);
  function vertex(i,j,h){
    const k=key(i,j);if(reused.has(k))return reused.get(k);
    const x=i*step,z=j*step,l=snowdrift(x,z);
    let neighbors=0;
    for(const offset of [-1,1,-keyStride,keyStride]){
      const dh=height.get(k+offset);if(dh!==undefined&&Math.abs(dh-h)<.135)neighbors++;
    }
    const id=positions.length/3;
    const soft=MathUtils.smoothstep(neighbors,1,4);
    const raise=.025+soft*(.030+.019*l);
    positions.push(x,h+raise,z);
    const shade=.95+.031*l+.012*Math.cos(x*32.35+z*23.56);
    colors.push(shade,shade+.008,shade+.012);
    reused.set(k,id);return id;
  }
  function triangle(ax,az,bx,bz,cx,cz){
    const a=height.get(key(ax,az)),b=height.get(key(bx,bz)),c=height.get(key(cx,cz));
    if(a===undefined||b===undefined||c===undefined)return;
    if(Math.max(a,b,c)-Math.min(a,b,c)>.156)return;
    if(snowdrift((ax+bx+cx)*step/3,(az+bz+cz)*step/3)<-.46)return;
    tri.push(vertex(ax,az,a),vertex(bx,bz,b),vertex(cx,cz,c));
  }
  for(const k of height.keys()){
    const j=Math.round(k/keyStride),i=k-j*keyStride;
    triangle(i,j,i,j+1,i+1,j);
    triangle(i+1,j,i,j+1,i+1,j+1);
  }
  if(!tri.length)return null;
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(tri);g.computeVertexNormals();g.computeBoundingSphere();
  const overlay=new Mesh(g,new MeshLambertMaterial({vertexColors:true,color:0xf7faff}));
  overlay.name='雪天 · 灌木原叶冠积雪';
  overlay.receiveShadow=true;overlay.castShadow=false;
  return overlay;
}

export function createSnowCover(roots,rooms){
  const enable={value:0};
  const rootList=[...roots];
  let installed=false,hedgeOverlay=null,visitRoot=null;
  // Lazily attach the variant so the first sunny load does not compile extra
  // shaders or create a shelter texture. Toggling back only updates a uniform.
  function install(){
    const shelter={value:makeShelter(rooms)},modes=new WeakMap(),patched=new WeakSet(),hedges=[];
    function apply(mat,leaf){
      if(!mat||mat.transparent||!mat.depthWrite||!(mat.isMeshLambertMaterial||mat.isMeshPhongMaterial||mat.isMeshStandardMaterial))return mat;
      if(!modes.has(mat))modes.set(mat,{callback:mat.onBeforeCompile,cache:mat.customProgramCacheKey()});
      else if(patched.has(mat)&&leaf===1&&mat.userData.snowFoliage!==1){
        const original=mat;
        mat=mat.clone();
        modes.set(mat,modes.get(original));
      }
      if(patched.has(mat))return mat;
      const {callback,cache}=modes.get(mat);
      patched.add(mat);
      mat.userData.snowFoliage=leaf;
      mat.onBeforeCompile=function(shader,renderer){
        callback.call(this,shader,renderer);
        shader.uniforms.snowEnabled=enable;
        shader.uniforms.snowShelter=shelter;
        shader.uniforms.snowFoliage={value:leaf};
        shader.uniforms.snowPaving={value:Number(/^site-(?:asphalt|brick|concrete|grass|track|court)-/.test(cache))};
        shader.vertexShader='varying vec3 snowWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+branchVertex);
        shader.fragmentShader='varying vec3 snowWorld;\nuniform float snowEnabled,snowFoliage,snowPaving;\nuniform sampler2D snowShelter;\n'+
          shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+coverFragment);
      };
      mat.customProgramCacheKey=()=>cache+';world-space-snow-flat-4';
      mat.needsUpdate=true;
      return mat;
    }
    function visit(o){
      if(indoorGroup.test(o.name)||o.isSkinnedMesh||o.userData?.indoor||o.userData?.skipWeather)return;
      if(o.isMesh&&hedgeSnowSources.test(o.name))hedges.push(o);
      else if(o.isMesh){
        const leafy=/^garden\/(?:leaf-|hedge(?:$|-leaf))|leaf|crown|canopy_ foliage/i.test(o.name)?1:0;
        if(Array.isArray(o.material))o.material=o.material.map(m=>apply(m,leafy));
        else o.material=apply(o.material,leafy);
      }
      for(const child of o.children)visit(child);
    }
    visitRoot=visit;
    for(const root of rootList)visit(root);
    const parent=hedges[0]?.parent;
    if(parent){hedgeOverlay=makeHedgeSnow(hedges);if(hedgeOverlay)parent.add(hedgeOverlay)}
  }
  return {
    set(on){
      enable.value=Number(on);
      if(on&&!installed){installed=true;install()}
      if(hedgeOverlay)hedgeOverlay.visible=!!on;
    },
    addRoot(root){
      if(!root||rootList.includes(root))return;
      rootList.push(root);
      if(installed&&visitRoot)visitRoot(root);
    },
  };
}
