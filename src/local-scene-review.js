// Local photographic comparisons. These are camera fits, not site surveys.
// Ordinary starts, shared URLs, multiplayer and published pages ignore them.
const poses={
  'entry-photo':{p:[34.6999745,2.1353836,-21.2581452],yaw:.95207837,pitch:.24734272,roll:.01849772,fov:55.93272},
  'entry-plan':{p:[31,30,-13],look:[12,1,-41],fov:49},
  'white-arcade':{p:[127.8,1.64,-43.22],look:[92.0,6.3,-49.7],fov:65},
  'white-plinth':{p:[80.64,1.51,-47.72],look:[83.96,.77,-49.8],fov:58},
  'track-plan':{p:[-217.5,329,-132],look:[-217.5,0,-133],fov:46},
  'red-court':{p:[-59,3.3,-77],look:[-121,8,-78.2],fov:59},
};
export function applyReview(camera,name){
  const pose=poses[name];if(!pose)return;
  camera.position.set(...pose.p);camera.fov=pose.fov;camera.near=.15;
  if(pose.look)camera.lookAt(...pose.look);
  else camera.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ');
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}
