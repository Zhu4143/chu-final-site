/** Precompute cross-sections once; moving laser tips then use a tiny GPU lookup. */
export function buildScanTargets(surface, size, rows = 96, columns = 240) {
  if (!surface?.count || !(size.y > 0) || rows < 2 || columns < 1) throw new Error('扫描截面缺少有效表面');
  const bins = Array.from({length:rows},()=>[]);
  for(let i=0;i<surface.count;i++) {
    const row=Math.max(0,Math.min(rows-1,Math.round((surface.getY(i)/size.y+.5)*(rows-1))));
    bins[row].push(i);
  }
  const data=new Float32Array(rows*columns*4);
  for(let row=0;row<rows;row++) {
    let candidates=[];
    for(let radius=0;radius<rows&&!candidates.length;radius++) {
      const low=Math.max(0,row-radius),high=Math.min(rows-1,row+radius);
      for(let r=low;r<=high;r++) candidates.push(...bins[r]);
    }
    candidates.sort((a,b)=>Math.atan2(surface.getZ(a)/Math.max(.001,size.z),surface.getX(a)/Math.max(.001,size.x))-
      Math.atan2(surface.getZ(b)/Math.max(.001,size.z),surface.getX(b)/Math.max(.001,size.x)));
    for(let col=0;col<columns;col++) {
      const sample=candidates[Math.min(candidates.length-1,Math.floor((col+.5)/columns*candidates.length))];
      const offset=(row*columns+col)*4;
      data[offset]=surface.getX(sample);data[offset+1]=(row/(rows-1)-.5)*size.y;
      data[offset+2]=surface.getZ(sample);data[offset+3]=1;
    }
  }
  return {data,rows,columns};
}
