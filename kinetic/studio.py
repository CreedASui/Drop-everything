"""Blender meshes for the twelve orchestral, electronic, Latin and boss lane instruments.
Run make.py in Blender to bake them and the seven Gothic / Metal instruments.
"""
import bpy
from math import sin, cos, tau, pi, sqrt
from mathutils import Vector

def build(name):
    data=[([],[]) for _ in range(5)]
    def grid(role,nu,nv,fn,wrap=False):
        v,f=data[role]; i=len(v)
        for j in range(nv+1):
            for k in range(nu):
                v.append(tuple(fn(k/nu if wrap else k/(nu-1), j/nv)))
        for j in range(nv):
            for k in range(nu if wrap else nu-1):
                a=i+j*nu+k; b=i+j*nu+(k+1)%nu
                f.append((a,b,b+nu,a+nu))
    def bulb(role,x,z,w,h=None,y=0,d=None,n=10,r=6):
        h=h or w; d=d or w
        def pt(u,v):
            a=u*tau;b=(v-.5)*pi; c=cos(b)
            return (x+w*cos(a)*c,y+d*sin(a)*c,z+h*sin(b))
        grid(role,n,r,pt,True)
    def wire(role,path,r,n=6):
        pts=[Vector(p) for p in path]; q=len(pts); frames=[]
        axis=Vector((0,1,0))
        for k,p in enumerate(pts):
            t=(pts[min(q-1,k+1)]-pts[max(k-1,0)]).normalized()
            if abs(t.dot(axis))>.98: axis=Vector((1,0,0))
            side=axis.cross(t).normalized(); axis=t.cross(side).normalized()
            frames.append((side.copy(),axis.copy()))
        def pt(u,v):
            k=round(v*(q-1)); side,up=frames[k]
            return pts[k]+(r[k] if isinstance(r,list) else r)*(cos(tau*u)*side+sin(tau*u)*up)
        grid(role,n,q-1,pt,True)
    def ring(role,r,thick=.025,z=0,y=0,aspect=1,x=0,n=20,mode=0):
        def pt(u,v):
            a=tau*u;b=tau*v;l=r+thick*cos(b)
            return (x+l*cos(a),y+l*sin(a),z+thick*sin(b)) if mode else (x+l*cos(a),y-thick*sin(b),z+aspect*l*sin(a))
        grid(role,n,5,pt,True)
    def loft(role,profile,n=16,x=0,y=0,groove=0):
        def pt(u,v):
            z,r=profile[round(v*(len(profile)-1))];a=u*tau;r*=1+groove*cos(8*a)
            return (x+r*cos(a),y+r*sin(a),z)
        grid(role,n,len(profile)-1,pt,True)
    def quill(side,angle,length,width,x=0,y=0,z=0,role=4,curve=.16):
        a=angle*side
        def pt(u,v):
            w=width*(.01+sin(v*pi)**.68)*(u*2-1); h=length*v; b=side*curve*v**2
            return (x+sin(a)*h+cos(a)*w+b,y+.16*v*v+abs(w)*.47-.035*sin(v*pi),z+cos(a)*h-sin(a)*w)
        grid(role,5,6,pt)
        wire(4 if role==4 else 2,[pt(.5,k/6) for k in range(7)],[.018,.018,.015,.013,.01,.006,.001],4)
    def gem(x,z,r=.048,y=-.29,role=3):
        bulb(role,x,z,r,1.36*r,y,.72*r,6,4)
    def cone(x,z,r,h,y,role):
        loft(role,[(z,0),(z,r),(z+h*.32,r*.76),(z+h,.002)],7,x,y)
    def disc(z=0,size=1):
        bulb(0,0,z,.59*size,.59*size,.04,.24,20,8)
        for a,r,t,d in [(2,.56,.037,-.06),(1,.43,.08,-.15),(2,.34,.018,-.18),(3,.19,.03,-.235)]:
            ring(a,r*size,t,z,d)
        bulb(0,0,z,.28*size,.28*size,-.19,.13)
        bulb(3,0,z,.1*size,.1*size,-.295,.08)
    def crown(z=.35):
        loft(2,[(z,.32),(z+.05,.46),(z+.1,.43),(z+.15,.46)],16)
        for k in range(9):
            a=tau*k/9;x=cos(a)*.425;y=sin(a)*.425
            cone(x,z+.14,.122,.32+.08*cos(a*4),y,2)
            gem(x,z+.125,.048,y-.07)
    if name=='bellHeaven':
        loft(2,[(-.49,.485),(-.48,.57),(-.42,.59),(-.35,.48),(-.22,.398),(.14,.32),(.27,.29),(.35,.22),(.4,.08),(.41,.001)],24)
        loft(0,[(-.49,.485),(-.25,.35),(.12,.01)],16)
        for z,r in [(-.36,.497),(-.27,.43),(.12,.34),(.26,.302)]: ring(1,r,.019,z,mode=1)
        for k in range(14):
            a=k*tau/14;gem(.394*cos(a),-.18,.046,.394*sin(a))
        ring(2,.14,.048,.54)
        bulb(3,0,-.56,.12,.17)
        for s in (-1,1):
            for k in range(4):quill(s,.48+.39*k,.71-.075*k,.092,s*.22,.08,.03)
    elif name=='operaHouse':
        # Layered proscenium mask with ridged velvet plumes.
        bulb(2,0,-.09,.52,.61,0,.295,18,10)
        for s in (-1,1):
            for k in range(5):quill(s,.11+k*.37,.78-.06*k,.12,s*.19,.08,.18,4 if k%2==0 else 1)
            bulb(0,s*.216,-.052,.19,.112,-.235,.078)
            wire(3,[(s*.08,-.31,-.054),(s*.21,-.335,-.012),(s*.354,-.291,-.048)],.024)
            wire(1,[(s*.024,-.31,.066),(s*.24,-.28,.17),(s*.49,-.12,.19)],.035)
            gem(s*.4,-.43,.056,-.12); gem(s*.4,-.61,.027,-.11)
        bulb(0,0,-.39,.125,.18,-.214,.074)
        gem(0,.25,.093)
    elif name=='krakenSea':
        bulb(1,0,.28,.385,.525,.04,.326,16,9)
        for s in (-1,1):
            for i in range(4):
                def tent(v):
                    a=(1.3-i*.355)*v+.18; q=.57*v+.09
                    return (s*(.04+q*(1.08-i*.197)+.13*sin(v*5+i)),.18-i*.106-.13*sin(4*v+i),.1-.84*v+.21*sin(5*v-i)+i*.015)
                wire(4 if i==0 or i==2 else 1,[tent(k/12) for k in range(13)],[.127*(1-k/13)**1.3 for k in range(13)],7)
                if i%2:
                    for j in range(4):
                        x,y,z=tent(.26+j*.146);bulb(2,x,z,.039-j*.005,None,y-.093+j*.014,n=6,r=4)
            bulb(0,s*.18,.139,.185,.144,-.207,.125)
            gem(s*.183,.14,.085,-.328)
        cone(0,.04,.106,-.2,-.29,2)
    elif name=='neonCity':
        # Articulated folding fans, anodized housing and a glass aperture.
        for s in (-1,1):
            for k in range(6):quill(s,.14+k*.405,.79+.11*sin(k),.12,s*.044,.13,-.014,4 if k%2 else 1,.05)
        disc(-.06,.64)
        for k in range(5):
            x=(k-2)*.098;h=.44+.108*cos(k*3)
            wire(2,[(x,0,-.28),(x,0,-.28-h)],.014)
            gem(x,-.28-h,.045,0)
    elif name=='deepChip':
        for j in range(16):
            a=j*tau/16; c=cos(a);s=sin(a); l=.895 if j%2 else .79
            wire(2,[(.39*c,0,.39*s),(.66*c,0,.66*s),(.72*c-.08*s,0,.72*s+.08*c),(l*c-.08*s,0,l*s+.08*c)],.018,4)
            gem(l*c-.08*s,l*s+.08*c,.044,0,4)
        disc()
        for s in (-1,1):
            wire(1,[(.78*t,-.29+.14*t*t,s*.36*(1-t*t)) for t in [(k-5)/5 for k in range(11)]],.043)
        bulb(3,0,0,.11,.25,-.34,.15,12,8)
        bulb(0,0,0,.034,.19,-.47,.04)
    elif name=='holeRave':
        bulb(0,0,0,.396,None,0,n=24,r=14)
        ring(3,.421,.026,0,.06,n=32)
        for k in range(3):
            def torus(u,v):
                a=tau*u;b=tau*v;r=.53+.17*k+.036*cos(b)
                return (r*cos(a),r*sin(a),.31*r*cos(a)+.15*r*sin(a)+.022*sin(b))
            grid((1,4,2)[k],36,5,torus,True)
            for j in range(7):
                x,y,z=torus(j/7+k*.08,0);gem(x,z,.034,y,2)
    elif name=='carnivalNight':
        ring(0,.353,.044,-.29,mode=1)
        for s in (-1,1):
            for k in range(7):quill(s,.08+k*.283,.94-.13*(k%2),.11,s*.02,.14,-.03,(4,1,2)[k%3],.04)
        loft(1,[(-.78,.22),(-.71,.28),(-.17,.39),(-.11,.37),(-.1,0)],18)
        for h,r in [(-.74,.246),(-.63,.30),(-.18,.38),(-.1,.388)]:ring(2,r,.025,h,mode=1)
        for k in range(9):
            a=k*tau/9;b=a+pi/9
            wire(3,[(.39*cos(a),.39*sin(a),-.16),(.29*cos(b),.29*sin(b),-.68),(.39*cos(a+tau/9),.39*sin(a+tau/9),-.16)],.018,4)
        gem(0,.1,.104)
    elif name=='parrotBeach':
        bulb(0,0,.333,.23,.183,-.236,.132)
        for s in (-1,1):
            for k in range(5):quill(s,.81+k*.335,.74-.04*k,.101,s*.18,.04,0,4 if k<4 else 1,.11)
            for i in range(2):quill(s,2.94-i*.27,.82-.11*i,.095,s*.025,.04,-.06,1,.03)
        bulb(1,0,-.014,.27,.46,-.046,.21)
        bulb(1,0,.36,.312,.347,-.092,.281,14,8)
        for s in (-1,1):
            bulb(2,s*.152,.386,.134,.151,-.294,.077)
            gem(s*.163,.412,.065,-.364)
            bulb(0,s*.163,.412,.034,.051,-.405,.018,8,5)
            bulb(2,s*.15,.433,.011,None,-.425,n=6,r=4)
            wire(2,[(s*.235,-.243,.45),(s*.291,-.166,.56),(s*.24,-.095,.69),(s*.11,.026,.775)],[.006,.037,.031,.002],5)
            for i in range(3):
                quill(s,2.56+i*.092,.302,.069,s*.02,-.278,-.045-i*.065,1 if i%2 else 2,.011)
        wire(2,[(0,-.26,.33),(0,-.45,.28),(0,-.55,.177),(0,-.51,.038)],[.153,.164,.095,.006],10)
    elif name=='jaguarTemple':
        bulb(1,0,.06,.57,.556,0,.39,16,10)
        for s in (-1,1):
            for i in range(4):quill(s,1.12+i*.36,.49-i*.047,.098,s*.39,.12,.09,4,.083)
            bulb(2,s*.413,.43,.187,.221,.01,.123)
            bulb(0,s*.413,.43,.124,.159,-.06,.104)
            bulb(0,s*.241,.12,.207,.137,-.29,.079)
            gem(s*.219,.124,.074,-.365)
            bulb(0,s*.217,.122,.019,.084,-.419,.013,7,4)
            wire(2,[(s*.045,-.412,.233),(s*.19,-.419,.216),(s*.353,-.365,.273),(s*.477,-.21,.319)],[.008,.046,.04,.006])
            for j in range(3):bulb(0,s*(.09+.062*j),-.182+.02*(j%2),.022,None,-.531,n=6,r=4)
            bulb(2,s*.144,-.167,.219,.17,-.38,.153)
            cone(s*.219,-.267,.08,-.29,-.376,2)
            for i in range(3):gem(s*(.124+i*.112),.397-i*.029,.043,-.244,0)
        bulb(0,0,-.081,.119,.072,-.538,.09)
        bulb(0,0,-.362,.265,.186,-.16,.151)
        wire(2,[(-.27,-.25,-.39),(0,-.36,-.533),(.27,-.25,-.39)],.065)
        gem(0,.33,.09,-.359)
    elif name=='bossThrone':
        crown(.3)
        disc(-.126,.91)
        for s in (-1,1):
            for i in range(3):
                x=s*(.651+i*.101);h=.46-.11*i
                wire(4,[(x,0,-h-.11),(x,.05,h-.11)],[.045,.033],5);gem(x,h-.085,.04,0)
        for k in range(7):
            a=(k-3)*.36; ring(2,.091,.019,-.69*cos(a)-.095,-.05,1.3,.661*sin(a),10)
    elif name=='bossArena':
        loft(2,[(-.89,.008),(-.87,.087),(-.81,.109),(.03,.164),(.055,.22),(.14,.22)],16)
        bulb(0,0,.37,.356,.42,0,.346,16,10)
        ring(3,.36,.018,.37,mode=1)
        for s in (-1,1):
            wire(2,[(s*.36,0,.38),(s*.386,0,.12),(s*.278,0,-.062),(s*.113,0,-.107)],.041)
        for i in range(-3,4):ring(2,.356*sqrt(1-i*i/16),.014,.37+i*.105,mode=1)
        for i in range(7):
            a=pi*i/7
            wire(1,[(.36*cos(tau*k/20)*cos(a),.36*cos(tau*k/20)*sin(a),.37+.424*sin(tau*k/20)) for k in range(21)],.011,4)
        for s in (-1,1):
            for i in range(4):
                x=(.49+i*.11)*s;h=.2+.18*sin(i*1.29)
                wire(4,[(x,0,-h),(x,0,h)],.042,5)
        gem(0,-.168,.083,-.173)
    elif name=='bossBelly':
        for s in (-1,1):
            bulb(1,s*.217,.164,.321,.41,.056,.254,14,9)
            for i in range(4):
                wire(4,[(s*.22,.09,.096-i*.117),(s*.55,0,.22-i*.24),(s*.704,-.167,.36-i*.26),(s*.718,-.247,.421-i*.262),(s*.578,-.337,.57-i*.279)],[.087,.071,.049,.032,.004],7)
            wire(2,[(s*.191,.134,.36),(s*.231,.147,.705),(s*.071,0,.803),(s*.021,-.251,.719)],[.132,.105,.081,.049],8)
        cone(0,.156,.468,-.825,0,1)
        loft(1,[(-.44,.13),(-.41,.19),(-.26,.279),(-.17,.29)],16)
        ring(2,.293,.03,.015,-.383)
        ring(0,.226,.045,.015,-.41)
        ring(3,.156,.021,.015,-.448)
        bulb(0,0,.015,.176,.176,-.451,.09,16,7)
        bulb(3,0,.015,.094,.094,-.536,.046,12,6)
        for i in range(3):gem(0,-.39-i*.14,.057-i*.01,-.26+i*.082)
    else: raise KeyError(name)
    for role,(verts,faces) in enumerate(data):
        if not faces: continue
        m=bpy.data.meshes.new(name+str(role));m.from_pydata(verts,[],faces);m.update()
        ob=bpy.data.objects.new(m.name,m);ob['role']=role
        bpy.context.collection.objects.link(ob)
