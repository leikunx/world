"""Workstation-only CPU depth pass. No OpenGL context required."""
import ctypes as ct
import subprocess
from pathlib import Path
import numpy as np
from source import CACHE

src = Path(__file__).with_suffix(".cpp")
lib = CACHE / "raster.so"
if not lib.exists() or lib.stat().st_mtime < src.stat().st_mtime:
    subprocess.run(["c++", "-std=c++17", "-shared", "-fPIC", "-O3", str(src), "-o", str(lib)], check=True)
_raster = ct.CDLL(str(lib)).raster
_raster.argtypes = [ct.c_void_p, ct.c_void_p, ct.c_int, ct.c_void_p, ct.c_void_p,
                    ct.c_int, ct.c_int, ct.c_int, ct.c_void_p, ct.c_float, ct.c_void_p]
_raster.restype = None


def draw(v, t, depth, ids=None, id=0, limit=None, ceiling=999, edges=None):
    p = np.ascontiguousarray(v, "f")
    t = np.ascontiguousarray(t, "i")
    assert depth.dtype == np.float32 and depth.flags.c_contiguous
    for data, dtype in [(ids,np.uint16),(limit,np.float32),(edges,np.uint8)]:
        assert data is None or (data.dtype == dtype and data.shape == depth.shape and data.flags.c_contiguous)
    assert t.shape == (len(t),3) and p.shape == (len(p),3)
    assert len(t)==0 or t.min()>=0 and t.max()<len(p)
    _raster(p.ctypes.data, t.ctypes.data, len(t), depth.ctypes.data,
            None if ids is None else ids.ctypes.data, depth.shape[1], depth.shape[0],
            id, None if limit is None else limit.ctypes.data, ceiling,
            None if edges is None else edges.ctypes.data)
