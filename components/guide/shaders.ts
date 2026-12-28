// How Neel is drawn: flat cel shading with a cool shadow, a warm rim, and a thin
// dark line round every shape. His eyes, brows and mouth are drawn here and not
// kept in the texture, so they stay sharp and can look, blink and speak.
export const BONES = 35;

const head = `#version 300 es
precision highp float;
`;

const body = `${head}
uniform vec4 bones[${BONES * 3}];
uniform vec3 lo, span;
uniform vec2 turn;      // sine and cosine of the way he faces
uniform vec2 tilt;      // sine and cosine of how far the camera looks down
uniform vec4 frame;     // where the feet are, then the size of one unit, in clip space
uniform float deeper;    // how much more of their way in depth the feet show
uniform vec2 jaw;       // height of the mouth, how far the chin is down
layout(location=0) in vec3 a_place; layout(location=1) in vec2 a_normal; layout(location=2) in vec2 a_uv;
layout(location=3) in uvec4 a_bones; layout(location=4) in vec4 a_weights; layout(location=5) in vec2 a_what;
layout(location=6) in vec4 a_paint;
out vec3 rest, nor; out vec2 uv, what; out vec4 paint; out float high;
vec3 seen(vec3 p){ p=vec3(p.x*turn.y+p.z*turn.x,p.y,p.z*turn.y-p.x*turn.x);
  return vec3(p.x,p.y*tilt.y-p.z*tilt.x,p.y*tilt.x+p.z*tilt.y); }
vec4 stand(){
  vec3 p=lo+a_place*span; rest=p;
  vec3 n=vec3(a_normal,1.-abs(a_normal.x)-abs(a_normal.y));
  if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);
  n=normalize(n);
  p.y-=jaw.y*a_what.x*smoothstep(jaw.x+.001,jaw.x-.012,p.y)*smoothstep(.0,.035,p.z);
  ivec4 k=ivec4(a_bones)*3; vec4 w=a_weights;
  vec4 a=bones[k.x]*w.x+bones[k.y]*w.y+bones[k.z]*w.z+bones[k.w]*w.w;
  vec4 b=bones[k.x+1]*w.x+bones[k.y+1]*w.y+bones[k.z+1]*w.z+bones[k.w+1]*w.w;
  vec4 c=bones[k.x+2]*w.x+bones[k.y+2]*w.y+bones[k.z+2]*w.z+bones[k.w+2]*w.w;
  vec4 q=vec4(p,1.);
  vec3 at=vec3(dot(a,q),dot(b,q),dot(c,q)); high=at.y;
  nor=seen(vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)));
  uv=a_uv; what=a_what; paint=a_paint;
  float near=at.z*turn.y-at.x*turn.x, low=1.-smoothstep(.05,.5,high);
  at=seen(at); at.y-=near*deeper*low;
  return vec4(frame.xy+at.xy*frame.zw,-at.z*.45,1.);
}`;

export const skinVertex = `${body}
void main(){ gl_Position=stand(); }`;

export const lineVertex = `${body}
uniform vec2 pixel;     // one CSS pixel in clip space, times the width of the line
void main(){
  vec4 p=stand(); vec2 n=nor.xy; float l=length(n);
  p.xy+=n/max(l,.001)*pixel*smoothstep(0.,.35,l)*mix(1.,.55,what.x);
  p.z+=.004; gl_Position=p; }`;

const colour = `
uniform sampler2D skin;
in vec3 rest, nor; in vec2 uv, what; in vec4 paint; in float high;
out vec4 color;
vec3 albedo(){ return mix(texture(skin,uv).rgb,paint.rgb,paint.a); }
`;

export const lineFragment = `${head}${colour}
uniform float glow;     // 1 for the pale edge outside the line, 0 for the line
uniform vec2 brow;      // heights of the eyes and the mouth
void main(){
  // Near the ground it would cut into his shadow.
  if(glow>.5){ if(high<.045) discard; color=vec4(.86,.90,1.,1.)*.4; return; }
  // The face is drawn, so nothing inside it needs a line.
  if(what.x>.5&&rest.z>.03&&abs(rest.x)<.032&&rest.y<brow.x+.022&&rest.y>brow.y-.013) discard;
  vec3 c=albedo(); float l=dot(c,vec3(.3,.59,.11));
  color=vec4(mix(vec3(.07,.065,.13),c*.42,.45*smoothstep(.2,.7,l)),1.); }`;

export const skinFragment = `${head}${colour}
uniform vec3 eyes[2];
uniform vec3 mouth;     // its place, then how far it is open
uniform float grain;     // one dot of the canvas, in units of the model
uniform vec4 gaze;      // where the irises are, how closed the lids are, size of the features
float cover(float d, float aa){ return clamp(.5-d/aa,0.,1.); }
vec3 features(vec3 c, float lit){
  vec2 p=rest.xy; float aa=grain;
  float size=gaze.w;
  vec3 ink=vec3(.085,.07,.12), skinShade=c*vec3(.74,.60,.60);
  for(int i=0;i<2;i++){
    float side=i==0?-1.:1.;
    vec2 q=(p-eyes[i].xy)/size; q.x*=side; float a=aa/size;   // +x is towards the ear
    float x=clamp(q.x/.0112,-1.,1.), round=sqrt(1.-x*x);
    float lid=gaze.z;
    float topEdge=mix(.0074*pow(round,.8)+.0012*x,-.0030*round,lid), low=-.0052*round;
    float open=max(max(q.y-topEdge,low-q.y),abs(q.x)-.0112);
    vec3 white=mix(vec3(.97,.955,.95),vec3(.76,.75,.84),smoothstep(-.001,.0062,q.y))*mix(.86,1.,lit);
    vec2 g=q-vec2(gaze.x*side*.0040,gaze.y*.0022+.0008);
    float r=length(g*vec2(1.,.88));
    vec3 iris=mix(vec3(.62,.36,.17),vec3(.25,.13,.09),smoothstep(-.004,.0035,g.y));
    iris=mix(iris,ink,cover(r-.0029,a)); iris=mix(iris,ink,cover(.0051-r,a)*.8);
    vec3 eye=mix(white,iris,cover(r-.0061,a));
    eye=mix(eye,vec3(1.),cover(length(q-vec2(gaze.x*side*.0040-side*.0021,gaze.y*.0022+.0033))-.0016,a));
    c=mix(c,eye,cover(open,a));
    // The upper lashes carry the look at a distance, so they are heavy.
    float lash=max(abs(q.y-topEdge-.0007)-.0016*(.65+.5*smoothstep(-1.,1.,q.x/.0112)),abs(q.x-.0008)-.0122);
    c=mix(c,ink,cover(lash,a));
    c=mix(c,skinShade,.7*cover(max(abs(q.y-low)-.0006,abs(q.x-.003)-.0065),a));
    float bx=(q.x+.0095)/.0225, arch=.0125+.0052*sin(clamp(bx,0.,1.)*2.25)-.0012*lid;
    float brow=max(abs(q.y-arch)-mix(.0021,.0007,clamp(bx,0.,1.)),abs(bx-.5)*.0225-.01125);
    c=mix(c,vec3(.13,.11,.16),cover(brow,a));
  }
  vec2 m=(p-mouth.xy)/size; float a=aa/size, wide=mix(.0088,.0072,mouth.z), x=clamp(m.x/wide,-1.,1.);
  float smile=.0021*x*x+.0006*x;                           // one corner a touch higher
  float gap=.0068*mouth.z*sqrt(1.-x*x);
  float inside=max(max(m.y-smile-gap*.22,smile-gap-m.y),abs(m.x)-wide);
  if(mouth.z>.03){
    vec3 deep=mix(vec3(.30,.09,.10),vec3(.74,.34,.32),smoothstep(-.35,-.95,(m.y-smile)/max(gap,1e-4)));
    deep=mix(deep,vec3(.95,.93,.92),cover(abs(m.y-smile+gap*.02)-.0010,a)*smoothstep(.35,.7,mouth.z));
    c=mix(c,deep,cover(inside,a)*smoothstep(.03,.15,mouth.z)); }
  float line=max(abs(m.y-smile-gap*.22)-.00085*(1.-.5*x*x),abs(m.x)-wide*1.08);
  c=mix(c,vec3(.33,.13,.12),cover(line,a)*.92);
  c=mix(c,skinShade,.55*cover(max(abs(m.y+.0066+gap*.9)-.0007,abs(m.x)-.0034),a));
  // The shadow under the nose, the only part of it a drawing needs.
  vec2 n=(p-vec2(mouth.x+.0006,mix(mouth.y,eyes[0].y,.36)))/size;
  c=mix(c,skinShade,.75*cover(max(abs(n.y-.25*abs(n.x))-.0010,abs(n.x)-.0036),a));
  return c;
}
void main(){
  vec3 n=normalize(nor), base=albedo();
  float face=smoothstep(.45,.55,what.x), hair=what.y*(1.-paint.a);
  vec3 sun=normalize(vec3(-.42,.62,.66));
  float d=dot(n,sun), soft=max(fwidth(d)*.75,.012);
  float lit=smoothstep(-soft,soft,d-mix(.10,-.02,face));
  float deep=smoothstep(-soft,soft,-.42-d)*(1.-face);
  vec3 c=base;
  if(face>.5&&rest.z>.02) c=features(base,lit);
  float warm=smoothstep(.0,.12,base.r-base.b);
  vec3 shade=mix(vec3(.60,.60,.80),vec3(.77,.60,.64),warm);
  c*=mix(shade,vec3(1.),lit);
  c*=mix(vec3(1.),vec3(.80,.80,.90),deep);
  // Hair: one bright band where it turns over, as in a drawing.
  float band=n.y*.8+n.z*.35+.05*sin(rest.x*420.)+.03*sin(rest.x*900.+1.);
  c+=vec3(.20,.21,.32)*hair*lit*smoothstep(.70,.74,band)*(1.-smoothstep(.86,.90,band));
  // Late sun from behind, on his left.
  float edge=1.-max(n.z,0.), side=dot(n,normalize(vec3(.86,.34,-.25)));
  float rim=smoothstep(.66,.72,edge)*smoothstep(.5,.58,side);
  c=mix(c,c*.4+vec3(1.,.70,.48)*mix(.66,.66,warm),rim*mix(.75,.45,face)*(1.-.75*hair)*smoothstep(.01,.05,fwidth(edge)));
  color=vec4(min(c,1.),1.);
}`;

/** The soft dark patch under him, on the ground he stands on. */
export const shadowVertex = `${head}
uniform vec4 frame; uniform vec2 tilt;
out vec2 at;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  at=c*vec2(.62,.62);
  gl_Position=vec4(frame.xy+vec2(at.x,-at.y*max(tilt.x,.2))*frame.zw,.99,1.); }`;
export const shadowFragment = `${head}
in vec2 at; out vec4 color;
uniform vec4 spots[4];  // x and z of a sole or the staff, how high it is, how big
void main(){
  float dark=0.;
  for(int i=0;i<4;i++){ vec4 s=spots[i];
    float wide=s.w+s.z*.5; float r=length(at-s.xy)/wide;
    dark=1.-(1.-dark)*(1.-exp(-r*r*2.2)*.42*(i==3?.55:1.)*(s.w/wide)*(s.w/wide)); }
  color=vec4(vec3(.09,.09,.20)*dark,dark);
}`;
