import * as T from 'three';

// Baked in Blender from an authored 2.56 m panel; not a photograph.
export async function loadExteriorBrickMap(brickSwatch,brickNormal){
  try{
    const loader=new T.TextureLoader();
    const [map,normal]=await Promise.all([loader.loadAsync(brickSwatch),loader.loadAsync(brickNormal).catch(()=>null)]);
    map.name='Blender clay pavers';map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
    if(normal){normal.colorSpace=T.NoColorSpace;normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.anisotropy=4;}
    return {map,normal};
  }catch(e){console.warn('外观砖地退回原材质',e);return null;}
}
export function exteriorBrickMaterial({map,normal}){
  const material=new T.MeshStandardMaterial({map,normalMap:normal,normalScale:new T.Vector2(.22,.22),roughness:.86,metalness:0});
  material.name='旧陶红错缝小砖 · Blender';
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n#ifdef USE_INSTANCING\nvMapUv=(instanceMatrix*vec4(position,1.)).xz*vec2(1.,-1.)/2.56;\n#ifdef USE_NORMALMAP\nvNormalMapUv=vMapUv;\n#endif\n#endif');
  };
  material.customProgramCacheKey=()=>'2.56';
  return material;
}
