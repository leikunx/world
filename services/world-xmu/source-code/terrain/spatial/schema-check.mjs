// 只实现空间路线 route.schema.json 采用的 JSON Schema 2020-12 子集。
// 遇到未实现关键字直接报错，永不解析远端引用。
import { isDeepStrictEqual as equal } from "node:util";

const keywords = new Set(
  (
    "$id $schema title description $defs $ref anyOf enum const " +
    "type minLength maxLength pattern minimum maximum exclusiveMinimum " +
    "minItems maxItems items required properties additionalProperties"
  ).split(" "),
);
function hasType(x, type) {
  switch (type) {
    case "object":
      return x !== null && typeof x === "object" && !Array.isArray(x);
    case "array":
      return Array.isArray(x);
    case "null":
      return x === null;
    case "integer":
      return Number.isFinite(x) && Number.isInteger(x);
    case "number":
      return Number.isFinite(x);
    case "string":
    case "boolean":
      return typeof x === type;
    default:
      throw Error("不支持的类型 " + type);
  }
}
export function compile(schema) {
  function ref(key) {
    const id = key.match(/^#\/\$defs\/([A-Za-z0-9_-]+)$/)?.[1];
    if (!id || !Object.hasOwn(schema.$defs, id)) throw Error("未知本地引用 " + key);
    return schema.$defs[id];
  }
  function preflight(s) {
    for (const k of Object.keys(s))
      if (!keywords.has(k)) throw Error("未支持的 schema 关键字 " + k);
    if (s.$ref) ref(s.$ref);
    if (s.additionalProperties !== undefined && s.additionalProperties !== false)
      throw Error("只支持封闭对象");
    if (s.type) for (const t of [s.type].flat()) hasType(undefined, t);
    if (s.pattern) new RegExp(s.pattern, "u");
    for (const child of [
      ...Object.values(s.$defs ?? {}),
      ...Object.values(s.properties ?? {}),
      ...(s.anyOf ?? []),
      ...(s.items ? [s.items] : []),
    ])
      preflight(child);
  }
  preflight(schema);
  function inspect(v, s, p, out) {
    if (out.length >= 50) return;
    const flag = (detail) => out.push({ code: "SCHEMA", path: p, detail });
    if (s.$ref) inspect(v, ref(s.$ref), p, out);
    if (s.anyOf) {
      const options = s.anyOf.map((o) => {
        const errors = [];
        inspect(v, o, p, errors);
        return errors;
      });
      if (!options.some((e) => !e.length)) out.push(...options[0]);
    }
    if (Object.hasOwn(s, "const") && !equal(s.const, v)) flag("值须为 " + JSON.stringify(s.const));
    if (s.enum && !s.enum.some((o) => equal(o, v))) flag("枚举以外的值");
    if (s.type && ![s.type].flat().some((t) => hasType(v, t))) return flag("期望类型 " + s.type);
    if (typeof v === "string") {
      const len = [...v].length;
      if (
        len < s.minLength ||
        len > s.maxLength ||
        (s.pattern && !new RegExp(s.pattern, "u").test(v))
      )
        flag("字符串格式或长度错误");
    }
    if (
      typeof v === "number" &&
      (!Number.isFinite(v) || v < s.minimum || v > s.maximum || v <= s.exclusiveMinimum)
    )
      flag("数值越界或非有限");
    if (Array.isArray(v)) {
      if (v.length < s.minItems || v.length > s.maxItems) flag("数组长度错误");
      // Array.prototype.forEach skips holes in objects passed directly to validate().
      if (s.items)
        for (let i = 0; i < v.length && out.length < 50; i++) {
          if (!Object.hasOwn(v, i)) flag("缺少数组元素 " + i);
          else inspect(v[i], s.items, p + "/" + i, out);
        }
    } else if (hasType(v, "object")) {
      for (const k of s.required ?? []) if (!Object.hasOwn(v, k)) flag("缺字段 " + k);
      for (const k of Object.keys(v)) {
        if (Object.hasOwn(s.properties ?? {}, k)) inspect(v[k], s.properties[k], p + "/" + k, out);
        else if (s.additionalProperties === false) flag("未声明字段 " + k);
      }
    }
  }
  return (data) => {
    const errors = [];
    inspect(data, schema, "", errors);
    return errors;
  };
}
