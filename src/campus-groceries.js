// Game prices in local campus coins, not claims about the real school's stock/prices.
const F=(name,category,cost,stamina,waste,unit,form='snack')=>Object.freeze({name,category,cost,stamina,waste,unit,form,max:8});
export const GROCERIES=Object.freeze({
 burger:F('鸡肉汉堡','meal',8,36,'wrapper','个'),
 yogurt:F('杯装酸奶','drink',4,16,'cupWaste','杯','drink'),
 sandwich:F('三明治','meal',6,28,'wrapper','份'),
 onigiri:F('饭团','meal',4,24,'wrapper','个'),
 bread:F('面包','meal',3,18,'wrapper','个'),
 noodles:F('桶装方便面','meal',5,30,'bowlWaste','桶'),
 sausage:F('火腿肠','snack',2,12,'wrapper','根'),
 egg:F('茶叶蛋','snack',2,12,'eggWaste','个'),
 corn:F('玉米','snack',3,16,'cobWaste','根'),
 milk:F('盒装纯牛奶','drink',4,16,'cartonWaste','盒','drink'),
 water:F('瓶装矿泉水','drink',2,3,'bottle','瓶','drink'),
 juice:F('橙汁','drink',3,12,'cartonWaste','盒','drink'),
 tissueXiang:F('心相印抽纸','supply',3,0,null,'包','supply'),
 tissueCsoft:F('洁柔抽纸','supply',4,0,null,'包','supply'),
 cola:F('可乐','drink',3,12,'bottle','瓶','drink'),
 lemonSoda:F('雪碧','drink',3,10,'bottle','瓶','drink'),
 icedTea:F('冰红茶','drink',3,12,'bottle','瓶','drink')
});
export const GROCERY_WASTE=Object.freeze({
 cupWaste:{name:'空酸奶杯',max:8},bowlWaste:{name:'空面桶',max:8},cartonWaste:{name:'空饮料盒',max:8},
 eggWaste:{name:'蛋壳',max:8},cobWaste:{name:'玉米芯',max:8}
});
// No store stock cap in the campus sandbox. Shop entries still own their per-session counts.
export const SHOP_STOCK=Object.freeze({
 indoor:Object.freeze({burger:Infinity,yogurt:Infinity,sandwich:Infinity,onigiri:Infinity,bread:Infinity,milk:Infinity,water:Infinity,juice:Infinity,sausage:Infinity,egg:Infinity,noodles:Infinity,corn:Infinity,tissueXiang:Infinity,tissueCsoft:Infinity,cola:Infinity,lemonSoda:Infinity,icedTea:Infinity})
});

// Stock and wallet/slots change only after a successful purchase.
export function purchaseShelfItem(pack,left,kind,qty=1){
 if(!Object.hasOwn(left,kind)||!(left[kind]>0))return {ok:false,reason:"这件商品已售完"};
 if(!Number.isSafeInteger(qty)||qty<1)return {ok:false,reason:"购买数量无效"};
 if(qty>left[kind])return {ok:false,reason:"库存不足，请减少数量"};
 const result=pack.purchase(kind,qty);
 if(result.ok&&left[kind]!==Infinity)left[kind]-=qty;
 return result;
}
