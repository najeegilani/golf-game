// The title as real letters that stand on the course and cast one long shadow.
// buildLogo(THREE) -> Group. Origin = middle of the ground line, faces +z, `userData.width` units wide
// (about 10.7). Stand it on flat turf facing the camera, sun BEHIND it and to the right (elevation 18-26deg)
// (raise `step` if Golf overlaps Shadow from a low camera) so the shadow rakes towards the viewer. Works with any shadow-casting light.
import data from './ui_logo_data.js';
export function buildLogo(THREE,{scale=1,step=5}={}){
  const root=new THREE.Group();root.name='logo';
  const S=2.55/1000,total=data.Shadow.w*S;
  // word, size, lift, shift right, step towards the viewer, palette
  const rows=[['Long',1.08,2.02,0,0,0],['Shadow',1,0,0,0,0],['Golf',.62,0,total-data.Golf.w*S*.62-.5,step,1]];
  const face=()=>new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,fog:false});
  const edge=c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.22,roughness:.65,fog:false});
  const pal=[{f:face(),e:edge('#e2622f'),lo:'#ffd9ab',hi:'#fffaf0'},{f:face(),e:edge('#8d2f14'),lo:'#ff7a3d',hi:'#ffa468'}];
  for(const [word,k,y,dx,z,p] of rows){
    const g=new THREE.Group();g.name=word;const P=pal[p],lo=new THREE.Color(P.lo),hi=new THREE.Color(P.hi),c=new THREE.Color();
    for(const cmds of data[word].g){
      const sp=new THREE.ShapePath();
      for(const [t,...v] of cmds){
        if(t==='M')sp.moveTo(...v);else if(t==='L')sp.lineTo(...v);
        else if(t==='Q')sp.quadraticCurveTo(...v);else if(t==='C')sp.bezierCurveTo(...v);}
      const geo=new THREE.ExtrudeGeometry(sp.toShapes(false),{depth:170,curveSegments:7,bevelEnabled:true,bevelThickness:20,bevelSize:12,bevelOffset:-5,bevelSegments:2});
      const pos=geo.attributes.position,col=new Float32Array(pos.count*3);
      for(let i=0;i<pos.count;i++){c.lerpColors(lo,hi,Math.min(1,Math.max(0,pos.getY(i)/720)));c.toArray(col,i*3);}
      geo.setAttribute('color',new THREE.BufferAttribute(col,3));
      const m=new THREE.Mesh(geo,[P.f,P.e]);m.castShadow=true;m.receiveShadow=false;g.add(m);
    }
    g.scale.setScalar(S*k);g.position.set(-total/2+dx,y,z);root.add(g);
  }
  root.scale.setScalar(scale);root.userData.width=total*scale;return root;
}
// Flat version for places with no 3D scene (loading, about). Same outlines, SVG string.
export function logoSVG(cls='logo'){
  const d=w=>data[w].g.map(g=>g.map(([t,...v])=>t+v.map((n,i)=>i%2?-n:n).join(' ')).join('')).join('');
  const L=d('Long'),S=d('Shadow'),G=d('Golf'),W=data.Shadow.w;
  const rows=[[L,0,800,1.08,0],[S,0,1600,1,0],[G,W-data.Golf.w*.62-30,2160,.62,1]];
  const put=(fn)=>rows.map(r=>fn(...r)).join('');
  return `<svg class="${cls}" viewBox="-60 -20 ${W+160} 2480" role="img" aria-label="Long Shadow Golf"><defs>
<linearGradient id="lgA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#ffd9ab"/></linearGradient>
<linearGradient id="lgB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa468"/><stop offset="1" stop-color="#ff7a3d"/></linearGradient></defs>
${put((p,x,y,k,a)=>[60,45,30,15].map(o=>`<path transform="translate(${x+o*.5} ${y+o}) scale(${k})" d="${p}" fill="${a?'#8d2f14':'#c9501f'}"/>`).join('')+`<path transform="translate(${x} ${y}) scale(${k})" d="${p}" fill="url(#${a?'lgB':'lgA'})"/>`)}</svg>`;
}
