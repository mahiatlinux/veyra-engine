import { MAX_POINTS } from '../path.ts'

export const MAX_CLIPS = 6

const COLOR = `
vec3 toLinear(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toGamma(vec3 c){ c = max(c, 0.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
vec3 oklab(vec3 s){
  vec3 c = toLinear(s);
  vec3 l = pow(max(mat3(.4122214708,.2119034982,.0883024619,.5363325363,.6806995451,.2817188376,.0514459929,.1073969566,.6299787005)*c, 0.), vec3(1./3.));
  return mat3(.2104542553,1.9779984951,.0259040371,.793617785,-2.428592205,.7827717662,-.0040720468,.4505937099,-.808675766)*l;
}
vec3 unoklab(vec3 o){
  vec3 l = mat3(1.,1.,1.,.3963377774,-.1055613458,-.0894841775,.2158037573,-.0638541728,-1.291485548)*o;
  l = l*l*l;
  return toGamma(mat3(4.0767416621,-1.2684380046,-.0041960863,-3.3077115913,2.6097574011,-.7034186147,.2309699292,-.3413193965,1.707614701)*l);
}
vec3 blendColor(vec3 a, vec3 b, float k){ return clamp(unoklab(mix(oklab(a), oklab(b), k)), 0., 1.); }
`

export const NOISE = `
float hash21(vec2 p){ uvec2 q = uvec2(ivec2(p))*uvec2(1597334673u,3812015801u); uint n = (q.x^q.y)*1597334673u; n ^= n>>16; n *= 2246822519u; n ^= n>>13; return float(n)/4294967295.; }
vec2 hash22(vec2 p){ return vec2(hash21(p), hash21(p+vec2(1013.,577.))); }
float noise2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i=0;i<6;i++){ s += a*noise2(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }
vec2 cells(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 best = vec2(9.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o = vec2(x,y); vec2 d = o+hash22(i+o)-f; float l = dot(d,d); if(l<best.x) best = vec2(l, hash21(i+o)); } return vec2(sqrt(best.x), best.y); }
vec4 stain(vec4 c, vec2 p, float amount){
  vec2 pixel = fwidth(p);
  float size = max(pixel.x,pixel.y);
  float fleck = (hash21(floor(p))-.5)*(1.-smoothstep(.85,1.8,size));
  float tooth = (noise2(p*.31)-.5)*(1.-smoothstep(2.,5.,size));
  float wash = (noise2(p*.019)-.5)*(1.-smoothstep(32.,80.,size));
  float ink = amount*(fleck+.74*tooth+.47*wash);
  return vec4(clamp(c.rgb+ink,0.,1.),c.a);
}
mat2 turn(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec4 rakingLight(vec4 c, vec2 p, float angle, float offset, float width, float tooth, float gain){
  vec2 q = turn(angle)*p;
  float fibre = (noise2(q*vec2(.047,.65))-.5)*(1.-smoothstep(.7,2.6,fwidth(q.y)));
  float d = (q.x-offset)/width;
  float light = exp2(-d*d);
  vec4 base = stain(c,p,tooth);
  float relief = tooth*fibre*(.35+light);
  return vec4(clamp(base.rgb+relief+gain*(light-.3),0.,1.),c.a);
}
`

const CUBIC = `
vec4 cubicWeights(float v){ vec4 n = vec4(1.,2.,3.,4.)-v; vec4 s = n*n*n; float x = s.x, y = s.y-4.*s.x, z = s.z-4.*s.y+6.*s.x, w = 6.-x-y-z; return vec4(x,y,z,w)/6.; }
void cubicTaps(vec2 uv, vec2 size, out vec4 at, out vec2 mixes){
  vec2 p = uv*size-.5, f = fract(p); p -= f;
  vec4 x = cubicWeights(f.x), y = cubicWeights(f.y);
  vec4 c = p.xxyy+vec2(-.5,1.5).xyxy;
  vec4 s = vec4(x.xz+x.yw, y.xz+y.yw);
  at = (c+vec4(x.yw,y.yw)/s)/size.xxyy;
  mixes = vec2(s.x/(s.x+s.y), s.z/(s.z+s.w));
}
vec4 softMip(sampler2D t, vec2 uv, float lod){
  vec2 size = vec2(textureSize(t, int(lod)));
  vec4 a; vec2 m; cubicTaps(uv, size, a, m);
  return mix(mix(textureLod(t,a.yw,lod),textureLod(t,a.xw,lod),m.x),mix(textureLod(t,a.yz,lod),textureLod(t,a.xz,lod),m.x),m.y);
}
vec4 softTex(sampler2D t, vec2 uv, float lod){
  ivec2 size = textureSize(t,0);
  float level = clamp(lod,0.,floor(log2(float(max(size.x,size.y)))));
  vec4 a = softMip(t,uv,floor(level));
  if(fract(level)==0.) return a;
  return mix(a,softMip(t,uv,ceil(level)),fract(level));
}
`

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
`

const PLACE = `
uniform mat4 uView;
out vec3 vWorld;
void put(vec4 world){
  vec4 v = uView*world;
  gl_Position = v;
  vWorld = world.xyz;
}
`

const CLIP = `
uniform int uClips;
uniform mat4 uClipInv[${MAX_CLIPS}];
uniform vec4 uClipBox[${MAX_CLIPS}];
uniform float uClipRadius[${MAX_CLIPS}];
in vec3 vWorld;
float boxSdf(vec2 p, vec2 b, float r, float smoothing){
  float lim = min(b.x,b.y);
  r = min(r, lim);
  float k = r > 0. ? clamp(min(smoothing, (lim/r-1.)/.36), 0., 1.) : 0.;
  float re = r*(1.+.36*k), n = 2.+1.5*k;
  vec2 q = abs(p)-b+re;
  vec2 m = max(q, 0.);
  float corner = (m.x > 0. && m.y > 0.) ? pow(pow(m.x,n)+pow(m.y,n), 1./n) : max(m.x,m.y);
  return corner+min(max(q.x,q.y),0.)-re;
}
float clipped(){
  float a = 1.;
  for(int i=0;i<uClips;i++){
    vec2 p = (uClipInv[i]*vec4(vWorld,1.)).xy-uClipBox[i].zw;
    float d = boxSdf(p, uClipBox[i].xy, uClipRadius[i], .6);
    a *= clamp(.5-d/max(fwidth(d),1e-5), 0., 1.);
  }
  return a;
}
`

const LENS = `
uniform vec4 uLens;
float defocus(){ float away = 1./gl_FragCoord.w; return uLens.x*uLens.y*abs(away-uLens.z)/(away*uLens.z)*uLens.w; }
`

const MIXES = `
vec3 mixMode(int mode, vec3 b, vec3 s){
  if(mode==4) return abs(b-s);
  if(mode==5) return b+s-2.*b*s;
  return mix(2.*b*s, 1.-2.*(1.-b)*(1.-s), step(.5,b));
}
`

export const SHAPE_VERTEX = `${HEAD}
in vec2 aCorner;
uniform mat4 uModel;
uniform vec4 uQuad;
out vec2 vP;
${PLACE}
void main(){ vP = mix(uQuad.xy, uQuad.zw, aCorner); put(uModel*vec4(vP,0.,1.)); }
`

export function shapeFragment(o: { poly: boolean; image: boolean; back: boolean; paint: string | null; uniforms: string[] }): string {
  return `${HEAD}
${COLOR}${NOISE}${CUBIC}${CLIP}${LENS}${MIXES}
in vec2 vP;
out vec4 result;
uniform vec4 uBox;
uniform vec4 uRadii;
uniform float uSmooth;
uniform vec4 uFill, uFill2, uStroke, uShade;
uniform vec4 uGrad;
uniform float uRound;
uniform float uStrokeWidth, uBlur, uAlpha, uTime, uSpread, uLit;
uniform vec2 uFrame;
uniform int uMode;
${o.uniforms.map((u) => `uniform float ${u};`).join('\n')}
float edgeArea(float d, float px, float soft){
  float hard = clamp(.5-d/px, 0., 1.);
  if(soft <= .15*px) return hard;
  float z = d*inversesqrt(.64*soft*soft+px*px/12.);
  float area = 1./(1.+exp2(z*(2.302+.103*z*z)));
  return mix(hard, area, smoothstep(.15*px,.55*px,soft));
}
float boxArea(vec2 p, vec2 b, float d, float px, float soft){
  if(min(b.x,b.y) <= 0.) return 0.;
  float edge = edgeArea(d,px,soft);
  vec2 near = abs(p)-b;
  if(min(near.x,near.y) < -max(3.*soft,px) && min(b.x,b.y) > max(3.*soft,px)) return edge;
  vec2 far = abs(p)+b;
  float x = edgeArea(near.x,px,soft)-edgeArea(far.x,px,soft);
  float y = edgeArea(near.y,px,soft)-edgeArea(far.y,px,soft);
  return min(edge, x*y);
}
${o.image ? `uniform sampler2D uImage;
uniform vec4 uCrop;
uniform vec4 uBounds;
uniform vec2 uImageSize;
uniform float uImageMix;
uniform vec4 uTone;
uniform vec4 uDuo;
uniform vec3 uDuoA, uDuoB;
vec4 imageTap(vec2 p){
  return textureLod(uImage,clamp(p/uImageSize,uBounds.xy,uBounds.zw),0.);
}
vec4 magnify(vec2 uv){
  vec2 p = uv*uImageSize, f = fract(p-.5);
  p -= f;
  vec2 left = -.5*f*(1.-f)*(1.-f), right = -.5*f*f*(1.-f);
  vec2 mid = p+.5*f*(1.+f*(4.-3.*f))/(1.-left-right);
  vec4 c = imageTap(mid);
  vec4 l = imageTap(vec2(p.x-1.,mid.y)), r = imageTap(vec2(p.x+2.,mid.y));
  vec4 t = imageTap(vec2(mid.x,p.y-1.)), b = imageTap(vec2(mid.x,p.y+2.));
  vec4 fine = c + left.x*(l-c) + right.x*(r-c) + left.y*(t-c) + right.y*(b-c);
  return clamp(fine,min(c,min(min(l,r),min(t,b))),max(c,max(max(l,r),max(t,b))));
}
vec4 pictureAt(vec2 at, vec2 dx, vec2 dy, float soft){
  at = clamp(at,uBounds.xy,uBounds.zw);
  float footprint = max(length(dx*uImageSize),length(dy*uImageSize));
  float focus = smoothstep(.5,1.,soft/max(1.,footprint));
  float lod = log2(max(soft,1.));
  if(focus == 1.) return softTex(uImage,at,lod);
  float fine = smoothstep(.58,1.,footprint);
  vec4 c = fine < 1. ? magnify(at) : vec4(0.);
  if(fine > 0.) c = mix(c,textureGrad(uImage,at,dx,dy),fine);
  if(focus > 0.) c = mix(c,softTex(uImage,at,lod),focus);
  return c;
}` : ''}
${o.back ? `uniform sampler2D uBack;
vec3 back(vec2 at, float blur){ return blur > .5 ? softTex(uBack, at, log2(blur*1.3+1.)).rgb : textureLod(uBack, at, 0.).rgb; }` : ''}
${o.poly ? `uniform vec2 uPoints[${MAX_POINTS}];
uniform ivec4 uCounts;
uniform ivec4 uCounts2;
uniform bool uOpen;
float polySdf(vec2 p){
  float best = 1e12; bool inside = false; int base = 0;
  for(int c=0;c<8;c++){
    int n = c<4 ? uCounts[c] : uCounts2[c-4];
    if(n==0) break;
    for(int i=0;i<n;i++){
      if(uOpen && i==n-1) break;
      vec2 a = uPoints[base+i], b = uPoints[base+(i+1)%n];
      vec2 e = b-a, w = p-a;
      vec2 q = w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.);
      best = min(best, dot(q,q));
      if((a.y>p.y)!=(b.y>p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside = !inside;
    }
    base += n;
  }
  float d = sqrt(best);
  return uOpen ? d : (inside ? -d : d)-uRadii.x;
}` : ''}
${o.paint ? `vec2 screen;
${o.paint}` : ''}
void main(){
  vec2 p = vP-uBox.xy;
  vec2 b = uBox.zw;
  ${o.poly ? 'float d = polySdf(vP);' : `float r = p.x<0. ? (p.y<0. ? uRadii.x : uRadii.w) : (p.y<0. ? uRadii.y : uRadii.z);
  float d = boxSdf(p, b, r, uSmooth);`}
  d -= uSpread;
  float px = max(length(vec2(dFdx(vP.x),dFdy(vP.x)))+length(vec2(dFdx(vP.y),dFdy(vP.y))), 1e-5)*.5;
  float soft = max(uBlur, defocus()*px);
  float cover = ${o.poly ? 'edgeArea(d,px,soft)' : 'boxArea(p,b+uSpread,d,px,soft)'};
  vec2 uv = p/(2.*max(b,vec2(1e-4)))+.5;
  vec4 col = uFill;
  float g = mix(dot(uv-.5, vec2(cos(uGrad.x),sin(uGrad.x)))+.5, length(uv-.5)*2., uRound);
  float k = uGrad.w*clamp((g-uGrad.y)/max(uGrad.z-uGrad.y,1e-5), 0., 1.);
  if(uGrad.w > 0.) col = vec4(blendColor(uFill.rgb, uFill2.rgb, k), mix(uFill.a, uFill2.a, k));
  ${o.image ? `vec2 at = uCrop.xy+uv*uCrop.zw;
  vec2 dx = dFdx(at), dy = dFdy(at);
  if(uDuo.y > 0.){ vec2 cell = vec2(uDuo.y)/(2.*b)*uCrop.zw; at = (floor(at/cell)+.5)*cell; }
  vec4 im = pictureAt(at,dx,dy,1.3*soft*uImageSize.x*abs(uCrop.z)/(2.*b.x));
  if(uShade.a == 0.){
    im.rgb /= max(im.a, 1e-4);
    im.rgb = (im.rgb-.5)*uTone.y+.5+uTone.z;
    float lum = dot(im.rgb, vec3(.2126,.7152,.0722));
    im.rgb = mix(im.rgb, vec3(lum), uTone.x);
    im.rgb = mix(im.rgb, 1.-im.rgb, uTone.w);
    if(uDuo.x > 0.) im.rgb = mix(im.rgb, blendColor(uDuoA, uDuoB, clamp(mix(lum,1.-lum,uTone.w),0.,1.)), uDuo.x);
  }
  col = mix(col, vec4(clamp(im.rgb,0.,1.), im.a), uImageMix);` : ''}
  ${o.paint ? 'screen = gl_FragCoord.xy/uFrame; col = paint(col, uv, p, uTime);' : ''}
  float body = ${o.poly ? '(uOpen ? 0. : cover)' : 'cover'};
  vec4 outc = vec4(col.rgb*col.a, col.a);
  if(uStrokeWidth > 0.){
    ${o.poly ? `float outer = uOpen ? d-uStrokeWidth*.5 : d;
    float sc = edgeArea(outer,px,soft)-edgeArea(outer+uStrokeWidth,px,soft);` :
      'float sc = max(cover-boxArea(p,b+uSpread-uStrokeWidth,d+uStrokeWidth,px,soft),0.);'}
    vec4 line = vec4(uStroke.rgb*uStroke.a, uStroke.a)*sc;
    outc = line+outc*max(0.,body-line.a);
  } else outc *= body;
  if(uShade.a > 0.) outc = uShade*outc.a;
  outc *= uAlpha*clipped();
  outc.rgb *= uLit;
  ${o.back ? `if(uMode >= 4){
    vec3 behind = textureLod(uBack, gl_FragCoord.xy/uFrame, 0.).rgb;
    vec3 straight = outc.rgb/max(outc.a,1e-4);
    outc.rgb = mixMode(uMode, behind, straight)*outc.a;
  }` : ''}
  result = outc;
}
`
}

export const GLYPH_VERTEX = `${HEAD}
in vec2 aCorner;
in vec4 iU, iV, iO, iRect, iColor;
in float iSoft;
uniform mat4 uModel;
out vec2 vUv;
flat out float vLayer;
out vec4 vColor;
out float vBlur;
out float vScale;
${PLACE}
void main(){
  vUv = aCorner;
  vLayer = iU.w;
  vColor = iColor;
  vBlur = iSoft;
  vScale = iRect.z;
  vec2 q = iRect.xy+aCorner*iRect.z;
  put(uModel*vec4(iO.xyz+iU.xyz*q.x+iV.xyz*q.y, 1.));
}
`

export const GLYPH_FRAGMENT = `${HEAD}
${COLOR}${CUBIC}${CLIP}${LENS}${MIXES}
in vec2 vUv;
flat in float vLayer;
in vec4 vColor;
in float vBlur, vScale;
out vec4 result;
uniform sampler2DArray uTiles;
uniform float uAlpha;
uniform vec2 uFrame;
uniform int uMode;
uniform sampler2D uBack;
float tap(vec2 uv, float lod){ return textureLod(uTiles, vec3(uv, vLayer), lod).r; }
float tileMip(float lod){
  vec4 c; vec2 m; cubicTaps(vUv, vec2(textureSize(uTiles,int(lod)).xy), c, m);
  return mix(mix(tap(c.yw,lod),tap(c.xw,lod),m.x),mix(tap(c.yz,lod),tap(c.xz,lod),m.x),m.y);
}
void main(){
  float size = float(textureSize(uTiles,0).x);
  vec2 dx = dFdx(vUv)*size, dy = dFdy(vUv)*size;
  float texel = max(min(length(dx), length(dy)), 1.);
  float perPixel = length(vec2(length(dx), length(dy)))*.7071;
  float soft = 1.3*max(vBlur*size/vScale, defocus()*perPixel);
  float a = texture(uTiles, vec3(vUv, vLayer), -.35).r;
  if(soft > .5*texel){
    float lod = log2(clamp(soft,1.,size));
    float ink = mix(tileMip(floor(lod)),tileMip(ceil(lod)),fract(lod));
    a = mix(a,ink,smoothstep(.5,1.,soft/texel));
  }
  vec4 outc = vec4(vColor.rgb,1.)*vColor.a*a*uAlpha*clipped();
  if(uMode >= 4){
    vec3 behind = textureLod(uBack, gl_FragCoord.xy/uFrame, 0.).rgb;
    outc.rgb = mixMode(uMode, behind, vColor.rgb)*outc.a;
  }
  result = outc;
}
`

export const FULL_VERTEX = `${HEAD}
in vec2 aCorner;
out vec2 vUv;
void main(){ vUv = aCorner; gl_Position = vec4(aCorner*2.-1.,0.,1.); }
`

export function layerFragment(treat: string | null, uniforms: string[]): string {
  return `${HEAD}
${COLOR}${NOISE}${CUBIC}${MIXES}
in vec2 vUv;
out vec4 result;
uniform sampler2D uSource, uMatte, uBack;
uniform float uAlpha, uTime, uFlip;
uniform vec4 uInk;
uniform int uMatteMode, uMode;
uniform vec2 uFrame;
${uniforms.map((u) => `uniform float ${u};`).join('\n')}
vec3 neutral(vec3 c){
  float x = min(c.r, min(c.g, c.b));
  c -= x < .08 ? x-6.25*x*x : .04;
  float peak = max(c.r, max(c.g, c.b));
  if(peak < .76) return c;
  float np = 1.-.0576/(peak+.24-.76);
  return mix(c*np/peak, vec3(np), 1.-1./(.15*(peak-np)+1.));
}
vec4 source(vec2 uv){
  if(uFlip <= 0.) return texture(uSource, uv);
  vec4 c = texture(uSource, vec2(uv.x, 1.-uv.y));
  return vec4(toGamma(neutral(c.rgb/max(c.a,1e-4)))*c.a, c.a);
}
${treat ?? ''}
void main(){
  vec4 c = ${treat ? 'treat(source(vUv), vUv, uTime)' : 'source(vUv)'};
  if(uInk.a > 0.) c = vec4(uInk.rgb, 1.)*min(c.a, 1.);
  if(uMatteMode > 0){
    vec4 m = texture(uMatte, vUv);
    c *= uMatteMode==1 ? m.a : uMatteMode==2 ? dot(m.rgb, vec3(.2126,.7152,.0722)) : 1.-m.a;
  }
  c *= uAlpha;
  if(uMode >= 4) c.rgb = mixMode(uMode, texture(uBack, vUv).rgb, c.rgb/max(c.a,1e-4))*c.a;
  result = c;
}
`
}

export const MELT_FRAGMENT = `${HEAD}
in vec2 vUv;
out vec4 result;
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uLevel;
uniform int uSet;
void main(){
  vec4 sum = vec4(0.);
  float total = 0.;
  for(int i=-24; i<=24; i++){
    float w = exp(-float(i*i)/128.);
    sum += textureLod(uSource, vUv+uStep*float(i), uLevel)*w;
    total += w;
  }
  vec4 c = sum/total;
  float ink = clamp((c.a-.5)/max(fwidth(c.a), 1e-4)+.5, 0., 1.);
  result = uSet==1 ? vec4(c.rgb/max(c.a,1e-4), 1.)*ink : c;
}
`

export const GATHER_FRAGMENT = `${HEAD}
${COLOR}
in vec2 vUv;
out vec4 result;
uniform sampler2D uSource;
uniform float uWeight;
void main(){ result = vec4(toLinear(clamp(texture(uSource, vUv).rgb, 0., 4.))*uWeight, uWeight); }
`

export const GRADE_FRAGMENT = `${HEAD}
${COLOR}${NOISE}${CUBIC}
in vec2 vUv;
out vec4 result;
uniform sampler2D uSource;
uniform vec4 uGrade;
uniform vec4 uGlow;
uniform vec2 uEdge;
uniform float uFrameIndex;
uniform vec2 uFrame;
vec3 light(vec2 uv){ return textureLod(uSource, uv, 0.).rgb; }
void main(){
  vec2 c = vUv-.5;
  vec3 col = light(vUv);
  if(uEdge.y > 0.){ vec2 o = c*dot(c,c)*uEdge.y*.04; col = vec3(light(vUv+o).r, col.g, light(vUv-o).b); }
  if(uGlow.x > 0.){
    vec3 sum = vec3(0.); float total = 0.;
    for(int i=2;i<8;i++){ vec3 m = softTex(uSource, vUv, float(i)).rgb; float l = dot(m, vec3(.2126,.7152,.0722)); float w = 1./float(i-1); sum += m*smoothstep(uGlow.y*.5, uGlow.y+.3, l)*w; total += w; }
    col += sum/total*uGlow.x;
  }
  col *= exp2(uGrade.x);
  float l = dot(col, vec3(.2126,.7152,.0722));
  col = max(mix(vec3(l), col, uGrade.z), 0.);
  col = toGamma(col);
  if(uGrade.y != 1.) col = (col-.5)*uGrade.y+.5;
  vec2 asp = uFrame/max(uFrame.x,uFrame.y);
  col *= 1.-uEdge.x*smoothstep(.25, .85, length(c*asp)*1.25);
  vec2 px = gl_FragCoord.xy;
  float seed = uFrameIndex*17.;
  float n = hash21(px+seed)+hash21(px+seed+311.)+hash21(px+seed+733.)-1.5;
  float tone = clamp(dot(col, vec3(.3333)), 0., 1.);
  col += n*uGrade.w*(.35+.65*(1.-abs(tone*2.-1.)));
  col += (hash21(px+seed+97.)+hash21(px+seed+191.)-1.)/255.;
  result = vec4(clamp(col, 0., 1.), 1.);
}
`

export const PACK_FRAGMENT = `${HEAD}
out vec4 result;
uniform sampler2D uSource;
uniform ivec2 uSize;
vec3 at(int x, int y){ return texelFetch(uSource, ivec2(x,y), 0).rgb; }
float luma(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float chroma(int index, int plane){
  int w = uSize.x/2;
  int x = (index%w)*2, y = (index/w)*2;
  vec3 c = (at(x,y)+at(x+1,y)+at(x,y+1)+at(x+1,y+1))*.25;
  float v = plane==0 ? (c.b-luma(c))/1.8556 : (c.r-luma(c))/1.5748;
  return (128.+224.*v)/255.;
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  float v[4];
  for(int i=0;i<4;i++){
    if(p.y < uSize.y) v[i] = (16.+219.*luma(at(p.x*4+i, p.y)))/255.;
    else {
      int byte_ = (p.y-uSize.y)*uSize.x+p.x*4+i;
      int plane = uSize.x*uSize.y/4;
      v[i] = chroma(byte_%plane, byte_/plane);
    }
  }
  result = vec4(v[0], v[1], v[2], v[3]);
}
`

export const SKIN_FRAGMENT = `${HEAD}
${COLOR}
in vec2 vUv;
out vec4 result;
uniform sampler2D uSource;
void main(){ vec4 c = texture(uSource, vUv); result = vec4(toLinear(c.rgb/max(c.a, 1e-4)), c.a); }
`
