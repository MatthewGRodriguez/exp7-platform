  async sync(s) {const snap=await this.core.task(async()=>{if(!s.h||s.disposed)return null;const fl=await this.core.invoke('sceneFlags',s.h),b=[];for(let k=0;k<5;k++)b[k]=await this.core.invoke('buf',s.h,k);await this.core.invoke('clean',s.h);await this.core.invoke('memPages');return{fl,b};});if(!snap||this.destroyed||s.disposed)return;const g=s.gpu,q=this.dev.queue,{fl,b}=snap;const vlen=b[0].length;
    if(!g.vb||g.vb.size<vlen||fl&F.REALLOC){const nb=this.buffer(g.vb,Math.max(vlen,16),GPUBufferUsage.VERTEX);const full=nb!==g.vb||fl&F.REALLOC;g.vb=nb;if(full&&vlen)q.writeBuffer(g.vb,0,b[0]);}
    else if(fl&F.VERTS){const d=new Uint32Array(b[4].slice().buffer);for(let i=0;i<d.length;i+=2)q.writeBuffer(g.vb,d[i]*16,b[0],d[i]*16,d[i+1]*16);}
    if(!g.gb||fl&F.GROUPS){const nb=this.buffer(g.gb,b[1].length,GPUBufferUsage.STORAGE);if(nb!==g.gb)g.bg=null;g.gb=nb;q.writeBuffer(g.gb,0,b[1]);}
    if(!g.ub||fl&F.UNI){const nb=this.buffer(g.ub,32,GPUBufferUsage.UNIFORM);if(nb!==g.ub)g.bg=null;g.ub=nb;q.writeBuffer(g.ub,0,b[2],0,32);}
    if(fl&(F.RANGES|F.REALLOC)||!g.ranges.length)g.ranges=new Uint32Array(b[3].slice().buffer);
    g.bg ||=this.dev.createBindGroup({layout:this.bgl,entries:[{binding:0,resource:{buffer:g.ub}},{binding:1,resource:{buffer:g.gb}}]});}
