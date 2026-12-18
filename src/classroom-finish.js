import {Color,MeshLambertMaterial} from 'three';

// Paint only existing faces. No geometry, door, collision or floor changes.
// The stock infill and Blender inserts use the same finish on the arcade side.
const palette={skirt:new Color(0xd6d7cc),plaster:new Color(0xeeeae0),head:new Color(0xf3efe5)};
const cache=new WeakMap();
function style(material,stock){
  material.name=stock?'Teaching arcade · existing solid wall finish':'Existing ground-floor classroom · interior and arcade finish';
  material.onBeforeCompile=s=>{
    s.uniforms.classSkirt={value:palette.skirt};
    s.uniforms.classPlaster={value:palette.plaster};
    s.uniforms.classHead={value:palette.head};
    s.vertexShader=s.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 classPoint;\nvarying vec3 classFace;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nclassPoint = position;\nclassFace=normal;');
    s.fragmentShader=s.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 classPoint;\nvarying vec3 classFace;\nuniform vec3 classSkirt;\nuniform vec3 classPlaster;\nuniform vec3 classHead;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float clsHeight = ${stock?'(classPoint.y + 0.5)*3.88':'classPoint.y + 0.15'};
        if(classFace.z>.94 ${stock?'':'&& classPoint.z>5.96'}){
          vec3 clsPaint = mix(classSkirt,classPlaster,smoothstep(.88,.90,clsHeight));
          clsPaint=mix(clsPaint,classHead,smoothstep(3.35,3.37,clsHeight));
          diffuseColor.rgb=mix(diffuseColor.rgb,clsPaint,.88);
        }`);
    if(!stock)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      bool clsCeiling=classFace.y<-.94 && classPoint.y>3.69;
      bool clsInside=(abs(classPoint.x)>5.72 && classPoint.x*classFace.x < -4.7)
        || (abs(classPoint.z)>5.73 && classPoint.z*classFace.z < -4.7);
      // Restrained light bounce only, with no texture that suggests a window or opening.
      if(clsCeiling) totalEmissiveRadiance += diffuseColor.rgb*.145;
      else if(clsInside) totalEmissiveRadiance += diffuseColor.rgb*.055;`);
  };
  material.customProgramCacheKey=()=>stock?'classroom-wall-finish-stock-v1':'classroom-wall-finish-native-v1';
  return material;
}

export function makeStockClassroomFinish(){
  return style(new MeshLambertMaterial(),true);
}

export function nativeClassroomFinish(object){
  if(!/^Architecture[ _/]+(?:wall|base)$/.test(object.name))return object.material;
  const found=cache.get(object.material);
  if(found)return found;
  const m=style(object.material.clone(),false);
  cache.set(object.material,m);
  return m;
}
