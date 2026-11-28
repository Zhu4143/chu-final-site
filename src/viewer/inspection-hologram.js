import * as THREE from 'three';
import { inspectionScanHeight } from './inspection-motion.js';
import { buildScanTargets } from './scan-field-data.js';

/** Moving cross-section lasers, digital rain and particles from the supplied surface. */
export function createInspectionHologram(surface, size, reducedMotion = false) {
  const group=new THREE.Group();group.name='Laser cross-section reconstruction';
  const scale=Math.max(size.x,size.y,size.z),resources=[];
  const intensity={value:1},time={value:0},scan={value:0};
  const height={value:size.y},active={value:0},pixelRatio={value:1};
  const laserLevel={value:0},rainLevel={value:0},resolution={value:new THREE.Vector2(1000,600)};
  let strength=1,seed=42839;
  const random=()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646;};
  const common={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false};
  function add(geometry,material,Kind=THREE.Mesh){
    const object=new Kind(geometry,material);object.frustumCulled=false;
    group.add(object);resources.push(geometry,material);return object;
  }
  // Fullscreen water owns the background. A model-sized atmosphere plane left a
  // hard rectangular glow patch when the water was dimmed or desaturated.
  const sheet=add(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    ...common,side:THREE.DoubleSide,
    uniforms:{uActive:active,uTime:time},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform float uActive;
      void main(){vec2 p=(vUv-.5)*2.;float edge=pow(max(0.,1.-abs(p.x)),.3)*exp(-p.y*p.y*5.);
        float line=exp(-p.y*p.y*140.);
        gl_FragColor=vec4(vec3(1.8,.52,.14),uActive*edge*(.065+line*.4));
        #include <colorspace_fragment>
      }`,
  }));
  sheet.rotation.x=-Math.PI/2;sheet.scale.set(size.x*1.35,Math.max(size.z*2.8,size.x*.48),1);sheet.renderOrder=3;
  // Keep the glow in the same world-space XZ plane as the reconstruction slice.
  // Bloom softens its projected light; the plane itself must never face the camera.
  const band=add(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    ...common,side:THREE.DoubleSide,uniforms:{uActive:active},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform float uActive;
      void main(){vec2 p=(vUv-.5)*2.;float light=exp(-p.y*p.y*6.)*pow(max(0.,1.-p.x*p.x),1.5);
        gl_FragColor=vec4(vec3(2.5,.95,.28),light*uActive*.43);
        #include <colorspace_fragment>
      }`,
  }));
  band.rotation.x=-Math.PI/2;
  band.scale.set(size.x*1.45,Math.max(size.z*2.8,size.x*.48),1);band.renderOrder=4;

  // Each lookup row is a real surface cross-section, ordered around its contour.
  const targets=buildScanTargets(surface,size),rayCount=targets.columns*3;
  const targetTexture=new THREE.DataTexture(targets.data,targets.columns,targets.rows,THREE.RGBAFormat,THREE.FloatType);
  targetTexture.minFilter=targetTexture.magFilter=THREE.NearestFilter;targetTexture.generateMipmaps=false;targetTexture.needsUpdate=true;resources.push(targetTexture);
  const corners=new Float32Array(rayCount*12),origins=new Float32Array(rayCount*12),rayIndices=new Float32Array(rayCount*4),raySeeds=new Float32Array(rayCount*4),indices=new Uint16Array(rayCount*6);
  const sources=[[-.96,.43,-.12],[0,.56,-.06],[.96,.49,-.12]].map(p=>p.map(v=>v*scale));
  for(let ray=0;ray<rayCount;ray++){
    const raySeed=random();
    for(let corner=0;corner<4;corner++){
      const vertex=ray*4+corner;corners.set([corner%2?1:-1,corner<2?0:1,0],vertex*3);
      origins.set(sources[ray%3],vertex*3);rayIndices[vertex]=Math.floor(ray/3);raySeeds[vertex]=raySeed;
    }
    const first=ray*4;indices.set([first,first+1,first+2,first+2,first+1,first+3],ray*6);
  }
  const rayGeometry=new THREE.BufferGeometry();rayGeometry.setAttribute('position',new THREE.BufferAttribute(corners,3));
  rayGeometry.setAttribute('aSource',new THREE.BufferAttribute(origins,3));rayGeometry.setAttribute('aIndex',new THREE.BufferAttribute(rayIndices,1));
  rayGeometry.setAttribute('aSeed',new THREE.BufferAttribute(raySeeds,1));rayGeometry.setIndex(new THREE.BufferAttribute(indices,1));
  const rays=add(rayGeometry,new THREE.ShaderMaterial({
    ...common,side:THREE.DoubleSide,
    uniforms:{uTargets:{value:targetTexture},uRows:{value:targets.rows},uColumns:{value:targets.columns},uHeight:height,uScan:scan,uTime:time,uLaser:laserLevel,uResolution:resolution},
    vertexShader:`attribute vec3 aSource;attribute float aIndex,aSeed;
      uniform sampler2D uTargets;uniform float uRows,uColumns,uHeight,uScan,uTime;uniform vec2 uResolution;
      varying float vSide,vAlong,vSeed;
      void main(){float row=clamp(uScan*1.09-.045,0.,1.)*(uRows-1.);float r=floor(row);
        vec3 low=texture2D(uTargets,vec2((aIndex+.5)/uColumns,(r+.5)/uRows)).xyz;
        vec3 high=texture2D(uTargets,vec2((aIndex+.5)/uColumns,(min(uRows-1.,r+1.)+.5)/uRows)).xyz;
        vec3 tip=mix(low,high,fract(row));tip.y=uHeight*(uScan*1.09-.545);
        vec3 source=aSource;source.x+=sin(uTime*.3+aSeed*7.)*uHeight*.004;
        vec4 a=projectionMatrix*modelViewMatrix*vec4(source,1.);vec4 b=projectionMatrix*modelViewMatrix*vec4(tip,1.);
        vec2 delta=(b.xy/max(.01,b.w)-a.xy/max(.01,a.w))*uResolution;
        vec2 side=normalize(vec2(-delta.y,delta.x)+vec2(.0001));vec4 p=mix(a,b,position.y);
        p.xy+=side*position.x*2.5/uResolution*p.w*2.;
        gl_Position=min(a.w,b.w)>.05?p:vec4(2.,2.,2.,1.);vSide=position.x;vAlong=position.y;vSeed=aSeed;
      }`,
    fragmentShader:`uniform float uLaser,uTime;varying float vSide,vAlong,vSeed;
      void main(){float core=exp(-vSide*vSide*55.);float halo=pow(1.-abs(vSide),2.)*.1;
        float pulse=pow(max(0.,sin(vAlong*19.-uTime*2.+vSeed*30.)),8.);
        float power=(.17+pulse*.12)*(.7+vSeed*.3)*(.4+.6*vAlong);
        gl_FragColor=vec4(mix(vec3(2.1,.32,.07),vec3(2.6,1.7,.85),core*.6),(core+halo)*power*uLaser);
        #include <colorspace_fragment>
      }`,
  }));rays.renderOrder=3;

  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ<>+=/[]{}:;?';
  const atlas=document.createElement('canvas');atlas.width=512;atlas.height=384;
  const context=atlas.getContext('2d');context.fillStyle='#fff';context.font='bold 37px monospace';context.textAlign='center';context.textBaseline='middle';
  for(let i=0;i<alphabet.length;i++)context.fillText(alphabet[i],i%8*64+32,Math.floor(i/8)*64+32);
  const glyphs=new THREE.CanvasTexture(atlas);glyphs.generateMipmaps=false;glyphs.minFilter=THREE.LinearFilter;resources.push(glyphs);
  const columns=42,rows=24,rainPositions=new Float32Array(columns*rows*3),rainData=new Float32Array(columns*rows*4);
  for(let col=0;col<columns;col++){
    const depth=scale*(.35+random()*.35),speed=.15+random()*.18,columnSeed=random();
    for(let row=0;row<rows;row++){
      const index=col*rows+row;rainPositions.set([((col+.5)/columns-.5)*scale*3.15,0,depth],index*3);
      rainData.set([row/rows,speed,columnSeed,Math.floor(random()*alphabet.length)],index*4);
    }
  }
  const rainGeometry=new THREE.BufferGeometry();rainGeometry.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));rainGeometry.setAttribute('aData',new THREE.BufferAttribute(rainData,4));
  const rain=add(rainGeometry,new THREE.ShaderMaterial({
    ...common,uniforms:{uTime:time,uRain:rainLevel,uScale:{value:scale},uPixelRatio:pixelRatio,uAtlas:{value:glyphs}},
    vertexShader:`attribute vec4 aData;uniform float uTime,uScale,uPixelRatio;varying float vGlyph,vAlpha;
      void main(){vec3 p=position;float cycle=fract(aData.x-uTime*aData.y*.11+aData.z);p.y=(cycle-.5)*uScale*2.25;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(41.*uScale/max(uScale,-mv.z),18.,28.)*uPixelRatio;
        float head=fract(aData.x+aData.z+uTime*aData.y*.13);
        float edge=.24+.76*smoothstep(.2,.65,abs(p.x)/uScale);
        vAlpha=(.13+pow(head,4.)*.87)*edge;vGlyph=aData.w;
      }`,
    fragmentShader:`uniform sampler2D uAtlas;uniform float uRain;varying float vGlyph,vAlpha;
      void main(){vec2 cell=vec2(mod(vGlyph,8.),5.-floor(vGlyph/8.));vec2 uv=(cell+vec2(gl_PointCoord.x,1.-gl_PointCoord.y))/vec2(8.,6.);
        float ink=texture2D(uAtlas,uv).a;gl_FragColor=vec4(vec3(1.6,.42,.1),ink*vAlpha*uRain);
        #include <colorspace_fragment>
      }`,
  }),THREE.Points);rain.renderOrder=-2;

  const dustCount=4800,positions=new Float32Array(dustCount*3),seeds=new Float32Array(dustCount);
  for(let i=0;i<dustCount;i++){
    const sample=Math.floor(random()*surface.count);
    positions.set([surface.getX(sample),surface.getY(sample),surface.getZ(sample)],i*3);seeds[i]=random();
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));
  const dust=add(geometry,new THREE.ShaderMaterial({
    ...common,uniforms:{uTime:time,uStrength:intensity,uScan:scan,uHeight:height,uActive:active,uPixelRatio:pixelRatio},
    vertexShader:`attribute float aSeed;uniform float uTime,uScan,uHeight,uActive,uPixelRatio,uStrength;
      varying float vAlpha;
      void main(){float front=uHeight*(uScan*1.09-.545);
        float zone=exp(-pow((position.y-front)/(uHeight*.045),2.));
        vec3 p=position;float drift=fract(aSeed+uTime*.16);
        p.y+=zone*drift*uHeight*.07;p.x+=sin(aSeed*92.+drift*4.)*zone*uHeight*.02;
        p.z+=cos(aSeed*64.)*zone*uHeight*.035;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((1.2+aSeed)*5./max(.5,-mv.z),1.,3.2)*uPixelRatio;
        float trail=sin(drift*3.14159);
        vAlpha=uActive*zone*trail*.9+uStrength*(uScan>=.99999?.018:0.);
      }`,
    fragmentShader:`varying float vAlpha;
      void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
        gl_FragColor=vec4(vec3(1.,.48,.18),pow(1.-r,1.6)*vAlpha);
        #include <colorspace_fragment>
      }`,
  }),THREE.Points);dust.renderOrder=2;
  return{
    group,dustCount,rayCount,rainCount:columns*rows,
    update(dt,elapsed,{enabled,focused,frame,camera,dpr,width,height:cssHeight,opacity=1}){
      const goal=enabled?(focused?.12:1):0;
      strength+=(goal-strength)*(1-Math.exp(-Math.max(0,dt)/.28));
      if(Math.abs(strength-goal)<.0005)strength=goal;
      const field=strength*opacity*(1-THREE.MathUtils.smoothstep(frame.scatter??0,.08,.85));
      intensity.value=field;scan.value=frame.scan;
      active.value=(frame.scanning?(frame.scan>.001?1:0):.24)*field;
      laserLevel.value=frame.rays*field;rainLevel.value=frame.rain*field;
      resolution.value.set(Math.max(1,width),Math.max(1,cssHeight));
      time.value=reducedMotion?0:elapsed;pixelRatio.value=dpr;
      group.visible=field>.001||active.value>0;
      const y=inspectionScanHeight(size.y,frame.scanning?frame.scan:frame.sweep);
      sheet.position.y=y;sheet.visible=frame.scanning&&active.value>0;
      band.position.set(0,y,0);band.visible=active.value>0;
      return field;
    },
    dispose(){resources.forEach(resource=>resource.dispose());group.clear();},
  };
}
