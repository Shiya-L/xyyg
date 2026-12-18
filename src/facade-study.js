import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import meshData from '../blender/exterior-facade-study/facade-study-runtime.glb';

export function bindFacadeStudy({beforeOpen, afterClose}){
  const id=s=>document.getElementById(s);
  const button=id('facade-study-open'),dialog=id('facade-study-dialog');
  const host=id('facade-study-stage'),status=id('facade-study-status'),reset=id('facade-study-reset');
  let load=null,render=null,watch=null;
  const setup=async()=>{
    const bytes=await new Response(new Blob([meshData]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const {scene:model}=await new GLTFLoader().parseAsync(bytes,'');
    const bounds=new T.Box3().setFromObject(model);
    if(bounds.isEmpty())throw Error('empty study');
    const center=bounds.getCenter(new T.Vector3()), size=bounds.getSize(new T.Vector3());
    model.position.set(-center.x,-bounds.min.y,-center.z);
    const scene=new T.Scene();
    scene.background=new T.Color('#c5d2db');
    scene.add(model);
    const hemi=new T.HemisphereLight(0xe1edff,0x746158,2.7);
    const key=new T.DirectionalLight(0xffedda,2.45);
    key.position.set(-3.8,8,6);
    scene.add(hemi,key);
    // Neutral backing is a presentation surface, not world geometry.
    const floor=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshStandardMaterial({color:0x91a4aa,roughness:.94}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.018;scene.add(floor);
    const camera=new T.PerspectiveCamera(37,1,.085,150);
    const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
    renderer.domElement.setAttribute('aria-label','橙柱米墙和凹入窗格的三维模型');
    host.prepend(renderer.domElement);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enablePan=false;controls.minDistance=4;controls.maxDistance=26;
    controls.minPolarAngle=.70;controls.maxPolarAngle=1.58;
    controls.minAzimuthAngle=-1.16;controls.maxAzimuthAngle=1.16;
    const draw=()=>{
      if(!dialog.open)return;
      const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera);
    };
    reset.onclick=()=>{
      const portrait=host.clientWidth/Math.max(1,host.clientHeight)<1;
      camera.position.set(size.x*.34,size.y*.70,Math.max(10,size.x*(portrait?1.91:1.35)));
      controls.target.set(0,size.y*.48,0);
      controls.update();draw();
    };
    controls.addEventListener('change',draw);
    reset.onclick();
    watch=new ResizeObserver(draw);watch.observe(host);
    status.hidden=true;host.dataset.ready='true';
    return draw;
  };
  button.onclick=async()=>{
    beforeOpen();dialog.showModal();
    if(!load)load=setup().catch(e=>{status.textContent='此设备没有加载出 3D 样片。';console.warn('Facade study unavailable',e);return null;});
    render=await load;render?.();
  };
  dialog.addEventListener('close',afterClose);
}
