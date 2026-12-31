// Impacto de uma gota numa lâmina d'água: MLS-MPM em 3D, gravado a 120 quadros por segundo do filme (câmera lenta).
#include <cstdio>
#include <vector>
#include <cmath>
#include <cstring>
#include <random>
#include <thread>
using namespace std;
struct V{float x,y,z;};
static const int NX=112,NY=72,NZ=112; static const float dx=1.f/112,inv=112.f;
struct P{V x,v;float C[9];float J;};
int main(int c,char**a){
  vector<P> p; mt19937 g(4); uniform_real_distribution<float> u(0,1);
  const float fundo=3*dx, lam=.050f, R=.062f; const int ppc=8;
  float vol=dx*dx*dx/ppc;
  auto por=[&](V x,V v){P q;memset(&q,0,sizeof q);q.x=x;q.v=v;q.J=1;p.push_back(q);};
  long nl=(long)((1-6*dx)*(1-6*dx)*lam/vol); for(long i=0;i<nl;i++) por({3*dx+u(g)*(1-6*dx),fundo+u(g)*lam,3*dx+u(g)*(1-6*dx)},{0,0,0});
  long nd=(long)(4.18879f*R*R*R/vol); V o={.5f,fundo+lam+R+.10f,.5f}; for(long i=0;i<nd;){V q={u(g)*2-1,u(g)*2-1,u(g)*2-1};if(q.x*q.x+q.y*q.y+q.z*q.z>1)continue; por({o.x+q.x*R,o.y+q.y*R,o.z+q.z*R},{0.10f,-3.1f,0.f});i++;}
  size_t n=p.size(); fprintf(stderr,"particulas %zu\n",n);
  const int G=NX*NY*NZ; vector<float> m[2],vx[2],vy[2],vz[2]; for(int t=0;t<2;t++){m[t].resize(G);vx[t].resize(G);vy[t].resize(G);vz[t].resize(G);}
  const float dt=1.0e-4f*1.2f, E=90.f, grav=-9.8f, rho=1.f; const int quadros=132; const float porQuadro=.0026f; int sub=(int)roundf(porQuadro/dt);
  auto id=[&](int i,int j,int k){return (i*NY+j)*NZ+k;};
  auto par=[&](auto f){thread t1(f,0),t2(f,1);t1.join();t2.join();};
  for(int q=0;q<quadros;q++){
    char nome[64];sprintf(nome,"q/%03d.bin",q);FILE*f=fopen(nome,"wb");vector<float> s(n*3);for(size_t i=0;i<n;i++){s[i*3]=p[i].x.x;s[i*3+1]=p[i].x.y;s[i*3+2]=p[i].x.z;}fwrite(s.data(),4,n*3,f);fclose(f);
    for(int e=0;e<sub;e++){
      par([&](int t){ fill(m[t].begin(),m[t].end(),0.f);fill(vx[t].begin(),vx[t].end(),0.f);fill(vy[t].begin(),vy[t].end(),0.f);fill(vz[t].begin(),vz[t].end(),0.f);
        for(size_t i=n*t/2;i<n*(t+1)/2;i++){P&r=p[i];float X=r.x.x*inv,Y=r.x.y*inv,Z=r.x.z*inv;int bi=(int)(X-.5f),bj=(int)(Y-.5f),bk=(int)(Z-.5f);float fx=X-bi,fy=Y-bj,fz=Z-bk;
          float w[3][3]={{.5f*(1.5f-fx)*(1.5f-fx),.5f*(1.5f-fy)*(1.5f-fy),.5f*(1.5f-fz)*(1.5f-fz)},{.75f-(fx-1)*(fx-1),.75f-(fy-1)*(fy-1),.75f-(fz-1)*(fz-1)},{.5f*(fx-.5f)*(fx-.5f),.5f*(fy-.5f)*(fy-.5f),.5f*(fz-.5f)*(fz-.5f)}};
          float ms=vol*rho; float pr=E*(r.J-1); if(pr>0)pr=0; float st=-dt*4*inv*inv*vol*pr; float A[9];for(int z=0;z<9;z++)A[z]=ms*r.C[z];A[0]+=st;A[4]+=st;A[8]+=st;
          for(int i2=0;i2<3;i2++)for(int j=0;j<3;j++)for(int k=0;k<3;k++){float d0=(i2-fx)*dx,d1=(j-fy)*dx,d2=(k-fz)*dx,ww=w[i2][0]*w[j][1]*w[k][2];int h=id(bi+i2,bj+j,bk+k);
            vx[t][h]+=ww*(ms*r.v.x+A[0]*d0+A[1]*d1+A[2]*d2);vy[t][h]+=ww*(ms*r.v.y+A[3]*d0+A[4]*d1+A[5]*d2);vz[t][h]+=ww*(ms*r.v.z+A[6]*d0+A[7]*d1+A[8]*d2);m[t][h]+=ww*ms;}
        }});
      par([&](int t){for(int i=NX*t/2;i<NX*(t+1)/2;i++)for(int j=0;j<NY;j++)for(int k=0;k<NZ;k++){int h=id(i,j,k);float M=m[0][h]+m[1][h];if(M<=0)continue;float ux=(vx[0][h]+vx[1][h])/M,uy=(vy[0][h]+vy[1][h])/M+dt*grav,uz=(vz[0][h]+vz[1][h])/M;
        if(i<3&&ux<0)ux=0;if(i>NX-4&&ux>0)ux=0;if(k<3&&uz<0)uz=0;if(k>NZ-4&&uz>0)uz=0;if(j<3){if(uy<0)uy=0;ux*=.985f;uz*=.985f;}if(j>NY-4&&uy>0)uy=0;vx[0][h]=ux;vy[0][h]=uy;vz[0][h]=uz;}});
      par([&](int t){for(size_t i=n*t/2;i<n*(t+1)/2;i++){P&r=p[i];float X=r.x.x*inv,Y=r.x.y*inv,Z=r.x.z*inv;int bi=(int)(X-.5f),bj=(int)(Y-.5f),bk=(int)(Z-.5f);float fx=X-bi,fy=Y-bj,fz=Z-bk;
          float w[3][3]={{.5f*(1.5f-fx)*(1.5f-fx),.5f*(1.5f-fy)*(1.5f-fy),.5f*(1.5f-fz)*(1.5f-fz)},{.75f-(fx-1)*(fx-1),.75f-(fy-1)*(fy-1),.75f-(fz-1)*(fz-1)},{.5f*(fx-.5f)*(fx-.5f),.5f*(fy-.5f)*(fy-.5f),.5f*(fz-.5f)*(fz-.5f)}};
          V v={0,0,0};float C[9]={0};for(int i2=0;i2<3;i2++)for(int j=0;j<3;j++)for(int k=0;k<3;k++){float d0=(i2-fx),d1=(j-fy),d2=(k-fz),ww=w[i2][0]*w[j][1]*w[k][2];int h=id(bi+i2,bj+j,bk+k);float a0=vx[0][h],a1=vy[0][h],a2=vz[0][h];v.x+=ww*a0;v.y+=ww*a1;v.z+=ww*a2;float s=4*inv*ww;C[0]+=s*a0*d0;C[1]+=s*a0*d1;C[2]+=s*a0*d2;C[3]+=s*a1*d0;C[4]+=s*a1*d1;C[5]+=s*a1*d2;C[6]+=s*a2*d0;C[7]+=s*a2*d1;C[8]+=s*a2*d2;}
          r.v=v;memcpy(r.C,C,sizeof C);r.J*=1+dt*(C[0]+C[4]+C[8]);if(r.J<.6f)r.J=.6f;if(r.J>1.02f)r.J=1.02f;
          auto cl=[&](float q,float M){return q<2*dx?2*dx:(q>M-2.01f*dx?M-2.01f*dx:q);};r.x.x=cl(r.x.x+dt*v.x,1);r.x.y=cl(r.x.y+dt*v.y,NY*dx);r.x.z=cl(r.x.z+dt*v.z,1);}});
    }
    if(q%20==0){float mx=0;for(auto&r:p)mx=fmax(mx,r.x.y);fprintf(stderr,"q%d alto %.3f\n",q,mx);}
  }
}
