// Bezpieczny kalkulator formuł — bez eval() i Function().
// Formuła w bazie odwołuje się do pól po ID: "{f_liters} * {f_price}",
// więc zmiana nazwy pola lub języka jej nie psuje.

function tokenize(src) {
  const tokens = [];
  const re = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|\{([^{}]+)\}|([+\-*/()]))/y;
  const text = src.trimEnd();
  while (re.lastIndex < text.length) {
    const m = re.exec(text);
    if (!m) throw new Error('Bad formula');
    if (m[1] !== undefined) tokens.push({ num: Number(m[1]) });
    else if (m[2] !== undefined) tokens.push({ ref: m[2] });
    else tokens.push({ op: m[3] });
  }
  return tokens;
}

// Zwraca liczbę albo null, gdy formuła jest błędna.
// lookup(id) zwraca wartość pola lub undefined, gdy takiego pola nie ma.
export function evaluate(src, lookup) {
  try {
    const tokens = tokenize(src);
    let pos = 0;
    const peek = () => tokens[pos]?.op;

    const factor = () => {
      const tk = tokens[pos++];
      if (!tk) throw new Error('Unexpected end');
      if (tk.num !== undefined) return tk.num;
      if (tk.ref !== undefined) {
        const v = lookup(tk.ref);
        if (v === undefined) throw new Error('Unknown field');
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
      }
      if (tk.op === '-') return -factor();
      if (tk.op === '+') return factor();
      if (tk.op === '(') {
        const v = expr();
        if (tokens[pos++]?.op !== ')') throw new Error('Missing )');
        return v;
      }
      throw new Error('Unexpected token');
    };
    const term = () => {
      let v = factor();
      while (peek() === '*' || peek() === '/') {
        const op = tokens[pos++].op;
        const r = factor();
        v = op === '*' ? v * r : (r === 0 ? 0 : v / r);
      }
      return v;
    };
    const expr = () => {
      let v = term();
      while (peek() === '+' || peek() === '-') {
        const op = tokens[pos++].op;
        const r = term();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    };

    const result = expr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Math.round(result * 100) / 100;
  } catch {
    return null;
  }
}

// ID -> nazwy (do pokazania w kreatorze) i z powrotem (do zapisu).
export const toDisplay = (src, fields, nameOf) =>
  (src || '').replace(/\{([^{}]+)\}/g, (m, id) => {
    const f = fields.find((x) => x.id === id);
    return f ? `{${nameOf(f)}}` : m;
  });

export const fromDisplay = (src, fields, nameOf) =>
  (src || '').replace(/\{([^{}]+)\}/g, (m, name) => {
    const f = fields.find((x) => nameOf(x) === name);
    return f ? `{${f.id}}` : m;
  });
