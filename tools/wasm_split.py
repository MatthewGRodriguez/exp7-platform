# split wasm code-section bodies into: ops (opcode bytes), imms (LEB/immediate bytes), meta (body sizes, locals)
import sys
def leb_len(b,i):
    j=i
    while b[j]&128: j+=1
    return j+1
def uleb(b,i):
    r=sh=0
    while True:
        x=b[i];i+=1;r|=(x&127)<<sh;sh+=7
        if x<128:return r,i
# immediates kind per opcode
I={}
for o in [0x0c,0x0d,0x10,0x20,0x21,0x22,0x23,0x24,0x25,0x26,0xd2]: I[o]='u'
for o in range(0x28,0x3f): I[o]='uu'
I[0x3f]='u';I[0x40]='u';I[0x41]='s';I[0x42]='s';I[0x43]='f4';I[0x44]='f8'
for o in [0x02,0x03,0x04]: I[o]='bt'
I[0x0e]='tab';I[0x11]='uu';I[0x1c]='vec';I[0xd0]='u'
FC={0:'',1:'',2:'',3:'',4:'',5:'',6:'',7:'',8:'uu',9:'u',10:'uu',11:'u',12:'uu',13:'u',14:'uu',15:'u',16:'u',17:'u'}
def split(code):
    ops=bytearray();imm=bytearray();meta=bytearray()
    n,i=uleb(code,0); meta+=code[:i]
    for _ in range(n):
        sz,j=uleb(code,i); meta+=code[i:j]; i=j; end=i+sz
        nl,j=uleb(code,i); 
        for _ in range(nl): j=leb_len(code,j); j+=1
        meta+=code[i:j]; i=j
        while i<end:
            o=code[i];i+=1;ops.append(o)
            k=I.get(o,'')
            if o==0xfc:
                s,j=uleb(code,i);ops+=code[i:j];i=j;k=FC[s]
            for t in ([k] if k in('bt','tab','vec','f4','f8') else list(k)):
                if t in('u','s'): j=leb_len(code,i)
                elif t=='f4': j=i+4
                elif t=='f8': j=i+8
                elif t=='bt': j=i+1 if code[i]&128==0 or code[i] in(0x40,0x7f,0x7e,0x7d,0x7c) else leb_len(code,i)
                elif t in('tab','vec'):
                    c,j=uleb(code,i)
                    for _ in range(c+(1 if t=='tab' else 0)): j=leb_len(code,j) if t=='tab' else j+1
                imm+=code[i:j];i=j
        assert i==end
    return bytes(ops),bytes(imm),bytes(meta)
def split_module(w):
    """-> (rest, P, [ops, locals, memargs, calls, consts, misc]); rest = wasm minus the code-section body, P = where it goes."""
    i = 8
    while i < len(w):
        sid = w[i]; n, j = uleb(w, i + 1)
        if sid == 10: break
        i = j + n
    body = w[j:j + n]
    S = {k: bytearray() for k in 'oLMCKX'}
    m, i = uleb(body, 0); S['X'] += body[:i]
    for _ in range(m):
        sz, k = uleb(body, i); S['X'] += body[i:k]; i = k; end = i + sz
        nl, k = uleb(body, i)
        for _ in range(nl): k = leb_len(body, k) + 1
        S['X'] += body[i:k]; i = k
        while i < end:
            o = body[i]; i += 1; S['o'].append(o); kd = I.get(o, '')
            if o == 0xfc: s, k = uleb(body, i); S['o'] += body[i:k]; i = k; kd = FC[s]
            dst = 'L' if 0x20 <= o <= 0x24 else 'M' if 0x28 <= o <= 0x3e else 'C' if o in (0x10, 0x11) else 'K' if 0x41 <= o <= 0x44 else 'X'
            for t in ([kd] if kd in ('bt', 'tab', 'vec', 'f4', 'f8') else list(kd)):
                if t in ('u', 's', 'bt'): k = leb_len(body, i)
                elif t == 'f4': k = i + 4
                elif t == 'f8': k = i + 8
                else:
                    c, k = uleb(body, i)
                    for _ in range(c + (t == 'tab')): k = leb_len(body, k) if t == 'tab' else k + 1
                S[dst] += body[i:k]; i = k
        assert i == end
    return w[:j] + w[j + n:], j, [bytes(S[k]) for k in 'oLMCKX']
