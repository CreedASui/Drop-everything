"""Seven low-poly lane sculptures for the metal and medieval rides.

Each piece uses five materials. Only the last material swings, with opposite
signs across x=0. All coordinates are baked and all meshes share an origin.
"""
from math import sin, cos, pi, tau

import bpy
import bmesh
from mathutils import Vector


IRON, ENAMEL, GILT, LIGHT, SWING = range(5)


class Forge:
    """Work in front elevation (x, height, relief toward camera)."""
    def __init__(self):
        self.pieces = [([], []) for _ in range(5)]
        self.side = 1

    def both(self):
        for self.side in (-1, 1):
            yield self.side
        self.side = 1

    def add(self, role, points, faces):
        verts, polys = self.pieces[role]
        base = len(verts)
        verts.extend((x * self.side, -d, z) for x, z, d in points)
        polys.extend(tuple(base + j for j in f) for f in faces)

    def rings(self, role, rows):
        n = len(rows[0])
        last = n * (len(rows) - 1)
        faces = [tuple(reversed(range(n))), tuple(range(last, last+n))]
        for j in range(0, last, n):
            for i in range(n):
                a, b = j + i, j + (i+1) % n
                faces.append((a, b, b+n, a+n))
        self.add(role, [p for row in rows for p in row], faces)

    def turn(self, role, profile, n=12, x=0):
        """Horizontal elliptic slices: height, half width, half depth, relief."""
        angles = [(sin(tau*i/n), cos(tau*i/n)) for i in range(n)]
        self.rings(role, [[(x + u*w, z, d + v*h) for u, v in angles] for z, w, h, d in profile])

    def tube(self, role, path, n=6):
        """Transport a ring of changing radius around a bent horn, stem or wire."""
        line = [Vector(p[:3]) for p in path]
        rows = []
        u = Vector((0, 0, 1))
        for i, p in enumerate(line):
            axis = (line[min(i+1, len(line)-1)] - line[max(0, i-1)]).normalized()
            if abs(axis.dot(u)) > .995:
                u = Vector((1, 0, 0)) if abs(axis.x) < .8 else Vector((0, 1, 0))
            v = axis.cross(u).normalized()
            u = v.cross(axis)
            rows.append([p + path[i][3] * (u * cos(tau*j/n) + v * sin(tau*j/n)) for j in range(n)])
        self.rings(role, rows)

    def wire(self, role, path, r, n=5):
        self.tube(role, [(*p, r) for p in path], n)

    def gem(self, role, x, z, d, w, h, depth, n=8, angle=0):
        """A cabochon, with a broad, angled rim and a small polished table."""
        c, s = cos(angle), sin(angle)
        rim = []
        for i in range(n):
            a, b = w * sin(tau*i/n), h * cos(tau*i/n)
            rim.append((a*c - b*s, a*s + b*c))
        self.rings(role, [[(x+u*k, z+v*k, d+offset*depth) for u, v in rim]
                          for k, offset in ((.68, -.6), (1, 0), (.45, 1))])

    def plate(self, role, shape, d, thickness=.05, peak=None):
        """Backed sheet, optionally hammered up to a single raised point."""
        count = len(shape)
        verts = [(x, z, y) for y in (d-thickness, d) for x, z in shape]
        faces = [tuple(reversed(range(count)))]
        for a in range(count):
            b = (a+1) % count
            faces.append((a, b, b+count, a+count))
        if peak:
            verts.append(peak)
            for a in range(count):
                faces.append((count+a, count+(a+1) % count, count*2))
        else:
            faces.append(tuple(range(count, count*2)))
        self.add(role, verts, faces)

    def finish(self, name):
        points = [p for verts, _ in self.pieces for p in verts]
        x, y, z = zip(*points)
        cy = (min(y) + max(y)) / 2
        cz = (min(z) + max(z)) / 2
        scale = min(.991/max(map(abs, x)), 1.38/(max(y)-min(y)), 1.98/(max(z)-min(z)))
        created = []
        for role, (verts, faces) in enumerate(self.pieces):
            mesh = bpy.data.meshes.new(f'{name}-{role}')
            mesh.from_pydata([(a*scale, (b-cy)*scale, (c-cz)*scale) for a, b, c in verts], [], faces)
            bm = bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.triangulate(bm, faces=list(bm.faces))
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            bm.to_mesh(mesh)
            bm.free()
            mesh.update()
            ob = bpy.data.objects.new(mesh.name, mesh)
            ob['role'] = role
            bpy.context.collection.objects.link(ob)
            created.append(ob)
        return created


def _wings(f, dragon):
    # Each stretched membrane bows under a different load. The finger bones
    # pass over the front of the cloth and turn into hooks at the trailing edge.
    if dragon:
        arm = [(.06, .02, -.09, .075), (.38, .145, -.08, .062),
               (.52, .44, -.16, .052), (.79, .73, -.14, .038), (.9, .93, -.13, .006)]
        tips = [(.99, .47, -.1), (.94, .03, -.13), (.97, -.38, -.2), (.58, -.23, -.22), (.12, -.21, -.18)]
        wrist = (.767, .7, -.15)
    else:
        arm = [(.065, .0, -.09, .055), (.27, .23, -.08, .046),
               (.46, .57, -.09, .04), (.58, .6, -.1, .025), (.56, .7, -.075, .005)]
        tips = [(.99, .13, -.11), (.84, -.24, -.12), (.56, -.27, -.16), (.34, -.38, -.19), (.09, -.26, -.1)]
        wrist = (.52, .58, -.1)
    f.tube(SWING, arm, 7)
    wx, wz, wd = wrist
    # Subdivide the scallops and swell the sail between the wrist and edge.
    for k, (a, b) in enumerate(zip(tips, tips[1:])):
        rows = []
        for i in range(5):
            u = i / 4
            bow = 4*u*(1-u)
            x = a[0]*(1-u) + b[0]*u - bow*.08
            z = a[1]*(1-u) + b[1]*u + bow*((.075 if dragon else .197) if k else .05)
            d = a[2]*(1-u) + b[2]*u
            finger = []
            for j in range(5):
                t = .042 + .94*j/4
                curve = 4*t*(1-t)
                finger.append((wx+(x-wx)*t + curve*(.015 if dragon else .058), wz+(z-wz)*t + curve*.08,
                               wd + (d-wd)*t - curve*bow*.093 - .008))
            rows.append(finger)
            if not i or (i == 4 and k == 3):
                f.tube(SWING, [(*p, r) for p, r in zip(finger, (.031, .022, .017, .012, .004))], 5)
        # A very thin closed shell keeps the back visible as the wing swings.
        front = [p for row in rows for p in row]
        faces = [(j, j+1, j+6, j+5) for j in range(20) if j%5 < 4]
        backs = [tuple(k+25 for k in reversed(face)) for face in faces]
        edge = [0,1,2,3,4,9,14,19,24,23,22,21,20,15,10,5,0]
        seam = [(a,b,b+25,a+25) for a,b in zip(edge, edge[1:])]
        f.add(SWING, front + [(x,z,d-.012) for x,z,d in front], faces+backs+seam)


def _bat(f):
    # The village bell has no tower: the bat carries it away by the crown.
    f.turn(IRON, [(-.35,.13,.12,.0),(-.13,.205,.145,0),(.1,.19,.13,.04),(.21,.09,.09,0)])
    f.turn(ENAMEL, [(-.69,.28,.24,.1),(-.62,.24,.23,.1),(-.57,.21,.21,.1),
                    (-.4,.17,.16,.1),(-.36,.13,.14,.1),(-.33,.045,.055,.1)], 16)
    for z, w in ((-.683,.277),(-.596,.222),(-.391,.17)):
        f.turn(GILT, [(z-.016,w,w,.1),(z,w+.012,w+.012,.1),(z+.015,w,w,.1)], 14)
    f.gem(LIGHT, 0,-.732,.095,.067,.077,.09)
    f.gem(GILT, 0,-.491,.296,.078,.085,.04,4)
    f.gem(LIGHT, 0,-.492,.337,.041,.054,.02,4)
    f.turn(ENAMEL, [(-.197,.09,.078,.16),(-.087,.177,.115,.17),(.042,.232,.16,.139),
                    (.175,.19,.15,.112),(.237,.091,.1,.076)], 10)
    for _ in f.both():
        _wings(f, False)
        f.plate(IRON, [(.06,.137),(.122,.34),(.31,.47),(.313,.307),(.265,.125),(.154,.045)],
                .091, .091, (.223,.218,.181))
        f.plate(GILT, [(.133,.16),(.157,.305),(.279,.405),(.252,.201),(.211,.143)], .168, .036, (.179,.247,.204))
        f.plate(ENAMEL, [(.165,.176),(.178,.284),(.25,.351),(.217,.202)], .203)
        f.gem(IRON,.105,.033,.282,.117,.072,.05,8,.405)
        f.gem(LIGHT,.105,.032,.333,.074,.034,.023,6,.405)
        f.gem(GILT,.068,-.06,.318,.07,.051,.045,7,-.26)
        f.tube(GILT, [(.084,-.082,.336,.032),(.086,-.139,.348,.024),(.062,-.219,.323,.004)])
        for i in range(2):
            x = .085 + i*.048
            f.tube(GILT, [(x,-.21,.122,.021),(x,-.32,.238,.024),(x,-.379,.246,.005)], 5)
    f.plate(IRON, [(0,.155),(.046,.05),(.06,-.043),(0,-.092),(-.06,-.043),(-.046,.05)],
            .351, .056, (0,-.036,.413))
    f.gem(GILT, 0,.159,.269,.045,.077,.031,4)


def _dragon(f):
    # Swept horns, stepped throat armour and a live ember inside the mouth.
    f.tube(IRON, [(0,.17,0,.18),(0,-.1,-.07,.215),(0,-.36,-.12,.164),
                  (-.118,-.544,-.09,.122),(-.337,-.63,-.046,.081),(-.495,-.568,-.03,.054),
                  (-.505,-.43,-.006,.033),(-.43,-.36,.025,.004)], 9)
    for i in range(4):
        f.gem(ENAMEL,-i*i*.012,-.487+i*.083,.021+i*.045,.093+i*.027,.09,.06,6)
    f.turn(ENAMEL, [(-.115,.121,.108,.227),(.055,.248,.17,.186),(.245,.246,.205,.116),
                    (.373,.18,.144,.1),(.46,.051,.06,.095)], 10)
    f.turn(IRON, [(-.197,.117,.092,.343),(-.061,.154,.156,.34),
                  (.124,.162,.107,.322),(.255,.053,.049,.303)], 9)
    f.gem(LIGHT, 0,-.216,.396,.11,.099,.056)
    f.gem(ENAMEL, 0,-.322,.347,.126,.073,.093,7)
    for _ in f.both():
        _wings(f, True)
        f.tube(GILT, [(.11,.304,.175,.102),(.202,.413,.115,.084),(.273,.551,.04,.056),
                      (.286,.69,.015,.026),(.379,.804,-.065,.005)], 8)
        for i in range(3):
            z = .21-i*.107
            f.tube(ENAMEL, [(.164,z,.157,.082),(.295,z+.064,.1,.049),
                            (.422-i*.026,z+.21-i*.05,.057,.005)])
        f.gem(IRON,.139,.134,.319,.118,.088,.042,8,.48)
        f.gem(LIGHT,.143,.133,.361,.078,.038,.028,8,.48)
        f.plate(GILT, [(.041,.154),(.163,.281),(.36,.361),(.26,.245),(.092,.135)],
                .368,.049,(.147,.203,.406))
        f.gem(ENAMEL,.089,-.087,.45,.109,.079,.084,7,.15)
        f.gem(IRON,.099,-.074,.533,.039,.021,.012,6,-.43)
        f.tube(GILT, [(.122,-.116,.439,.038),(.132,-.168,.445,.028),(.109,-.262,.451,.004)])
        f.tube(GILT, [(.064,-.286,.424,.026),(.094,-.23,.445,.004)])
        f.tube(ENAMEL, [(.149,-.057,.048,.076),(.321,-.16,.071,.06),(.319,-.242,.152,.056)])
        for i in range(3):
            x = .284+i*.042
            f.tube(GILT, [(x,-.23,.161,.022),(x+.01,-.287,.215,.018),(x-.027,-.334,.209,.004)], 5)
    f.tube(LIGHT, [(0,-.226,.45,.046),(0,-.333,.493,.084),(.082,-.445,.496,.058),
                   (.014,-.573,.539,.048),(.119,-.697,.569,.005)], 7)
    f.tube(LIGHT, [(.023,-.322,.475,.043),(-.081,-.441,.483,.047),(-.069,-.537,.501,.005)])
    f.gem(GILT,0,.306,.302,.068,.142,.068,4)


def _guitar(f):
    # A split-bodied bass. The skull is its bridge, the teeth hold the strings.
    f.plate(IRON, [(-.112,-.32),(-.065,.639),(.065,.639),(.112,-.32)], .045, .17)
    f.plate(ENAMEL, [(-.086,.57),(-.143,.753),(-.097,.89),(.145,.994),(.099,.791),(.081,.571)],
            .043, .112, (.03,.751,.093))
    f.wire(GILT, [(-.113,.757,.052),(-.081,.866,.06),(.127,.962,.051)], .018)
    for z in (.081,.144,.211,.281,.356,.436,.518,.608):
        w = .106 - z*.054
        f.wire(GILT,[(-w,z,.049),(w,z,.049)],.008,4)
    for _ in f.both():
        for i in range(2):
            z = .692+i*.106
            f.tube(GILT, [(.077,z,.017,.016),(.15,z,.018,.018),(.169,z,.018,.032),(.19,z,.018,.027)])
            x = .016+i*.031
            f.wire(GILT, [(x,.07,.07),(x,.616,.07),(.06,z,.11)],.006,4)
            f.gem(IRON,.061,z,.085,.03,.031,.035,6)
        f.plate(IRON, [(-.014,-.499),(.015,-.059),(.243,-.031),(.397,.104),(.579,.349),
                       (.525,-.078),(.403,-.329),(.758,-.996),(.224,-.609)], .064,.211)
        f.plate(ENAMEL, [(.123,-.403),(.192,-.091),(.36,-.026),(.516,.191),(.456,-.09),(.349,-.317),
                         (.664,-.879),(.277,-.553)], .095, .051)
        f.wire(GILT, [(.539,.24,.076),(.498,-.068,.079),(.369,-.319,.097),(.702,-.929,.088),(.212,-.555,.083)],
               .019,5)
        f.plate(GILT, [(.229,-.37),(.303,-.329),(.517,-.726),(.289,-.486)],.127,.04,(.312,-.45,.165))
        for i in range(3):
            f.gem(GILT,.357+i*.031,-.061+i*.043,.127,.02,.021,.023,6)
        # Two folded tongues of fire on each shoulder, one forked.
        f.tube(SWING, [(.076,-.301,-.182,.054),(.39,-.391,-.201,.143),(.628,-.292,-.205,.093),
                       (.691,-.124,-.225,.096),(.656,.072,-.18,.047),(.768,.23,-.17,.005)],7)
        f.tube(SWING, [(.465,-.357,-.153,.069),(.712,-.386,-.16,.063),(.829,-.223,-.175,.052),
                       (.833,-.093,-.16,.006)],6)
        f.tube(SWING, [(.704,-.128,-.206,.054),(.816,.004,-.237,.027),(.835,.146,-.222,.004)],5)
    f.turn(GILT, [(-.442,.146,.08,.174),(-.34,.17,.129,.17),(-.277,.273,.161,.155),
                  (-.132,.277,.185,.143),(-.038,.243,.166,.147),(.045,.179,.119,.143),
                  (.088,.112,.089,.143),(.094,.046,.046,.142)],14)
    f.plate(IRON, [(-.153,-.399),(.153,-.399),(.161,-.453),(.118,-.51),(-.118,-.51),(-.161,-.453)],.293)
    for _ in f.both():
        f.gem(IRON,.127,-.194,.31,.119,.106,.048,9,.44)
        f.gem(LIGHT,.126,-.209,.359,.071,.051,.027,7,.39)
        f.plate(GILT, [(.003,-.158),(.029,-.057),(.187,-.029),(.278,-.101),(.164,-.112),(.063,-.185)],
                .348,.116,(.089,-.099,.388))
        f.plate(GILT, [(.075,-.318),(.161,-.274),(.274,-.232),(.256,-.336),(.154,-.374)],
                .299,.127,(.168,-.316,.351))
        f.tube(IRON, [(.047,.07,.252,.011),(.013,.013,.311,.008),(.061,-.011,.33,.005)])
        f.plate(IRON, [(.008,-.251),(.062,-.35),(.021,-.359),(.008,-.34)],.33,.074)
        for i in range(3):
            x = .026+i*.05
            z = -.426+i*.015
            f.turn(GILT, [(z-.066,.018,.028,.301),(z-.023,.024,.036,.306),(z+.048,.023,.031,.294)], 5, x)
    f.gem(IRON,0,-.006,.339,.048,.062,.029,4)
    f.gem(LIGHT,0,-.006,.371,.027,.037,.023,4)


def _hammer(f):
    # A horn-crowned king looks out of the head of a thunder hammer.
    f.turn(IRON,[(-.928,.092,.09,-.08),(-.717,.103,.098,-.08),(-.141,.081,.079,-.08),
                 (.163,.144,.132,-.08)],10)
    f.turn(GILT,[(-.995,.026,.025,-.08),(-.923,.147,.147,-.08),(-.812,.116,.116,-.08)],8)
    for i in range(6):
        z = -.79 + i*.109
        f.turn(ENAMEL,[(z,.088,.092,-.08),(z+.039,.116,.114,-.08),(z+.103,.091,.092,-.08)],8)
    f.gem(LIGHT,0,-.895,.059,.063,.052,.038,4)
    for _ in f.both():
        f.plate(IRON, [(-.015,-.107),(.663,-.056),(.801,-.122),(.957,.003),(.957,.394),
                       (.812,.523),(.614,.464),(.013,.551)], .124,.376)
        f.plate(ENAMEL, [(.301,-.052),(.742,-.024),(.735,.404),(.379,.41)],
                .175,.071,(.481,.179,.285))
        f.plate(GILT, [(.698,-.031),(.808,-.114),(.946,.01),(.946,.386),(.823,.496),(.705,.456)],
                .203,.127,(.817,.19,.311))
        f.plate(IRON, [(.798,.047),(.88,-.013),(.961,.048),(.961,.357),(.884,.421),(.799,.36)],
                .253, .134,(.924,.19,.324))
        f.plate(GILT, [(.422,.191),(.537,.062),(.663,.191),(.537,.334)], .255,.047,(.526,.191,.325))
        f.gem(LIGHT,.537,.191,.334,.052,.089,.03,4)
        for z in (.026,.364):
            f.wire(GILT,[(.382,z,.217),(.676,z,.211)],.014)
        # A descending zigzag pivots under each striking face.
        f.plate(SWING,[(.04,.025),(.423,-.148),(.294,-.188),(.19,-.166)], -.011,.035,(.285,-.126,.061))
        f.plate(SWING,[(.278,-.13),(.713,-.379),(.544,-.405),(.177,-.181)], -.021,.035,(.406,-.251,.036))
        f.plate(SWING,[(.471,-.314),(.551,-.421),(.885,-.826),(.336,-.382)], -.033,.04,(.494,-.425,.044))
        f.plate(SWING,[(.581,-.45),(.753,-.485),(.731,-.54),(.948,-.602),
                       (.682,-.564),(.698,-.511),(.496,-.489)], -.038)
    f.turn(IRON,[(-.191,.139,.122,.25),(.04,.29,.162,.228),(.272,.334,.195,.233),
                 (.435,.296,.164,.195),(.62,.144,.124,.129),(.714,.046,.038,.093)],12)
    for _ in f.both():
        f.tube(GILT,[(.158,.428,.217,.135),(.337,.522,.166,.126),(.518,.692,.099,.101),
                      (.592,.808,.045,.066),(.587,.917,.001,.037),(.526,.993,-.011,.005)],9)
        f.tube(ENAMEL,[(.19,.452,.246,.142),(.288,.51,.175,.146),(.351,.554,.159,.129)],9)
        f.gem(IRON,.222,.397,.338,.123,.119,.063,8)
        f.gem(GILT,.224,.397,.401,.084,.081,.04,8)
        f.plate(ENAMEL,[(.01,.275),(.202,.338),(.167,.506),(.012,.696)], .379,.143,(.084,.409,.468))
        f.wire(GILT,[(0,.231,.485),(.158,.307,.43),(.307,.294,.345)],.025)
        f.gem(LIGHT,.133,.192,.435,.102,.033,.031,6,.312)
        f.plate(GILT,[(.11,.094),(.229,.126),(.278,.222),(.306,.027),(.237,-.087)],
                .38,.14,(.226,.028,.448))
        for j in range(3):
            x = .049+j*.073
            f.tube(ENAMEL if j != 1 else GILT, [(x,.042-j*.014,.352,.077),
                   (x+.036,-.089,.375,.073),(x+.014,-.209+j*.039,.332,.049),
                   (x-.032,-.459+j*.104,.267,.004)],7)
        f.tube(GILT,[(.032,.054,.479,.042),(.156,.025,.459,.048),(.207,-.102,.433,.007)])
    f.plate(GILT,[(0,.691),(.061,.447),(.048,.133),(.082,.066),(0,.032),
                  (-.082,.066),(-.048,.133),(-.061,.447)],.449,.12,(0,.298,.556))
    f.gem(LIGHT,0,.408,.531,.04,.088,.027,4)


def _wolf(f):
    # Eclipse medallion. Two lunar sickles swing independently behind the ruff.
    f.turn(IRON,[(-.814,.108,.079,-.04),(-.528,.347,.236,-.013),(-.22,.477,.324,0),
                 (.129,.516,.263,-.006),(.291,.463,.201,-.016),(.503,.233,.151,-.069),
                 (.557,.076,.08,-.099)],14)
    for _ in f.both():
        crescent = []
        for j in range(15):
            a = .081+j*.201
            crescent.append((.873*sin(a), .851*cos(a), -.304, .005+.111*sin(j*pi/14)**1.6))
        f.tube(SWING, crescent, 7)
        for j in (3,6,9):
            x, z, d, r = crescent[j]
            f.gem(SWING, x*1.125,z*1.138,d,.042,.073,.069,4, -j*.201)
        # Pointed ears with a rolled outer rim and dark inner fold.
        f.plate(ENAMEL,[(.185,.372),(.391,.62),(.683,.856),(.706,.481),(.59,.137),(.427,.044)],
                -.045,.148,(.504,.405,.15))
        f.plate(IRON,[(.339,.354),(.479,.61),(.642,.754),(.622,.493),(.514,.222)],
                .098,.103,(.522,.418,.156))
        f.tube(GILT,[(.28,.427,.087,.041),(.484,.634,.111,.031),(.659,.797,.058,.005)])
        f.plate(ENAMEL,[(.414,.275),(.535,.497),(.53,.339),(.623,.488),(.545,.249)],.146)
        # Layered cheek tufts sweep down and back. Each has a carved ridge.
        for j, (tipx, tipz) in enumerate(((.688,.087),(.778,-.109),(.757,-.355),(.644,-.567),(.474,-.754),(.23,-.923))):
            x = [.292,.383,.388,.353,.212,.064][j]
            z = [.396,.277,.122,-.036,-.174,-.419][j]
            d = [.064,.11,.144,.097,.083,.024][j]
            f.plate(ENAMEL if j%2 == 0 else IRON,
                    [(x-.102,z-.181),(x+.014,z),(x+.179,z-.073),(tipx,tipz),(x+.041,z-.342)],
                    d,.204,(x+.098,z-.18,d+.147))
            f.tube(GILT if j in (2,4) else ENAMEL,[(x+.051,z-.111,d+.109,.025),
                   (x+.138,z-.206,d+.15,.046),(tipx-.015,tipz+.017,d+.024,.004)],5)
        f.gem(IRON,.233,.139,.278,.242,.139,.085,8,.331)
        f.plate(ENAMEL,[(.035,.152),(.085,.396),(.245,.467),(.459,.347),(.419,.257),(.271,.234),(.14,.126)],
                .298,.155,(.181,.286,.421))
        f.tube(GILT,[(.068,.102,.369,.018),(.207,.217,.388,.035),(.369,.266,.342,.022),(.479,.326,.243,.005)],5)
        f.gem(LIGHT,.227,.119,.366,.135,.052,.026,8,.347)
        f.gem(IRON,.223,.118,.395,.016,.038,.009,4,.189)
        f.plate(ENAMEL,[(.149,.031),(.39,.122),(.51,.024),(.606,-.151),(.427,-.095),(.322,-.156)],
                .248,.142,(.358,.016,.382))
    # A long bridge and projecting split muzzle carry the nostrils.
    f.turn(ENAMEL,[(-.235,.193,.161,.335),(-.084,.152,.217,.287),(.095,.105,.15,.239),
                   (.349,.102,.115,.217),(.497,.033,.086,.124)],10)
    f.turn(IRON,[(-.671,.07,.09,.184),(-.572,.186,.14,.227),(-.437,.238,.142,.264),
                 (-.214,.28,.11,.266),(-.114,.157,.084,.299)],10)
    f.gem(ENAMEL,0,-.479,.42,.171,.084,.061,9)
    for _ in f.both():
        f.plate(GILT,[(.016,-.214),(.118,-.069),(.239,-.111),(.344,-.213),(.216,-.262),(.067,-.299)],
                .446,.179,(.126,-.189,.589))
        f.tube(GILT,[(.214,-.233,.462,.056),(.202,-.336,.49,.044),(.163,-.453,.475,.005)],7)
        f.tube(GILT,[(.118,-.52,.438,.044),(.139,-.471,.481,.036),(.117,-.388,.509,.005)],7)
        for x in (.036,.104):
            f.tube(GILT,[(x,-.26,.474,.036),(x-.007,-.339,.467,.009)],5)
            f.tube(GILT,[(x,-.545,.48,.028),(x-.008,-.485,.478,.006)],5)
        f.tube(ENAMEL,[(.269,-.321,.317,.058),(.204,-.543,.37,.074),(.067,-.634,.337,.044)])
        for x,z in ((.121,-.172),(.17,-.198),(.116,-.223)):
            f.gem(IRON,x,z,.568,.013,.01,.012,5)
    f.turn(IRON,[(-.24,.039,.025,.565),(-.175,.12,.087,.559),(-.1,.145,.106,.525),
                 (-.076,.113,.066,.493)],10)
    for _ in f.both():
        f.tube(ENAMEL,[(.038,-.147,.646,.007),(.063,-.118,.634,.015),(.112,-.12,.595,.004)], 5)
    f.gem(GILT,0,.376,.363,.066,.128,.032,4)
    f.gem(LIGHT,0,.382,.402,.032,.067,.02,4)
    f.gem(GILT,0,-.721,.177,.11,.169,.061,4)
    f.gem(LIGHT,0,-.728,.243,.058,.104,.037,4)


def _reliquary(f):
    # The castle's travelling relic: a ruby suspended in an open vampire coffin.
    outline = [(0,.962),(.251,.826),(.495,.476),(.445,.064),(.266,-.769),(0,-.979)]
    def inset(amount):
        shape = [(x*amount,z*amount) for x,z in outline]
        return shape + [(-x,z) for x,z in reversed(shape[1:-1])]
    f.plate(GILT,inset(1),.019,.223)
    f.plate(ENAMEL,inset(.947),.063,.101)
    f.plate(IRON,inset(.795),.133,.084)
    for _ in f.both():
        # High collar and pleated cape end in three points on either side.
        f.plate(SWING,[(.088,.121),(.482,.338),(.931,.658),(.872,.438),(.689,.165),(.657,-.099),
                       (.292,-.36)],-.188,.078,(.504,.128,-.023))
        f.tube(SWING,[(.237,.18,-.119,.032),(.561,.391,-.131,.043),(.784,.558,-.133,.026),
                      (.998,.768,-.193,.005)])
        for i in range(3):
            x = .683-i*.191
            z = -.487-i*.187
            f.plate(SWING,[(x-.182,.037),(x-.065,.249),(x+.054,.063),(x+.09,z+.258),
                           (x+.284-i*.064,z),(x-.011,z+.176)],-.201,.099,(x-.004,-.161,-.058))
        f.wire(GILT,[(x*.817,z*.82,.127) for x,z in outline],.021)
        f.wire(GILT,[(x*.929,z*.938,.081) for x,z in outline],.012)
        f.plate(GILT,[(.324,.223),(.36,.55),(.411,.842),(.469,.573),(.465,.282)],.129,.142,(.402,.457,.214))
        for i in range(4):
            f.gem(GILT,.366-i*.039,-.112-i*.173,.108,.026,.047,.032,4,-.194)
        # Grotesque over the lintel with a pair of polished, curved fangs.
        f.plate(ENAMEL,[(.017,.393),(.207,.483),(.368,.598),(.312,.294),(.206,.196),(.078,.188)],
                .193,.122,(.196,.327,.346))
        f.tube(GILT,[(.032,.292,.236,.014),(.114,.383,.318,.039),(.243,.414,.312,.028),
                     (.357,.559,.242,.006)],6)
        f.gem(IRON,.179,.305,.349,.113,.059,.037,7,.321)
        f.gem(LIGHT,.179,.296,.379,.08,.027,.031,6,.29)
        f.tube(GILT,[(.214,.237,.259,.077),(.249,.169,.283,.074),(.232,.042,.319,.052),
                     (.177,-.207,.361,.005)],9)
        f.tube(GILT,[(.125,.226,.271,.045),(.134,.156,.294,.033),(.099,.049,.304,.004)],7)
        # A double lancet, finials and drops frame the stone rose at its apex.
        f.tube(GILT,[(.227,.361,.168,.026),(.26,.525,.151,.031),(.165,.649,.175,.022),
                     (.032,.716,.16,.016)],6)
        for j in range(4):
            a = pi*(j+.5)/4
            f.gem(ENAMEL,.115*sin(a),.562+.115*cos(a),.207,.042,.069,.038,6,-a)
        f.wire(GILT,[(.216,-.377,.12),(.125,-.542,.133),(0,-.675,.133)],.022)
        f.tube(GILT,[(.129,-.653,.137,.025),(.079,-.74,.173,.03),(0,-.836,.146,.006)],5)
    f.gem(GILT,0,.561,.262,.096,.102,.04,8)
    f.gem(LIGHT,0,.561,.308,.062,.067,.029,8)
    f.gem(GILT,0,.354,.269,.073,.157,.093,4)
    # Wide lower facets catch the pulse even at a distance.
    f.turn(LIGHT,[(-.501,.032,.031,.293),(-.469,.106,.103,.293),(-.373,.161,.147,.293),
                  (-.275,.146,.132,.297),(-.125,.078,.071,.293),(.034,.005,.005,.3)],9)
    f.gem(LIGHT,0,-.745,.196,.041,.073,.03,4)


def _knight(f):
    # Ghost jouster. The visor's ribs step down an angular projecting bevor.
    f.turn(IRON,[(-.733,.162,.188,.017),(-.572,.291,.227,.038),(-.282,.399,.29,.055),
                 (.061,.408,.301,.02),(.253,.34,.282,-.011),(.355,.211,.212,-.032),
                 (.421,.08,.119,-.038)],14)
    f.turn(GILT,[(.382,.081,.074,-.033),(.431,.137,.107,-.024),(.497,.098,.081,-.023)],10)
    # Three curved barbs bend the plume to one side as in a hard charge.
    for j in range(3):
        f.tube(ENAMEL if j != 1 else GILT,[(0,.464,-.053,.059),
               (-.128+j*.096,.642,-.049,.083),(-.075+j*.147,.819-j*.071,-.073,.094),
               (.148+j*.101,.922-j*.093,-.07,.095),(.411+j*.058,.854-j*.12,-.058,.054),
               (.636+j*.017,.666-j*.131,-.06,.005)],7)
    for _ in f.both():
        # Etched jousting lances cross behind the gorget.
        f.tube(IRON,[(-.643,-.979,-.374,.04),(.642,.359,-.379,.036),(.73,.449,-.379,.031)],7)
        f.tube(GILT,[(.641,.36,-.372,.044),(.693,.409,-.372,.071),
                     (.817,.547,-.374,.066),(.962,.699,-.385,.004)],6)
        f.tube(GILT,[(-.418,-.749,-.372,.055),(-.369,-.694,-.372,.05),(-.292,-.634,-.372,.124)],7)
        f.tube(GILT,[(-.653,-.985,-.375,.052),(-.595,-.919,-.375,.044)],6)
        # Flying pennants. Their hidden roots are close to the common pivot.
        for j in range(2):
            # The folds cross the grain of each swallowtail pennant.
            top = [(.221,-.05),(.465,.148),(.62,.32),(.76,.185),(.885,.119),(.991,.164)]
            low = [(.177,-.208),(.432,-.15),(.604,.075),(.749,-.046),(.855,-.097),(.976,-.061)]
            rows = []
            for k, ((x,z), (x2,z2)) in enumerate(zip(top,low)):
                a,b = x*(1-j*.09),z-j*(.081+.055*k)
                c,d = x2*(1-j*.09),z2-j*(.062+.044*k)
                e = [-.303,-.28,-.235,-.35,-.274,-.22][k] + j*.063
                mid = (a+c)*.5 - (.098 if k == 5 else .008)
                h = (b+d)*.5
                rows.append([(a,b,e),(mid,h,e+.041),(c,d,e),(c,d,e-.018),
                             (mid,h,e+.023),(a,b,e-.018)])
            f.rings(SWING,rows)
        # Beaded gorget with two flared, stepped pauldrons.
        for j in range(2):
            x,z = .332+j*.087, -.411-j*.147
            f.plate(ENAMEL,[(x-.336,z-.189),(x-.21,z+.015),(x+.103,z+.084),(x+.303,z-.06),
                            (x+.395,z-.213),(x+.049,z-.118),(x-.187,z-.302)],
                    -.022-j*.086,.164)
            f.wire(GILT,[(x-.178,z-.276,-.028-j*.074),(x+.053,z-.095,-.022-j*.079),
                         (x+.36,z-.195,-.038-j*.066)],.025)
        f.plate(ENAMEL,[(.002,.121),(.043,.386),(.244,.299),(.398,.071),(.34,-.09),(.117,-.029)],
                .23,.176,(.121,.175,.385))
        f.wire(GILT,[(.011,.079,.373),(.198,.026,.35),(.372,.015,.254)],.029)
        f.gem(IRON,.398,-.032,.194,.111,.124,.093,10)
        f.gem(GILT,.389,-.029,.283,.071,.078,.051,8)
        f.gem(LIGHT,.389,-.03,.334,.031,.034,.019,7)
        f.gem(LIGHT,.164,-.071,.344,.156,.035,.025,6,.145)
        # The visor is a steel beak over a recessed glowing eye slit.
        f.plate(IRON,[(0,-.132),(.337,-.068),(.39,-.178),(.301,-.434),(.152,-.613),(0,-.697)],
                .305,.159,(.04,-.306,.557))
        f.tube(GILT,[(0,-.141,.463,.032),(.203,-.118,.421,.024),(.367,-.072,.304,.013)])
        for j in range(4):
            x = .067+j*.066
            f.tube(GILT,[(x,-.19+j*.012,.508-j*.035,.014),
                         (x,-.304,.556-j*.043,.021),(x*.673,-.548+j*.047,.475-j*.029,.01)],5)
        f.wire(GILT,[(0,-.69,.341),(.176,-.595,.337),(.307,-.443,.311),(.385,-.21,.3)],.022)
        f.wire(ENAMEL,[(0,-.807,.103),(.221,-.692,.141),(.362,-.42,.111)],.079,7)
    f.plate(GILT,[(0,.438),(.048,.273),(.032,-.019),(0,-.13),(-.032,-.019),(-.048,.273)],
            .366,.129,(0,.171,.437))
    f.gem(IRON,0,.144,.446,.084,.132,.044,4)
    f.gem(LIGHT,0,.144,.493,.057,.095,.025,4)
    f.gem(GILT,0,-.788,.203,.157,.151,.076,6)
    f.gem(LIGHT,0,-.798,.283,.079,.094,.028,4)


def build(name):
    """Create the five material meshes at the origin, facing negative Y."""
    sculpt = {
        'hellStage': _guitar,
        'dragonPass': _dragon,
        'thunderThrone': _hammer,
        'batVillage': _bat,
        'wolfWood': _wolf,
        'draculaCastle': _reliquary,
        'tournament': _knight,
    }[name]
    forge = Forge()
    sculpt(forge)
    return forge.finish(name)
