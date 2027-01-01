# gera ferramentas/montador.html (um arquivo só) com as poses copiadas do jogo e as folhas do elenco
import base64,json,re,math,os
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..')
duelo=open('duelo.js').read()
def trecho(ini,fim):
    a=duelo.index(ini);return duelo[a:duelo.index(fim,a)]
jogo=re.search(r'const SWING=\d+,HIT_AT=\d+;',duelo).group(0)+'\n'+trecho('const COMBO=','const duTop=')
def boxes(im):
    W,H=im.size;px=im.load()
    ink=[[px[x,y][3]>128 and sum(px[x,y][:3])<720 for x in range(W)] for y in range(H)]
    seen=[[False]*W for _ in range(H)];out=[]
    for y in range(H):
        for x in range(W):
            if ink[y][x] and not seen[y][x]:
                st=[(x,y)];seen[y][x]=True;p=[]
                while st:
                    cx,cy=st.pop();p.append((cx,cy))
                    for dx in(-2,-1,0,1,2):
                        for dy in(-2,-1,0,1,2):
                            a,b=cx+dx,cy+dy
                            if 0<=a<W and 0<=b<H and ink[b][a] and not seen[b][a]:seen[b][a]=True;st.append((a,b))
                if len(p)>800:
                    xs=[q[0] for q in p];ys=[q[1] for q in p];out.append((min(xs),min(ys),max(xs)+1,max(ys)+1))
    assert len(out)==15,len(out)
    out.sort(key=lambda b:(b[1]+b[3])/2)
    return [b for r in (out[0:3],out[3:7],out[7:11],out[11:15]) for b in sorted(r)]
def angulo(im,b):
    c=im.crop(b);a=c.getchannel('A').load();p=[(x,y) for y in range(c.height) for x in range(c.width) if a[x,y]>128]
    mx=sum(q[0] for q in p)/len(p);my=sum(q[1] for q in p)/len(p)
    xx=sum((q[0]-mx)**2 for q in p);yy=sum((q[1]-my)**2 for q in p);xy=sum((q[0]-mx)*(q[1]-my) for q in p)
    return -math.degrees(math.atan2(2*xy,yy-xx)/2)
ELENCO=[('renan','Renan',17,None),('diogo','Diogo',16,None),('vinicius','Vinicius',18.5,None),('luan','Luan',17,None),('mala','Mala',17.5,None),('joao','João',17,[471,80,552,182]),('geovane','Geovane',17.5,[449,83,526,180])]
folhas={};razoes=[];angulos=[]
for k,nome,hh,furo in ELENCO:
    f=f'arte/{k}.webp';im=Image.open(f).convert('RGBA');B=boxes(im)
    razoes.append([(b[2]-b[0])/(b[3]-b[1]) for b in B]);angulos.append([angulo(im,b) for b in B])
    folhas[k]={'nome':nome,'cabeca':hh,'furo':furo,'src':'data:image/webp;base64,'+base64.b64encode(open(f,'rb').read()).decode()}
folhas['renan'].update(furo=[473,82,549,181],aj={'pescocoBaixo':-1.54,'pescocoTras':-1.48,'ombroBaixo':6.45,'ombroTras':5.15})
# personagem que entrou depois: aparece como botão, mas não muda a referência
folhas['estagiario']={'nome':'Estagiário','cabeca':18,'furo':[437,66,511,158,540,115],'aj':{'pescocoBaixo':-4,'pescocoTras':-0.05,'ombroBaixo':6.45,'ombroTras':5.15},'src':'data:image/webp;base64,'+base64.b64encode(open('arte/estagiario.webp','rb').read()).decode()}
folhas['zuleide']={'nome':'Zuleide','cabeca':18.5,'furo':[436,62,518,158,480,195],'aj':{'quadril':1.52,'tronco':1.08,'maos':1.12,'pescocoBaixo':-3.29,'pescocoTras':1.55,'ombroBaixo':6,'ombroTras':7,'quadrilX':-0.72,'quadrilY':-1.97},'src':'data:image/webp;base64,'+base64.b64encode(open('arte/zuleide.webp','rb').read()).decode()}
folhas['tonhao']={'nome':'Tonhão','cabeca':20,'furo':[464, 82, 546, 180, 500, 218],'aj':{'pescocoBaixo':-4,'pescocoTras':-1.43,'ombroBaixo':7,'ombroTras':6,'troncoX':0.36,'troncoY':1.25},'src':'data:image/webp;base64,'+base64.b64encode(open('arte/tonhao.webp','rb').read()).decode()}
folhas['pipoca']={'nome':'Pipoca','cabeca':19,'furo':[454, 70, 526, 171, 495, 208],'aj':{'pescocoBaixo':-3.33,'pescocoTras':-0.94,'ombroBaixo':6.45,'ombroTras':5.15},'src':'data:image/webp;base64,'+base64.b64encode(open('arte/pipoca.webp','rb').read()).decode()}
folhas['rei']={'nome':'Rei Papelão','cabeca':19.5,'furo':[452,74,534,180,590,150],'aj':{'pescocoBaixo':-2.4,'pescocoTras':-1,'ombroBaixo':7,'ombroTras':6},'src':'data:image/webp;base64,'+base64.b64encode(open('arte/rei.webp','rb').read()).decode()}
folhas['porcelana']={'nome':'Porcelana','cabeca':15.5,'furo':[448, 60, 527, 153, 565, 215],'aj':{'pescocoBaixo':-0.61,'pescocoTras':0.08,'ombroBaixo':7,'ombroTras':6},'src':'data:image/webp;base64,'+base64.b64encode(open('arte/porcelana.webp','rb').read()).decode()}
folhas['mergulhador']={'nome':'Mergulhador','cabeca':18.5,'furo':[437, 72, 537, 192, 515, 235],'aj':{'pescocoBaixo':-4,'pescocoTras':0.43,'ombroBaixo':7,'ombroTras':6},'src':'data:image/webp;base64,'+base64.b64encode(open('arte/mergulhador.webp','rb').read()).decode()}
med=lambda l:[round(sorted(c)[len(c)//2],3) for c in zip(*l)]
ref={'razao':med(razoes),'angulo':med(angulos)}
for i in range(15):
    r=[x[i]/ref['razao'][i]-1 for x in razoes];a=[x[i]-ref['angulo'][i] for x in angulos]
    print(i+1,ref['razao'][i],'desvio máx formato %.0f%%'%(100*max(map(abs,r))),'ângulo %.0f°'%max(map(abs,a)))
h=open('ferramentas/montador.modelo.html').read()
h=h.replace('/*FOLHAS*/null',json.dumps(folhas)).replace('/*REF*/null',json.dumps(ref)).replace('/*JOGO*/',jogo)
open('ferramentas/montador.html','w').write(h)
print(os.path.getsize('ferramentas/montador.html'))
