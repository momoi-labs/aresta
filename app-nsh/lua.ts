interface Token {
  kind: "name" | "text" | "symbol";
  text: string;
  line: number;
}

export function luaTokens(source: string): Token[] {
  const tokens: Token[] = [];
  let line = 1;
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    if (c === "\n") line++;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (source.startsWith("--", i)) {
      const block = source.startsWith("--[[", i);
      const end = source.indexOf(block ? "]]" : "\n", i);
      const stop = end < 0 ? source.length : end + (block ? 2 : 0);
      line += source.slice(i, stop).split("\n").length - 1;
      i = stop;
      continue;
    }
    if (c === '"' || c === "'") {
      const start = line;
      let text = "";
      for (i++; i < source.length && source[i] !== c; i++) {
        if (source[i] === "\\" && i + 1 < source.length) i++;
        if (source[i] === "\n") line++;
        text += source[i];
      }
      i++;
      tokens.push({ kind: "text", text, line: start });
      continue;
    }
    const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(i, i + 200))?.[0];
    tokens.push({ kind: name ? "name" : "symbol", text: name ?? c, line });
    i += name?.length ?? 1;
  }
  return tokens;
}

const is = (token: Token | undefined, kind: Token["kind"], text?: string) => token?.kind === kind && (text === undefined || token.text === text);

export function optionLine(source: string, option: string): number | null {
  const plain = (text: string) => text.split(/[:.]/).filter(Boolean).join(".");
  const target = plain(option);
  const tokens = luaTokens(source);
  const symbol = (at: number, text: string) => is(tokens[at], "symbol", text);
  let segments: { name: string; depth: number }[] = [];
  let depth = 0;
  let found: number | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.kind === "text" && token.text.replaceAll(":", ".") === target) found = token.line;
    if (!depth) {
      if (!is(token, "name", "hl") || !symbol(i + 1, ".") || !is(tokens[i + 2], "name", "config")) continue;
      const open = symbol(i + 3, "(") ? i + 4 : i + 3;
      if (!symbol(open, "{")) continue;
      segments = [];
      depth = 1;
      i = open;
      continue;
    }
    if (symbol(i, "{")) depth++;
    else if (symbol(i, "}")) {
      segments = segments.filter((segment) => segment.depth < depth);
      depth--;
    } else {
      const quoted = symbol(i, "[") && is(tokens[i + 1], "text") && symbol(i + 2, "]");
      const equals = quoted ? i + 3 : i + 1;
      if ((!quoted && token.kind !== "name") || !symbol(equals, "=") || symbol(equals + 1, "=")) continue;
      const key = quoted ? tokens[i + 1] : token;
      if (symbol(equals + 1, "{")) {
        depth++;
        segments.push({ name: key.text, depth });
        i = equals + 1;
      } else {
        if (plain([...segments.map((segment) => segment.name), key.text].join(".")) === target) found = key.line;
        i = equals;
      }
    }
  }
  return found;
}

export function loadsAresta(source: string): boolean {
  const tokens = luaTokens(source);
  const symbol = (at: number, text: string) => is(tokens[at], "symbol", text);
  const module = (token?: Token) => is(token, "text", "hypr.aresta") || is(token, "text", "hypr/aresta");
  const file = (token?: Token) => is(token, "text") && /(^|\/)aresta\.lua$/.test(token!.text);
  return tokens.some((token, i) => {
    if (is(token, "name", "require")) return module(tokens[symbol(i + 1, "(") ? i + 2 : i + 1]);
    if (is(token, "name", "pcall")) return symbol(i + 1, "(") && is(tokens[i + 2], "name", "require") && symbol(i + 3, ",") && module(tokens[i + 4]);
    if (!is(token, "name", "dofile")) return false;
    if (!symbol(i + 1, "(")) return file(tokens[i + 1]);
    for (let at = i + 2, open = 1; at < tokens.length && open; at++) {
      if (file(tokens[at])) return true;
      open += symbol(at, "(") ? 1 : symbol(at, ")") ? -1 : 0;
    }
    return false;
  });
}
