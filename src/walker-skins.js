export const SKIN_OPTIONS=Object.freeze({
  classic:'经典史蒂夫', summer:'蓝白夏装', winter:'红蓝冬装'
});
export const normalizeSkin=value=>Object.hasOwn(SKIN_OPTIONS,value)?value:'classic';

// Paint only the clothing shown in the references; back panels are inferred.
export function paintUniform(fill,base,kind,face,side,style,skinTone){
  const summer=style==='summer', blue='#8ec5de', white='#eef2f7', seam='#aec5d3';
  const navy='#233758', red='#9f2634', darkRed='#721b28';
  const inner='#172942', light='#f1efed', sole='#bdc3ca';
  const front=face===5, outer=face===(side===1?0:1);
  function collar(c){
    fill(0,0,16,2,c);
    fill(4,2,2,1,c);fill(10,2,2,1,c);
  }
  function badge(){
    fill(11,5,3,2,'#f4cf90');fill(12,4,1,4,'#f4cf90');
    fill(12,5,1,2,summer?'#b74562':'#d9625e');
  }
  if(kind==='body'){
    base(summer?white:red,.007);
    if(summer){
      if(front||face===4){
        fill(3,3,10,13,blue);
        fill(3,3,1,13,'#a8d4e5');
        fill(12,4,1,12,'#78adc8');
        fill(4,15,8,1,'#80b6cc');
      }
      if(front){collar(white);fill(6,2,4,1,skinTone);fill(7,3,2,2,'#294059');fill(8,3,1,1,'#cfdae6');badge()}
      else if(face===0||face===1)fill(7,3,1,12,seam);
    }else{
      fill(0,15,16,1,darkRed);
      if(front){
        collar(inner);fill(6,2,4,1,'#571825');fill(7,3,2,13,darkRed);
        fill(8,4,1,12,'#46232c');fill(8,4,1,1,'#e1b7a3');badge();
        fill(2,11,3,1,'#c55760');fill(11,11,3,1,'#c55760');
      }else if(face===4){
        fill(4,0,8,2,inner);fill(5,2,6,2,darkRed);
        fill(0,13,1,2,'#84212e');fill(15,13,1,2,'#84212e');
      }
    }
  }else if(kind==='arm'){
    base(summer?skinTone:navy,.008);
    if(summer&&face===2){
      // The top of the upper arm is the shoulder, not a vertical sleeve.
      base(white,.006);
    }else if(summer&&face!==3){
      fill(0,0,16,6,white);fill(0,6,16,1,blue);fill(0,7,16,1,'#d9e6ee');
      if(outer)fill(7,1,1,5,'#c5d8e8');
    }else if(!summer){
      if(face===3)fill(0,0,16,16,skinTone);
      else{
        fill(0,0,16,3,red);fill(0,3,16,1,'#883047');
        fill(0,12,16,2,inner);fill(0,14,16,2,skinTone);
        if(outer){fill(7,5,2,1,'#c1c9d9');fill(8,7,1,3,'#8e9db8')}
      }
    }
  }else{
    base(summer?'#252732':navy,.008);
    if(!summer&&outer&&face!==2&&face!==3){
      fill(6,0,2,kind==='leg'?13:kind==='shin'?11:16,'#b6b8c4');
      fill(8,0,1,kind==='leg'?13:kind==='shin'?11:16,'#374a69');
    }
    if(kind!=='thigh'){
      if(face===3){fill(0,0,16,16,sole);fill(2,3,12,10,'#d2d1ce')}
      else if(face!==2){
        const top=kind==='shin'?11:13;
        fill(0,top,16,16-top,light);fill(0,15,16,1,sole);
        if(front)fill(4,top,8,1,'#cdd0d3');
      }
    }
  }
}
