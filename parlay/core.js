// Probability + parlay math. Mirrors pipeline/model.py.
const CR=.2,TAU=.15;
export const logit=p=>{p=Math.min(1-1e-6,Math.max(1e-6,p));return Math.log(p/(1-p))},expit=z=>1/(1+Math.exp(-z));
function nb(mu,k,n){if(n<0)return[0,0];mu=Math.max(mu,1e-6);const q=mu/(k+mu);let p=Math.exp(k*Math.log(k/(k+mu))),c=p;for(let i=0;i<n;i++){p*=(i+k)/(i+1)*q;c+=p}return[Math.min(c,1),p]}
export function pOver(mu,k,line,eps=0){const n=Math.floor(line);let c,p;if(!eps)[c,p]=nb(mu,k,n);else{const a=nb(CR*mu,Math.min(k,1),n),b=nb(mu*(1-CR*eps)/(1-eps),k,n);c=eps*a[0]+(1-eps)*b[0];p=eps*a[1]+(1-eps)*b[1]}return line===n?(1-c)/Math.max(1e-12,1-p):1-c}
export const implied=a=>a>0?100/(a+100):-a/(100-a),dec=a=>a>0?1+a/100:1+100/-a,amer=d=>d>=2?Math.round((d-1)*100):Math.round(-100/(d-1)),fair=p=>amer(1/Math.min(.9999,Math.max(.0001,p)));
export const blend=(m,mk,w)=>mk+w*Math.exp(-(((m-mk)/TAU)**2))*(m-mk);
/** All probabilities for one side of a leg at any line. */
export function price(l,side,line,am,w){
  const same=line===l.L,mO=expit(l.cal[0]+l.cal[1]*logit(pOver(l.mu,l.k,line,l.eps)));
  const kO=l.mkmu==null?null:same?l.mk:pOver(l.mkmu,l.k,line,l.eps),pO=kO==null?mO:blend(mO,kO,w),o=side==='o',f=x=>x==null?null:o?x:1-x;
  const p=f(pO),imp=am==null?null:implied(am);return{p,m:f(mO),mk:f(kO),imp,edge:imp==null?null:p-imp,ev:am==null?null:p*dec(am)-1}}
export function hits(l,side,line,n){const h=l.h.slice(-n);let k=0,t=0;for(const v of h){if(v===line)continue;t++;if((v>line)===(side==='o'))k++}return[k,t]}
export function streak(l,side,line){let s=0;for(let i=l.h.length-1;i>=0;i--){if((l.h[i]>line)===(side==='o')&&l.h[i]!==line)s++;else break}return s}
// Inverse normal CDF (Acklam)
export function inv(p){const a=[-39.69683028665376,220.9460984245205,-275.9285104469687,138.357751867269,-30.66479806614716,2.506628277459239],b=[-54.47609879822406,161.5858368580409,-155.6989798598866,66.80131188771972,-13.28068155288572],c=[-.007784894002430293,-.3223964580411365,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783],d=[.007784695709041462,.3224671290700398,2.445134137142996,3.754408661907416];
 if(p<.02425){const q=Math.sqrt(-2*Math.log(p));return(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)}
 if(p>1-.02425)return-inv(1-p);const q=p-.5,r=q*q;return(((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1)}
export function pairCorr(a,b,table){if(a.g!==b.g)return 0;let r=0;
  if(a.lg==='NFL'){const rel=a.p===b.p?'P':a.tm===b.tm?'T':'O';r=table[rel+'|'+[a.s,b.s].sort().join('|')]||0}
  else if(a.p===b.p){const n=Math.min(a.h.length,b.h.length),x=a.h.slice(-n),y=b.h.slice(-n),mx=x.reduce((s,v)=>s+v,0)/n,my=y.reduce((s,v)=>s+v,0)/n;let sxy=0,sx=0,sy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sx+=(x[i]-mx)**2;sy+=(y[i]-my)**2}r=sx&&sy?sxy/Math.sqrt(sx*sy)*n/(n+6):0}
  return r}
/** Joint hit probability with a Gaussian copula. Common random numbers: exactly the product when nothing is correlated. */
export function joint(L,table){const n=L.length,ind=L.reduce((s,x)=>s*x.p,1);if(n<2)return{ind,p:ind,links:[]};
  const R=L.map(()=>Array(n).fill(0)),links=[];for(let i=0;i<n;i++){R[i][i]=1;for(let j=0;j<i;j++){let r=pairCorr(L[i].l,L[j].l,table);if(L[i].side!==L[j].side)r=-r;R[i][j]=R[j][i]=r;if(Math.abs(r)>=.03)links.push([j,i,r])}}
  if(!links.length)return{ind,p:ind,links};
  let C,sh=1;for(;;sh*=.94){C=R.map(()=>Array(n).fill(0));let ok=true;for(let i=0;i<n&&ok;i++)for(let j=0;j<=i;j++){let s=i===j?1:R[i][j]*sh;for(let k=0;k<j;k++)s-=C[i][k]*C[j][k];if(i===j){if(s<1e-6){ok=false;break}C[i][i]=Math.sqrt(s)}else C[i][j]=s/C[j][j]}if(ok)break}
  let s=20261226;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const cut=L.map(x=>inv(Math.min(.9999,Math.max(.0001,x.p)))),N=60000,z=Array(n);let A=0,B=0;
  for(let q=0;q<N;q++){let a=1,b=1;for(let i=0;i<n;i++){z[i]=Math.sqrt(-2*Math.log(u()+1e-12))*Math.cos(6.283185307*u());if(z[i]>cut[i])b=0;if(a){let v=0;for(let k=0;k<=i;k++)v+=C[i][k]*z[k];if(v>cut[i])a=0}}A+=a;B+=b}
  const lim=Math.min(...L.map(x=>x.p));return{ind,p:Math.min(lim,B>30?ind*A/B:A/N),links}}
export const kelly=(p,d)=>Math.max(0,(p*d-1)/(d-1));
