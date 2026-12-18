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
 water:F('瓶装水','drink',2,3,'bottle','瓶','drink'),
 juice:F('橙汁','drink',3,12,'cartonWaste','盒','drink')
});
export const GROCERY_WASTE=Object.freeze({
 cupWaste:{name:'空酸奶杯',max:8},bowlWaste:{name:'空面桶',max:8},cartonWaste:{name:'空饮料盒',max:8},
 eggWaste:{name:'蛋壳',max:8},cobWaste:{name:'玉米芯',max:8}
});
// Independent per-session shelf counts. No inventory is repurposed on purchase.
export const SHOP_STOCK=Object.freeze({
 indoor:Object.freeze({burger:8,yogurt:16,sandwich:8,onigiri:10,bread:12,milk:16,water:24,juice:12,sausage:16,egg:12,noodles:10,corn:10})
});
