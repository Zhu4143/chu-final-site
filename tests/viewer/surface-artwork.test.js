import test from 'node:test';
import assert from 'node:assert/strict';
import { artworkSample } from '../../src/viewer/surface-artwork.js';
import { artifacts } from '../../src/viewer/catalog.js';
import { existsSync } from 'node:fs';

const art=artifacts.find(item=>item.id==='lacquer-craft-reference').model.surfaceArtwork;
test('supplied front and back artwork stays on its own panel and excludes the frame and opposite face',()=>{
  for(const [name,normal] of [['front',1],['back',-1]]){
    const face=art[name],point={x:face.rect[0]+face.rect[2]*.5,y:face.depth,z:-(face.rect[1]+face.rect[3]*.5)};
    assert.equal(artworkSample(face,point,normal,name==='back').mask,1);
    assert.equal(artworkSample(face,point,-normal,name==='back'),null);
    assert.equal(artworkSample(face,{...point,x:face.rect[0]-.01},normal,name==='back'),null);
    assert.equal(artworkSample(face,{...point,y:face.depth+face.tolerance*2},normal,name==='back'),null);
    assert.ok(existsSync(new URL(`../../public${face.url}`,import.meta.url)));
  }
  // The rear board has a slightly offset outer lip; cover it without painting the cross brace.
  assert.equal(artworkSample(art.back,{x:-.164,y:-.0364,z:-.75},-1,true).mask,1);
  assert.equal(artworkSample(art.back,{x:.166,y:-.0493,z:-.5},-1,true),null);
  assert.equal(artworkSample(art.back,{x:0,y:-.0406,z:-.5},-1,true),null);
});
test('artwork crop omits the white surround, keeps the top upright, and mirrors only the reverse side',()=>{
  for(const [name,normal] of [['front',1],['back',-1]]){
    const face=art[name],point={x:face.rect[0]+face.rect[2]*.25,y:face.depth,z:-(face.rect[1]+face.rect[3]*.75)};
    const sample=artworkSample(face,point,normal,name==='back');
    assert.ok(Math.abs(sample.u-(face.crop[0]+face.crop[2]*(name==='back'?.75:.25)))<1e-9);
    assert.ok(Math.abs(sample.v-(face.crop[1]+face.crop[3]*.25))<1e-9);
    assert.ok(sample.u>0&&sample.u<1&&sample.v>0&&sample.v<1);
  }
});
