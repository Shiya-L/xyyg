// Local photographic comparisons. These are camera fits, not site surveys.
// Ordinary starts, shared URLs, multiplayer and published pages ignore them.
const poses={
  'entry-photo':{p:[34.6999745,2.1353836,-21.2581452],yaw:.95207837,pitch:.24734272,roll:.01849772,fov:55.93272},
  'entry-plan':{p:[0,39,-40.2],look:[0,0,-40.21],fov:20},
  'entry-angle':{p:[12.4,7.4,-24.3],look:[-1.3,1.2,-40.28],fov:40},
  'entry-read':{p:[-1.86,1.63,-36.2],look:[-7.82,1.28,-41.05],fov:43},
  'white-arcade':{p:[127.8,1.64,-43.22],look:[92.0,6.3,-49.7],fov:65},
  'white-plinth':{p:[80.64,1.51,-47.72],look:[83.96,.77,-49.8],fov:58},
  'track-plan':{p:[-217.5,329,-132],look:[-217.5,0,-133],fov:46},
  'red-court':{p:[-59,3.3,-77],look:[-121,8,-78.2],fov:59},
  'class19-white':{p:[80.21,1.47,-96.70],look:[83.23,1.15,-97.05],fov:42},
  'class19-white-side':{p:[81.38,1.58,-99.47],look:[83.23,1.31,-97.05],fov:58},
};
export function applyReview(camera,name){
  const pose=poses[name];if(!pose)return;
  camera.position.set(...pose.p);camera.fov=pose.fov;camera.near=.15;
  if(pose.look)camera.lookAt(...pose.look);
  else camera.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ');
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}
