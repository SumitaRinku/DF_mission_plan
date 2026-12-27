// 图标编号可能复用。保留各自的名称、类别、品质和可选的核对说明。
const qualities=['白色','绿色','蓝色','紫色','金色','红色','7级'];
function taskItems(category,minimum){
  const floor=qualities.indexOf(minimum);
  if(floor<0)return [];
  return ITEMS.filter(([,,c,q,note])=>!note&&c===category&&qualities.indexOf(q)>=floor);
}
