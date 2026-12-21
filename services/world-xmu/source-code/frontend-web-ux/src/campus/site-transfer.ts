import { packGeometry, unpackGeometry } from "../shared/geometry-transfer";

export const packSite = (bytes: ArrayBuffer) => packGeometry(bytes, true);
export const unpackSite = (bytes: ArrayBuffer) => unpackGeometry(bytes, true);
