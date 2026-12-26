"""Character wardrobe swatches and fixed cosmetics, in sRGB."""

from typing import NamedTuple


class Swatch(NamedTuple):
    name: str
    Main: str
    Accent: str
    Trim: str


SWATCHES = {
    'lanyu': (
        Swatch('海盐橙', '#db7d35', '#e6e9e8', '#285889'),
        Swatch('极光蓝', '#349fac', '#d6e9e7', '#315a8c'),
        Swatch('落日红', '#b94039', '#eacbb8', '#475b7a'),
    ),
    'qingxian': (
        Swatch('柑风', '#d77c3f', '#eee2cc', '#588ba9'),
        Swatch('青岚', '#598ca8', '#e6e7db', '#dda45f'),
        Swatch('晚霞', '#825578', '#e8b7a6', '#f2bf83'),
    ),
    'linling': (
        Swatch('霜翎', '#d5dee7', '#405979', '#91c6de'),
        Swatch('夜刃', '#3a3e57', '#777093', '#bfb0d6'),
        Swatch('丹鹤', '#a74c49', '#e8d6b9', '#bb9b62'),
    ),
    'lingchuan': (
        Swatch('松岚', '#dce6e3', '#76aaa5', '#b4b58f'),
        Swatch('泊月', '#627f9d', '#c3d4db', '#b4bdc8'),
        Swatch('枫影', '#944d43', '#bc9273', '#e0c290'),
    ),
    'tingxue': (
        Swatch('霜绡', '#d2e1ec', '#739dbb', '#b8cbd8'),
        Swatch('春水', '#aac8b9', '#467b76', '#e1cca7'),
        Swatch('暮雪', '#8c83ab', '#d7c8de', '#b6bacd'),
    ),
    'yanfei': (
        Swatch('晚绯', '#772f38', '#a04d48', '#c69d61'),
        Swatch('桃暮', '#b97569', '#704b64', '#e0b38a'),
        Swatch('墨瓣', '#494653', '#844456', '#bc9d79'),
    ),
    'qitang': (
        Swatch('绮棠', '#bf6e60', '#9a3d43', '#dfb778'),
        Swatch('丹心', '#ae4247', '#e9af90', '#e8c17a'),
        Swatch('烟绯', '#81708d', '#c589a1', '#d4bac3'),
    ),
    'chenzhou': (
        Swatch('银羽', '#242630', '#414652', '#acb4bd'),
        Swatch('寒潮', '#3d5264', '#647d87', '#b4ced1'),
        Swatch('玄烬', '#443743', '#79576d', '#c6a5a7'),
    ),
    'yelan': (
        Swatch('月鸢', '#302839', '#574265', '#b8bccf'),
        Swatch('流霜', '#637692', '#3f556a', '#c8d9de'),
        Swatch('绛夜', '#622f45', '#9c5f78', '#d7b6bb'),
    ),
    'linyu': (
        Swatch('薄荷', '#81bdae', '#365d70', '#e7d7b2'),
        Swatch('海潮', '#4c8caa', '#56676d', '#d1e4cf'),
        Swatch('橘浪', '#ce824f', '#5c7b78', '#e3d2aa'),
    ),
    'zhiqing': (
        Swatch('海盐', '#ede3cf', '#6a9fae', '#e3b98d'),
        Swatch('岛晴', '#a3c7b6', '#d8b096', '#e4d6ad'),
        Swatch('芋霞', '#b19bbd', '#797391', '#f0d8c3'),
    ),
}


class Face(NamedTuple):
    skin: str
    flush: str
    shade: str
    lips: str
    iris: str
    iris_rays: str
    hair: str
    sheen: str
    brows: str
    makeup: float


FACES = {
    'lanyu': Face(
        '#d39f87', '#b67566', '#97716e', '#9d5f56',
        '#263d53', '#75a6b6', '#152441', '#255780', '#273349', .10,
    ),
    'qingxian': Face(
        '#dcab91', '#c77564', '#a36a60', '#b65c50',
        '#50352c', '#b38450', '#2d2120', '#694538', '#3e2824', .41,
    ),
    'linling': Face(
        '#d1a595', '#ba727a', '#976979', '#935260',
        '#293e52', '#68899c', '#181f2d', '#3a4f6c', '#2f303b', .45,
    ),
    'lingchuan': Face(
        '#d1a38e', '#b77a6e', '#916d6d', '#925950',
        '#3d3027', '#846e54', '#171a1d', '#404449', '#29282a', .10,
    ),
    'tingxue': Face(
        '#dfb6a7', '#c68593', '#986579', '#aa4d69',
        '#58666d', '#a4bec1', '#1a1b22', '#454c61', '#2d313b', .48,
    ),
    'yanfei': Face(
        '#d4a087', '#c27865', '#a1706d', '#a35e51',
        '#64422a', '#c48c48', '#211a1b', '#513b37', '#38272a', .15,
    ),
    'qitang': Face(
        '#dfab92', '#c97164', '#a46b71', '#a94345',
        '#5d3a26', '#c49154', '#292021', '#573b32', '#422927', .71,
    ),
    'chenzhou': Face(
        '#c69e91', '#a97275', '#8f6979', '#84565e',
        '#404c60', '#8197b1', '#5b5d63', '#a6a7a9', '#464450', .10,
    ),
    'yelan': Face(
        '#d9a79d', '#b87487', '#865b70', '#812f4f',
        '#443348', '#926e91', '#1d1924', '#4f435b', '#322738', .64,
    ),
    'linyu': Face(
        '#c4936d', '#ad6b51', '#855b52', '#965a48',
        '#452d1c', '#9e713d', '#211e1a', '#4e4237', '#32271f', .07,
    ),
    'zhiqing': Face(
        '#dfb194', '#c78370', '#a27367', '#b76555',
        '#5d3d30', '#ab7a4f', '#44302b', '#845943', '#4b332b', .34,
    ),
}


class Cosmetics(NamedTuple):
    eyeshadow: str
    liner: str
    lip_highlight: str
    lip_roughness: float
    lip_glaze: float


COSMETICS = {
    'qingxian': Cosmetics('#ac6c62', '#3b2724', '#df967e', .38, .10),
    'linling': Cosmetics('#806779', '#24222e', '#bc818b', .46, .05),
    'tingxue': Cosmetics('#997084', '#23212e', '#d98eab', .33, .13),
    'qitang': Cosmetics('#a75651', '#362122', '#e58e7b', .30, .17),
    'yelan': Cosmetics('#744b74', '#1d1726', '#c27492', .36, .12),
    'zhiqing': Cosmetics('#a77669', '#4a342b', '#e3a58b', .37, .09),
}


class Details(NamedTuple):
    family: str
    underlayer: str
    hardware: str
    gem: str
    power: str


DETAILS = {
    'lanyu': Details('jet', '#253244', '#7c93a3', '#b3d1d2', '#78cfe0'),
    'qingxian': Details('jet', '#334655', '#8899a2', '#456c7e', '#8ad0e2'),
    'linling': Details('mech', '#303c51', '#87a0af', '#9fc7d6', '#89d8e2'),
    'lingchuan': Details('sword', '#364853', '#b5a077', '#78a9a3', '#a1d9ce'),
    'tingxue': Details('sword', '#4d5d71', '#bdc7d0', '#b0d5cc', '#acd8e6'),
    'yanfei': Details('fox', '#462d3b', '#ca9f65', '#a96049', '#f1a770'),
    'qitang': Details('fox', '#673849', '#d3aa6d', '#e8d9cf', '#eeae81'),
    'chenzhou': Details('night', '#2c2a37', '#a8b2bf', '#989abf', '#c0bbeb'),
    'yelan': Details('night', '#30293d', '#b3b9ce', '#9a85b4', '#c2afe6'),
    'linyu': Details('sea', '#334a55', '#8b9a9a', '#70b4ad', '#97e1d3'),
    'zhiqing': Details('sea', '#425363', '#b7aea0', '#83b6c6', '#a5dce7'),
}
