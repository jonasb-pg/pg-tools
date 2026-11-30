import sys
def hh(s):
    b=s.encode('utf-16-le'); x=5381
    for i in range(0,len(b),2): x=((x*33)^(b[i]|b[i+1]<<8))&0xFFFFFFFF
    return x
def lies(p):
    t=open(p,encoding='utf8').read()
    return t.replace('≡','=').replace('¿','?').replace('＆','&').replace('⟦S⟧','https:').replace('⟦H⟧','http:')
if __name__=='__main__':
    for p in sys.argv[1:]:
        t=lies(p); print(p,len(t),hh(t))
