"""009. The six front piers frame two stone returns and three recessed
sets of glazed doors in the campus construction office's photograph 010.
Their proportions are estimates. The entrance stays closed.
"""
import numpy as np

ANCHOR = (101.6452446, -79.63792038)
YAW = -1.37880741362786
FRAME = (138.943, -71.864, 13.786, 132.)


def detail(m):
    # Preserve the landing, relief, each support, and the transom windows.
    old = m.original_triangles(231)
    keep = np.ones(len(old), dtype=bool)
    wall = m.part("009-01 门厅两端实墙与石材拼接", 231, "wall")
    glass = m.part("009-02 三樘内凹玻璃门和亮窗", 231, "wall")
    frame = m.part("009-03 门扇分格、深色门套", 231)
    trim = m.part("009-04 双排门拉手与门槛", 231)
    for i in range(5):
        first = 6282 + 384*i
        before = old[first:first+96]
        if (before[:, :, 1].min() < 14.29 or before[:, :, 1].max() > 14.77
                or before[:, :, 2].max() > 15.12):
            raise ValueError("Door bays changed")
        center = (i-2)*3.995
        keep[first:first+96] = False
        m.cut(231, first, 96)
        if i in (0, 4):
            # Return in shadow. Five courses are visible above the steps.
            wall.block(center,14.58,9.97,4.01,.37,5.08,"b7a999")
            for k in range(6):
                for j in range(3):
                    wall.block(center+(j-1)*1.331,14.38,10+k*.838,1.322,.075,.827,
                               ("d2c4ae","cdbda9","d5c6b1")[(2*j+k)%3])
            wall.block(center,14.28,9.98,4.00,.20,.23,"908271")
            continue
        wall.block(center,14.60,14.08,4.00,.39,1.02,"af9f89")
        frame.block(center,14.32,14.00,4.01,.32,.19,"554435")
        trim.block(center,14.25,9.98,3.96,.57,.108,"82776c")
        # Three broad glazed leaves with vertical mullions and a transom.
        for j in range(3):
            x = center+(j-1)*1.286
            for row in range(2):
                tint = (("6e6a60","757168","837865"),("b2a386","baa987","baa78e"))[row][(i+j)%3]
                glass.block(x,14.53,10.05+row*2,1.275,.17,1.93,tint)
                frame.block(x,14.39,10.11+row*2,1.15,.058,.052,"897864")
            trim.block(x+.443,14.232,10.84,.041,.077,.79,"dcc083")
            for z in (10.90,11.56):
                trim.block(x+.443,14.29,z,.06,.16,.062,"968066")
        for j in range(4):
            x = center+(j-1.5)*1.286
            frame.block(x,14.335,9.99,.119,.24,4.11,"3b332e")
        for z in (10.08,11.968,13.946):
            frame.block(center,14.325,z,3.88,.24,.111,"473c34")
    # The side cheeks and bay head make the offset behind the six columns
    # visible from the west steps. They stop at the existing closed wall.
    for x in (-9.91,-5.99,5.99,9.91):
        wall.block(x,13.34,9.98,.19,2.16,4.94,"ac9985")
    wall.block(0,13.18,14.64,20.1,3.21,.22,"9d9181")
    m.retain(231, keep)
