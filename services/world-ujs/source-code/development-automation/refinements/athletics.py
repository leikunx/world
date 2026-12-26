"""Flat markings and scaled equipment for the two Jingjiang sports sites.

The scale is a fit inside the old street grid. Horizontal dimensions of the
fixtures are design estimates. All heights are in the campus coordinate system.
"""
from math import sin, cos, pi

ORIGIN = (-519.6, 410.)
SCALE = .84


def quad(p, pts, color):
    p.mesh(pts, [(0, 1, 2), (0, 2, 3)], color)


def flat(p, x, y, w, d, z, color):
    quad(p, [((x+u*w)*SCALE, (y+v*d)*SCALE, z)
             for u, v in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))], color)


def block(p, x, y, w, d, z, height, color):
    p.block(x*SCALE, y*SCALE, z, w*SCALE, d*SCALE, height, color)


def strip(p, a, b, width, z, color):
    dx, dy = b[0]-a[0], b[1]-a[1]
    k = width*.5/(dx*dx+dy*dy)**.5
    quad(p, [((x+dy*k*i)*SCALE, (y-dx*k*i)*SCALE, z)
             for (x, y), i in ((a, 1), (b, 1), (b, -1), (a, -1))], color)


def arc(p, x, y, radius, width, z, color, start=0., span=2*pi, steps=48):
    def pair(t):
        return [((x+r*cos(t))*SCALE, (y+r*sin(t))*SCALE, z)
                for r in (radius+width/2, radius-width/2)]
    a, b = pair(start)
    for j in range(1, steps+1):
        c, d = pair(start+span*j/steps)
        quad(p, [a, c, d, b], color)
        a, b = c, d


def painted_rectangle(p, x, y, w, d, line, z, color):
    for side in (-1, 1):
        flat(p, x+w/2*side, y, line, d+line, z, color)
        flat(p, x, y+d/2*side, w-line, line, z, color)


def flecks(p, rng, x, y, w, d, z, palette, n, size):
    """Small irregular surface marks without borrowing imagery from map tiles."""
    for _ in range(n):
        cx, cy = rng.uniform(-.5, .5, 2)*[w, d]+[x, y]
        rx, ry = rng.uniform(.22, 1., 2)*size
        vertices = [((cx+u*rx)*SCALE, (cy+v*ry)*SCALE, z+rng.uniform(-.001, .001))
                    for u, v in ((-.8, -.43), (.4, -.9), (1., .28), (.31, .89), (-.74, .56))]
        p.mesh(vertices, [(0, 1, 2), (0, 2, 3), (0, 3, 4)], palette[int(rng.integers(len(palette)))])
