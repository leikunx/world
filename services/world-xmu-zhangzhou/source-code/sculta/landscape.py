"""Outdoor corrections read on the XMU and XUJC campus plans.

All coordinates are approximate, local metres. The small links hidden by tree
crowns are inferred. Keep the original surveyed pixels and separate the
operational ground classification from the illustration cover.
"""
import cv2
import numpy as np


def gardens(land, pt, path):
    # North and south breezeways beside the main square. Hard paving under
    # the four roofed passages, including the paths up to their open bays.
    for start, end, z in [
        (-128, -107, 3), (-61, -31, -8.5), (31, 61, -8.5), (104, 133, 3)
    ]:
        path([(start, z), (end, z)], 4.2, 2)
        middle = (start + end) / 2
        aisle = middle if z > 0 else np.sign(middle) * 43
        path([(aisle, 32), (aisle, -26), (aisle, -53)], 4.7, 2)
        path([(aisle, -53), (start, -53), (end, -53)], 3, 2)
    # The library square's curved water steps project from the promenade.
    # The east embankment below the steps meets open water on either side.
    bank = [(-65, -146), (-36, -146), (-22, -146.5), (-10, -148),
            (0, -149), (10, -148), (30, -146), (60, -143)]
    edge = np.array([pt(*p) for p in [(-65, -164), *bank, (60, -164)]], np.int32)
    cv2.fillPoly(land, [edge], 4)
    path([(x,z+3.4) for x,z in bank], 4.2, 2)
    # Keep the six over-water spans as distinct bridges. The boardwalk
    # approaches follow the two banks, never paint a trail over the channel.
    lake = land == 4
    for pts, width in [
        ([(-194,-401),(-189,-394),(-180,-378),(-173,-356),(-167,-335)], 3.6),
        ([(-218,-391),(-211,-381),(-205,-369),(-196,-351),(-192,-332),
          (-191,-321),(-187,-306),(-186,-292),(-184,-278)], 3.25),
        # The peninsula has a lower waterside edge and an inner curving
        # garden walk among trees. A short spur leads to the lotus lookout.
        ([(-129,-251),(-115,-252),(-100,-249),(-85,-247),(-70,-247.5),
          (-55,-251),(-44,-257)], 3.4),
        ([(-98,-248),(-94,-241),(-92,-235)], 2.7),
    ]:
        path(pts, width, 2)
    land[lake] = 4


def additional_banks(land, pt, path, spans):
    # J29-03 and the plan show separate water on the two sides of the
    # music shell. The oblique chart merges timber, tree crowns and banks.
    def fill(points, kind):
        cv2.fillPoly(land, [np.array([pt(*p) for p in points], np.int32)], kind)
    fill([(-269,-511),(-261,-502),(-253,-503),(-245,-511),(-236,-517),
          (-228,-518),(-232,-503),(-244,-496),(-247,-488),(-258,-476),
          (-273,-471),(-282,-500)],4)
    fill([(-224,-479),(-241,-489),(-251,-484),(-259,-478),(-269,-468),
          (-270,-463),(-260,-467),(-241,-476)],1)
    fill([(-277,-458),(-268,-470),(-249,-485),(-231,-487),
          (-225,-475),(-256,-452),(-278,-440)],1)
    fill([(-207,-517),(-187,-530),(-174,-532),(-165,-535),(-159,-540),
          (-152,-546),(-144,-550),(-140,-545),(-153,-533),
          (-166,-524),(-183,-508),(-193,-505)],4)
    # A side arm below the science buildings and the junction at Nanqiao.
    fill([(151,-180),(169,-169),(181,-160),(199,-153),(211,-148),
          (218,-138),(187,-140),(163,-147),(141,-153)],4)
    fill([(324,-121),(345,-116),(361,-116),(377,-116),(387,-113),
          (398,-104),(358,-97),(344,-98),(322,-102)],4)
    # The northern canal flows out of Cui Lake and turns towards Nanqiao.
    fill([(603,-126),(603,-147),(606,-176),(612,-205),(618,-206),
          (616,-172),(616,-148),(612,-123),(604,-111),(589,-102),
          (582,-108)],4)
    # Connect the footpaths to dry abutments. Do not replace the water
    # underneath a bridge with road or grass, even at a signalised junction.
    wet = land == 4
    for pts, width, kind in [
        ([(145,-122),(157,-125),(169,-139)],3.9,2),
        ([(157,-107),(159,-122),(158,-130)],4.5,2),
        ([(115,-140),(151,-136),(168,-135),(197,-129),(246,-115),
          (308,-108),(345,-97)],3.3,2),
        ([(151,-184),(188,-165),(219,-151),(249,-143),(323,-142),(361,-124)],5,2),
        ([(352,-88),(353,-96),(353,-122),(353,-145)],3.7,2),
        ([(342,-90),(361,-92),(374,-88)],4.1,2),
        ([(-280,-515),(-267,-511),(-259,-513),(-246,-522),(-236,-530)],4.4,2),
        ([(-240,-496),(-232,-487),(-225,-476),(-217,-465)],3,2),
        ([(-178,-545),(-172,-539),(-181,-536),(-188,-537),(-199,-548)],4,2),
        ([(-155,-526),(-151,-520),(-148,-509)],3.5,2),
        ([(515,-151),(555,-154),(575,-157),(602,-161)],4.8,2),
        ([(595,-157),(594,-147),(590,-137),(580,-133),(567,-133)],3,2),
        ([(597,-168),(606,-219),(614,-252),(626,-305)],3.4,2),
        ([(622,-160),(631,-186),(631,-215),(632,-230),(635,-241),(646,-265)],3.8,2),
        ([(620,-162),(680,-162),(720,-162)],5.8,2),
    ]:
        path(pts,width,kind)
    land[wet] = 4
    for p in spans[6:]:
        x,z,dx,dz=p["x"],p["z"],p["a"],p["b"]
        side=p["width"]/2
        def at(u,v):
            return (x+u*dx-v*dz,z+u*dz+v*dx)
        wet_half=p["length"]*.5-3.1
        fill([at(a*wet_half,b*(side+1.9))
              for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],4)
        for s in (-1,1):
            # Short paved landing at each end, plus room to turn a bike
            # without clipping the outer railing.
            u=s*p["length"]*.5
            fill([at(u+s*k,t*(side+.6))
                  for k,t in [(-2.3,-1),(4,-1),(4,1),(-2.3,1)]],2)


def hillside(land, pt, path):
    # A narrow perimeter road below the ranges, around the inlet. P gives
    # its topology, z19 is used to register the field and the water's edge.
    def fill(points, kind):
        cv2.fillPoly(land, [np.array([pt(*p) for p in points], np.int32)], kind)
    fill([(-177,-594),(-155,-680),(-132,-702),(-11,-704),(23,-707),
          (45,-690),(50,-634),(42,-615),(-42,-604),(-80,-592),(-120,-561),
          (-154,-541),(-175,-572)],1)
    # Shallow side arm at the eastern end, continuous with the narrow
    # crossing at the music square.
    fill([(-158,-541),(-150,-550),(-118,-568),(-95,-582),(-87,-595),
          (-69,-601),(-37,-607),(-27,-607),(-25,-598),(-10,-598),
          (-2,-596),(-3,-591),(-13,-586),(-28,-589),(-71,-576),
          (-94,-573),(-135,-549),(-156,-534)],4)
    path([(-171,-557),(-183,-587),(-186,-622),(-178,-662),
          (-163,-687),(-125,-710),(-38,-716),(18,-718),(38,-699),
          (49,-681),(53,-659),(52,-634),(48,-611),(36,-579)],3.1,2)
    path([(21,-698),(29,-680),(35,-659),(36,-642),(34,-618)],12,2)
    path([(-156,-527),(-123,-548),(-84,-569),(-55,-577),(-27,-581),
          (-7,-580),(12,-578),(33,-572),(65,-558)],7,3)

    # P, J07-03. Long axis from Nanyang Rd to the summit. Only the
    # approach and the road at the foot of the hill are at zero grade.
    fill([(-269,-132),(-246,-131),(-258,-114),(-299,-102),(-311,-103),
          (-309,-123)],2)
    path([(-251,-124),(-284,-117),(-313,-112),(-413,-87)],4.3,7)
    path([(-413,-87),(-413,-76),(-417,-70),(-430,-65),(-438,-49),
          (-451,-33)],2.5,7)
    path([(-413,-87),(-432,-82),(-448,-89),(-454,-106),(-475,-130),
          (-502,-135),(-534,-149),(-551,-149),(-569,-115)],2.5,7)
    # Guihuashan Rd. Leave a continuous dry way between the hillside
    # and the dormitories. The asphalt sits below the path leading up.
    path([(-613,-120),(-579,-109),(-533,-84),(-508,-56),(-473,-31),
          (-447,-19),(-422,-8),(-406,4),(-381,44),(-361,87),(-337,139)],7.4,3)
    path([(-424,-5),(-403,9),(-387,4),(-367,-6),(-334,-17)],3.5,2)


def cui_lake(land, pt, path):
    # Four islets opposite the north stands. The shelter is on the
    # opposite bank, approached by the path past the activity centre.
    # The apron outside the hall must not divide the lake in two.
    def fill(points, kind):
        cv2.fillPoly(land, [np.array([pt(*p) for p in points], np.int32)], kind)
    fill([(602,-403),(620,-397),(655,-425),(680,-452),(704,-450),
          (728,-410),(658,-388),(616,-366)],1)
    fill([(609,-365),(613,-378),(628,-391),(644,-405),(657,-413),
          (665,-428),(673,-445),(681,-451.6),(687,-452),(693,-451),(704,-442),
          (720,-426),(753,-420),(785,-426),(808,-414),(835,-418),
          (861,-426),(876,-429),(882,-426),(875,-412),(865,-409),
          (830,-398),(814,-395),(812,-371),(803,-360),(784,-355),
          (775,-345),(780,-326),(747,-309),(723,-304),(702,-296),
          (687,-293),(642,-298),(634,-307),(637,-321),(631,-336),
          (620,-345),(615,-356)],4)
    fill([(635,-308),(651,-304),(644,-279),(630,-246),(622,-229),
          (614,-229),(628,-276)],4)
    # Restore the road junctions, then clip their pavement at the true
    # shoreline. The two road spans are added later as independent decks.
    wet=land==4
    for pts,width,kind in [
        ([(597,-374),(601,-386),(622,-399),
          (649,-421),(664,-448),(676,-479)],7,3),
        ([(596,-394),(598,-373),(608,-346),(619,-313),(627,-297),
          (650,-290),(687,-285),(723,-290),(751,-301),(782,-317),
          (805,-336),(829,-357),(854,-377),(879,-400),(921,-431)],7,3),
        ([(623,-392),(639,-404),(656,-419),(670,-447),(674,-456),
          (686,-454),(698,-450),(715,-436),(738,-430),(767,-429),
          (788,-434),(800,-433),(820,-425)],3,2),
        ([(601,-376),(610,-368),(616,-349),(629,-328),(629,-310),
          (632,-301)],2.7,2),
        ([(650,-294),(674,-291),(701,-291),(738,-302),(763,-313),
          (783,-325),(792,-341),(807,-353)],2.8,2),
        ([(820,-426),(796,-448),(764,-460),(720,-472),(678,-480),
          (636,-492),(604,-508),(584,-526),(563,-532),(545,-527),
          (526,-512),(512,-491)],7.6,3),
        ([(834,-369),(824,-383),(827,-394)],2.8,2),
        ([(685,-454),(685,-460),(682,-469),(671,-474)],2.8,2),
        ([(645,-287),(642,-278),(635,-256),(632,-236),(621,-194)],3.3,2),
        # Go around the outside of the 400 m bend to reach the
        # north end of the stands (VA1-0412), never across the lanes.
        ([(777,-269),(787,-264),(796,-259),(805,-251),(816,-245),(845,-248)],3.2,2),
        ([(479,-153),(495,-164),(516,-171),(543,-175),(566,-175),
          (588,-173),(600,-167)],2.7,2),
        ([(603,-126),(589,-130),(573,-130),(556,-127),(535,-129),
          (519,-131),(496,-126),(466,-120)],2.6,2),
    ]:
        path(pts,width,kind)
    land[wet]=4


def north_quarter(land,pt,path):
    """The street bows around the athletics track before it meets the lake.
    The isometric view resolves the lots. Use P to restore the hidden paths.
    """
    def fill(points, kind):
        cv2.fillPoly(land, [np.array([pt(*p) for p in points], np.int32)],kind)
    # The northern entrance lies across the avenue, between the hotel
    # forecourt and the pool. Its short western branch follows the fence.
    fill([(796,-86),(813,-86),(828,-33),(836,-26),(835,-8),
          (802,12),(802,-29)], 1)
    fill([(816,-65),(860,-66),(879,-32),(883,-19),
          (838,1),(824,-10),(817,-27)],2)
    fill([(787,-64),(796,-66),(804,-33),(791,-29)],2)
    for pts,w in [
        ([(747,10),(775,-5),(798,-17),(821,-27)],6.7),
        ([(832,1),(827,-13),(821,-27),(807.5,-49),(805,-72),
          (807,-90),(807,-113),(810,-143),(813,-166),(825,-201),
          (841,-240),(854,-270),(856,-322),(852,-351),(848,-374)],7.1),
        ([(619,-88),(807,-88),(855,-90),(919,-92),(1022,-94),(1088,-97)],7.4),
        ([(853,-269),(899,-270),(937,-270),(1012,-268),
          (1026,-261),(1051,-240),(1066,-211),(1074,-170),(1079,-99)],6.8),
    ]:
        path(pts,w+3.5,13)
        path(pts,w,3)
    # Broad, almost circular apron between the store and refectory.
    fill([(814,-98),(815,-127),(819,-149),(833,-177),(859,-168),
          (880,-148),(887,-98)],2)
    path([(824,-142),(853,-142),(875,-159),(887,-170),(901,-177),
          (943,-177),(979,-177),(1023,-177),(1067,-177)],12.7,2)
    # Paired shaded walks, crosscut at both ends of each dormitory court.
    for z in (-181,-172):
        path([(890,z),(1049,z),(1067,z-5)],5.4,2)
    for x in (910,939,966,996,1023,1049,1068):
        path([(x,-96),(x+1,-140),(x+1,-176)],3.3,2)
    for x in (917,940,967,997,1026,1050):
        path([(x,-182),(x+1,-215),(x+2,-255),(min(x+3,1027),-267)],3,2)
    # The narrow garden strip is interrupted at each court entrance.
    for a,b in ((921,987),(1004,1046)):
        path([(a,-177),(b,-177)],4.6,1)
    # The campus plan places Zijing Rd outside the lower ends of the
    # dormitories. Avoid interpreting shadow contours as diagonal roads.
    # The base chart has bands of deep shadow along the dining wings.
    # Retain the surveyed aprons, redrawing the two streets either side.
    bounds=np.zeros_like(land)
    cv2.fillPoly(bounds,[np.array([pt(*p) for p in [
        (350,-242),(351,-315),(380,-333),(439,-284),(408,-251)]],np.int32)],1)
    land[(bounds==1)&(land==3)]=2
    path([(361,-189),(361,-258)],7.1,3)
    path([(345,-307),(374,-321),(394,-336),(416,-359)],6,3)
    road=[(361,-256),(372,-262),(391,-266),(408,-268),
          (422,-279),(430,-289),(440,-299),(462,-322),(477,-338),(493,-351),
          (506,-357),(520,-361),(538,-364),(558,-367),(579,-369),(597,-374)]
    path(road,8.7,13)
    path(road[:5],5.5,3)
    path(road[4:8],3.5,3)
    path(road[7:],5.5,3)
    path([(390,-266),(390,-283),(384,-302),(379,-316)],3,2)
    path([(463,-328),(454,-343),(439,-367),(422,-391)],3.2,2)
    path([(511,-359),(498,-384),(479,-416),(468,-451)],3.2,2)
    # Irregular open pockets and two branches on the wooded slope.
    fill([(468,-249),(487,-323),(526,-345),(582,-349),(601,-303),
          (586,-235),(557,-183),(508,-178),(471,-201)],12)
    fill([(510,-240),(515,-264),(521,-283),(547,-296),
          (561,-283),(563,-254),(549,-218),(519,-216)],1)
    for pts in [
        [(481,-168),(482,-185),(490,-197),(499,-207),(517,-221),
         (523,-233),(526,-251),(537,-263),(547,-274),(553,-282),
         (567,-285),(581,-295),(601,-309),(615,-310)],
        [(476,-237),(489,-245),(510,-261),(525,-268),(537,-263)],
        [(517,-221),(504,-224),(482,-240),(448,-247)],
        [(526,-251),(521,-268),(518,-287),(501,-300),(494,-321),(482,-343)],
        [(554,-282),(538,-295),(537,-303),(546,-314),(568,-318)],
        [(499,-207),(513,-196),(525,-187),(540,-177)],
    ]:
        path(pts,2.8,2)
    fill([(521,-248),(526,-255),(534,-251),(533,-242),(526,-240)],2)
    fill([(511,-266),(517,-275),(523,-273),(527,-263),(517,-262)],2)

def fengting_lawn(land, pt):
    # J23-28. Leave the fork between the two end walls open, with
    # a tapering verge between the pale walk and the street tree wells.
    # Plan location from the fork, width and length estimated.
    bank=np.zeros_like(land)
    cv2.fillPoly(bank,[np.array([pt(*p) for p in [
        (559.5,-370.7),(562,-373.1),(568.2,-376.3),(575.6,-380.2),
        (578.1,-380.0),(580.0,-377.7),(578.1,-375.2),(570.0,-373.2),
        (564.5,-371.6),(561.7,-370.2)]],dtype=np.int32)],1)
    land[(bank==1)&(land==2)]=1


def dining_footway(land, pt):
    """Fill only the grass shadow after smoothing the roadway boundary."""
    # ZNQ-3210, ZNR-3340 and EW77-19. The tree shadows at the
    # curved crossing conceal a continuous stone footway and two
    # groups of cycle parking. Preserve both incoming carriageways.
    walk = np.zeros_like(land)
    cv2.fillPoly(walk, [np.array([pt(*p) for p in [
        (816,-148),(816,-166),(825,-191),(845,-190),
        (845,-163),(833,-150)]],np.int32)], 1)
    land[(walk == 1) & (land == 1)] = 2


def yulan_square(land,pt,path,garden):
    # The diagram casts the roof of the glass tower across the plaza.
    # Its shadow must not turn into a pond or interrupt either exit.
    def fill(points, kind):
        cv2.fillPoly(land,[np.array([pt(*p) for p in points],np.int32)],kind)
    fill([(40,-304),(108,-348),(134,-335),(112,-302),
          (166,-287),(145,-257),(118,-236),(83,-241),(58,-264)],2)
    fill([(98,-301),(116,-321),(128,-335),(111,-304)],1)
    fill([(108,-242),(148,-281),(154,-276),(115,-238)],1)
    fill([(128,-298),(158,-327),(168,-313),(140,-288)],1)
    fill([(p['x'],p['z']) for p in garden],1)
    # The plan also shows the parallel entrance walkway on the
    # economics side of the narrow planting beds.
    path([(126,-286),(143,-303),(160,-321),(168,-327)],3.9,2)
    path([(131,-302),(140,-293)],3.25,2)
    path([(149,-323),(158,-315)],3.25,2)
    path([(121,-291),(139,-310),(157,-332),(171,-348)],6.5,2)
    path([(48,-276),(69,-257),(106,-232),(144,-207),(192,-180),(223,-164)],4.5,2)
