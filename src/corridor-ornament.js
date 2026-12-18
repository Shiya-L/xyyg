import {Color,MeshStandardMaterial} from 'three';

// Finish endpoints sampled from native Blender's decorative plaster, coping
// and shallow silver paint only. No mesh, photos, topology or site placement.
const recipe={
  plaster:[0xcececa,0xeaeae4,.72,0],
  coping:[0xbfc1bc,0xd0d2cd,.72,0],
  silver:[0xa1a7a4,0xc0c2be,.36,.48]
};
function surface(key){
  const [low,high,roughness,metalness]=recipe[key];
  const mat=new MeshStandardMaterial({roughness,metalness,name:'Existing arcade ornament / '+key});
  // A very faint wall-scale tint. The original mesh normals, dimensions and
  // shadow settings remain the ones supplied by the existing campus scene.
  mat.onBeforeCompile=shader=>{
    shader.uniforms.ornamentLow={value:new Color(low)};
    shader.uniforms.ornamentHigh={value:new Color(high)};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 ornamentPosition;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec4 ornamentSource=vec4(position,1.0);
        #ifdef USE_INSTANCING
          ornamentSource=instanceMatrix*ornamentSource;
        #endif
        ornamentPosition=(modelMatrix*ornamentSource).xyz;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 ornamentPosition;\nuniform vec3 ornamentLow;\nuniform vec3 ornamentHigh;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float ornamentCloud=.72+.11*sin(dot(ornamentPosition,vec3(3.11,1.87,5.07)))
          +.065*sin(dot(ornamentPosition,vec3(10.27,11.07,-6.29)));
        diffuseColor.rgb*=mix(ornamentLow,ornamentHigh,ornamentCloud);`);
  };
  mat.customProgramCacheKey=()=> 'native-colour-arcade-ornament-v1';
  return mat;
}
export function corridorOrnament(k){
  const materials=Object.fromEntries(Object.keys(recipe).map(key=>[key,surface(key)]));
  const box=(key,x,y,z,w,h,d,cast=true)=>k.box(x,y,z,w,h,d,0xffffff,0,cast,materials[key]);
  return {box,silver:materials.silver};
}
