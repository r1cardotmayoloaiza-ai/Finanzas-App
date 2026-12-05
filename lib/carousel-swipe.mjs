export function swipeDirection(start,end){
 if(!start||!end)return 0;
 const dx=end.x-start.x,dy=end.y-start.y;
 if(Math.abs(dx)<=45||Math.abs(dx)<=Math.abs(dy)*1.2)return 0;
 return dx<0?1:-1;
}
