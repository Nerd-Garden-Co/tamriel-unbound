// The subset of JSON Schema 2020-12 that schema.json uses, written here so the door adds nothing to node_modules.
// The same walk runs in the page, the tests and the studio, so one validation serves all three.
// Answers a list of `path: fault` lines; empty is valid. Defaults are filled in place.

const own = (o, k) => o != null && typeof o === 'object' && Object.hasOwn(o, k);
const FORBIDDEN = ['__proto__', 'constructor', 'prototype'];

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** @param {any} schema @param {any} value @param {any} root the document holding `$defs` @param {string} [path] */
export function validate(schema, value, root = schema, path = '$') {
  const out = [];
  forbidden(value, path, out, new Set());
  if (out.length) return out;
  walk(schema, value, root, path, out, { holder: null, key: null });
  return out;
}

// An own `__proto__` key survives JSON.parse and structuredClone and would later land on a plain object through a
// spread or an index write, so the walk refuses it before any handler sees the params.
function forbidden(value, path, out, seen) {
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) { value.forEach((v, i) => forbidden(v, `${path}[${i}]`, out, seen)); return; }
  for (const k of Object.keys(value)) {
    if (FORBIDDEN.includes(k)) out.push(`${path}.${k}: forbidden key`);
    else forbidden(value[k], `${path}.${k}`, out, seen);
  }
}

function resolve(schema, root) {
  if (schema && typeof schema.$ref === 'string') {
    const m = /^#\/\$defs\/([^/]+)$/.exec(schema.$ref);
    const def = m && own(root?.$defs, m[1]) ? root.$defs[m[1]] : null;
    if (!def) return { _bad: `unknown $ref ${schema.$ref}` };
    return resolve({ ...def, ...stripRef(schema) }, root);
  }
  return schema;
}
const stripRef = (s) => { const { $ref: _r, ...rest } = s; return rest; };

function walk(schemaIn, value, root, path, out, slot) {
  const schema = resolve(schemaIn, root);
  if (!schema || schema === true) return;
  if (schema._bad) { out.push(`${path}: ${schema._bad}`); return; }
  if (value === undefined) {
    if (own(schema, 'default') && slot.holder) { slot.holder[slot.key] = structuredClone(schema.default); value = slot.holder[slot.key]; } else return;
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const t = typeOf(value);
    const ok = types.some((x) => x === t || (x === 'integer' && t === 'number' && Number.isInteger(value)) || (x === 'number' && t === 'number'));
    if (!ok) { out.push(`${path}: expected ${types.join('|')}, got ${t}`); return; }
  }
  if (own(schema, 'const') && value !== schema.const) out.push(`${path}: must be ${JSON.stringify(schema.const)}`);
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) out.push(`${path}: must be one of ${schema.enum.map((x) => JSON.stringify(x)).join(', ')}`);
  if (typeof value === 'number') {
    if (schema.minimum != null && value < schema.minimum) out.push(`${path}: below ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) out.push(`${path}: above ${schema.maximum}`);
    if (schema.exclusiveMinimum != null && value <= schema.exclusiveMinimum) out.push(`${path}: must exceed ${schema.exclusiveMinimum}`);
    if (schema.exclusiveMaximum != null && value >= schema.exclusiveMaximum) out.push(`${path}: must be under ${schema.exclusiveMaximum}`);
  }
  if (typeof value === 'string') {
    if (schema.minLength != null && value.length < schema.minLength) out.push(`${path}: shorter than ${schema.minLength}`);
    if (schema.maxLength != null && value.length > schema.maxLength) out.push(`${path}: longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) out.push(`${path}: does not match ${schema.pattern}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) out.push(`${path}: fewer than ${schema.minItems} items`);
    if (schema.maxItems != null && value.length > schema.maxItems) out.push(`${path}: more than ${schema.maxItems} items`);
    if (schema.items) value.forEach((v, i) => walk(schema.items, v, root, `${path}[${i}]`, out, { holder: value, key: i }));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const props = schema.properties ?? {};
    for (const k of schema.required ?? []) if ((!own(value, k) || value[k] === undefined) && !(own(props, k) && own(resolve(props[k], root), 'default'))) out.push(`${path}.${k}: required`);
    for (const [k, sub] of Object.entries(props)) walk(sub, own(value, k) ? value[k] : undefined, root, `${path}.${k}`, out, { holder: value, key: k });
    if (schema.additionalProperties === false) for (const k of Object.keys(value)) if (!own(props, k)) out.push(`${path}.${k}: not a known param`);
  }
  if (Array.isArray(schema.anyOf) && !schema.anyOf.some((s) => validate(s, value, root, path).length === 0)) out.push(`${path}: matches none of the allowed shapes`);
  if (Array.isArray(schema.oneOf) && schema.oneOf.filter((s) => validate(s, value, root, path).length === 0).length !== 1) out.push(`${path}: must match exactly one allowed shape`);
}
