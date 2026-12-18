// Local, non-combat walking conditions. No death/reset, and no interactions with other players.
const cap=(n,a,b)=>Math.min(b,Math.max(a,n));
export function createVitals(changed=()=>{},low=()=>{}){
 let fullness=100,health=100,last='',warned=false,previousY=null,peakY=null,wasAirborne=false,previousEpoch=null;
 const resetSample=()=>{previousY=peakY=null;wasAirborne=false;};
 function sampleFall({feetY,airborne=false,protectedMovement=false,epoch}={}){
   if(protectedMovement||!Number.isFinite(feetY)||previousEpoch!==epoch){
     resetSample();previousEpoch=epoch;
     if(protectedMovement||!Number.isFinite(feetY))return 0;
   }
   let drop=0;
   if(airborne){
     if(!wasAirborne)peakY=previousY??feetY;
     peakY=Math.max(peakY,feetY);wasAirborne=true;
   }else if(wasAirborne){
     drop=peakY-feetY;wasAirborne=false;peakY=null;
   }else if(previousY!==null){
     // A walk surface can end at a ledge. Isolated changes count, never accumulated stair steps.
     drop=previousY-feetY;
   }
   previousY=feetY;
   if(drop<=1.05)return 0;
   const damage=Math.min(health-38,cap(Math.round((drop-1.05)*5),2,24));
   health-=damage;show();return damage;
 }
 function show(){const view=[Math.round(health),Math.round(fullness)],k=view.join('/');if(k!==last){last=k;changed(view);}return view;}
 return {read:show,sampleFall,step(dt,walking){
   if(!walking||!Number.isFinite(dt)||dt<=0)return false;
   const before=last;fullness=cap(fullness-.054*dt,0,100);
   if(fullness<18){health=Math.max(Math.min(health,78),health-.021*dt);if(!warned){warned=true;low();}}
   else if(fullness>=62)health=Math.min(health+.17*dt,100);
   show();return before!==last;
 },eat(amount){
   if(!Number.isFinite(amount)||amount<=0)return;
   fullness=cap(fullness+amount,0,100);
   if(fullness>=18)warned=false;
   if(fullness>=62)health=Math.min(health+4,100);
   show();
 }};
}
