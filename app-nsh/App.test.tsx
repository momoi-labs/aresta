import { describe, expect, open, test } from "nsh/test";
import { createOmarchyThemeOverrides } from "@momoi-labs/kiso-nsh";
import { FIXTURE_THEMES, parseColors, parseSettings, SECTIONS, sectionMatches, themeFromColors } from "./data";

function findNode(root: any, predicate: (node: any) => boolean): any {
  if (!root) return null;
  if (predicate(root)) return root;
  for (const child of root.children ?? []) {
    const hit = findNode(child, predicate);
    if (hit) return hit;
  }
  return null;
}

function node(app: any, role: string, name: string): any {
  return findNode(app.accessibility(), (n) => n.role === role && n.name === name);
}

const DESKTOP = { width: 1280, height: 860, platform: "web" as const };
const PHONE = { width: 390, height: 844, platform: "web" as const };

describe("aresta-settings on nsh + kiso-nsh", () => {
  test("derives Omarchy overrides for Nosferatu Light and Aresta Dark", () => {
    const light = FIXTURE_THEMES.find((t) => t.id === "nosferatu-light")!;
    const dark = FIXTURE_THEMES.find((t) => t.id === "aresta-dark")!;
    expect(createOmarchyThemeOverrides(light).mode).toBe("light");
    expect(createOmarchyThemeOverrides(dark).mode).toBe("dark");
    const parsed = themeFromColors("nosferatu-light", 'background = "#f4f1ea"\nforeground = "#2a2d31"\naccent = "#9a8058"\ncolor1 = "#c2413a"\n');
    expect(parsed?.name).toBe("Nosferatu Light");
    expect(parsed?.light).toBe(true);
    expect(parsed?.ansi.length).toBe(1);
    expect(parseColors('accent = "#007aff"').accent).toBe("#007aff");
    const settings = parseSettings('panels_translucent = false\npanels_opacity = 55\ntitle_align = "left"\n');
    expect(settings.panels_translucent).toBe(false);
    expect(settings.panels_opacity).toBe(55);
    expect(settings.title_align).toBe("left");
  });

  test("boots with the Aresta preset, all 14 sections and the Appearance screen", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(SECTIONS.length).toBe(14);
    for (const s of SECTIONS) expect(app.shows(`text:${s.name}`)).toBe(true);
    expect(app.shows("text:Each list shows only themes of its mode. \"Aresta Light\" and \"Aresta Dark\" are the defaults.")).toBe(true);
    expect(app.shows("text:ANSI")).toBe(true);
    expect(app.shows("text:Theme Preview")).toBe(true);
    expect(app.shows("text:Restore Defaults")).toBe(true);
  });

  test("search filters sections and rows, shows an empty state, and clears", async () => {
    expect(sectionMatches(SECTIONS.find((s) => s.id === "windows")!, "squircle")).toBe(true);
    expect(sectionMatches(SECTIONS.find((s) => s.id === "dock")!, "squircle")).toBe(false);
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.type("label:Search", "squircle");
    await app.waitUntil(() => !app.shows("text:Dock"));
    expect(app.shows("text:Windows")).toBe(true);
    await app.clear("label:Search");
    await app.type("label:Search", "zzzz");
    await app.waitFor('text:No settings match "zzzz"');
    await app.clear("label:Search");
    await app.waitFor("text:Dock");
    expect(app.shows("text:Doctor")).toBe(true);
  });

  test("Back and Forward walk the section history", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(app.enabled("role:button[Back]")).toBe(false);
    await app.press("text:Windows");
    await app.waitFor("text:Window Corners");
    await app.press("text:Shortcuts");
    await app.waitFor("text:Keyboard Shortcuts");
    await app.press("role:button[Back]");
    await app.waitFor("text:Window Corners");
    await app.press("role:button[Back]");
    await app.waitFor("text:Translucent panels");
    await app.press("role:button[Forward]");
    await app.waitFor("text:Window Corners");
  });

  test("Appearance segmented control, schedule, dependent rows and Restore Defaults", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(app.shows("text:Schedule")).toBe(false);
    await app.press("role:radio[Auto]");
    await app.waitFor("text:Schedule");
    expect(app.shows("text:Switches to Dark today at sunset")).toBe(true);
    await app.press("role:radio[Custom]");
    await app.waitFor("text:Light at");
    expect(app.shows("text:Dark at")).toBe(true);
    await app.press("role:radio[Dark]");
    await app.waitUntil(() => !app.shows("text:Schedule"));

    expect(app.enabled("role:switch[Blur behind panels]")).toBe(true);
    expect(app.enabled("role:adjustable[Panel background opacity]")).toBe(true);
    await app.press("role:switch[Translucent panels]");
    expect(node(app, "switch", "Translucent panels")?.checked).toBe("false");
    await app.waitUntil(() => !app.enabled("role:switch[Blur behind panels]"));
    expect(app.enabled("role:adjustable[Panel background opacity]")).toBe(false);

    await app.press("role:button[Restore Defaults]");
    await app.waitUntil(() => app.enabled("role:switch[Blur behind panels]"));
    expect(node(app, "switch", "Translucent panels")?.checked).toBe("true");
    expect(node(app, "radio", "Light")?.checked).toBe("true");
  });

  test("Windows sliders and steppers follow their parent toggles", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    await app.press("text:Windows");
    await app.waitFor("text:Window Corners");
    expect(app.enabled("role:adjustable[Window corner radius]")).toBe(true);
    expect(app.shows("text:Window border width")).toBe(true);
    await app.press("role:switch[Rounded corners]");
    await app.waitUntil(() => !app.enabled("role:adjustable[Window corner radius]"));
    await app.press("role:switch[Use the Aresta window style]");
    await app.waitUntil(() => !app.enabled("role:switch[Thin neutral border]"));
    expect(app.enabled("role:adjustable[Shadow size]")).toBe(false);
  });

  test("Shortcuts show Kbd chords and Doctor shows its badge and checks", async () => {
    const app = await open("App.tsx", DESKTOP);
    await app.waitFor("text:Translucent panels");
    expect(app.shows("text:2")).toBe(true);
    await app.press("text:Shortcuts");
    await app.waitFor("text:Keyboard Shortcuts");
    expect(app.shows("label:Quit app: Super+Q")).toBe(true);
    expect(app.shows("label:Close window: Super+W")).toBe(true);
    expect(app.shows("text:Super")).toBe(true);
    await app.press("text:Doctor");
    await app.waitFor("text:2 issue(s) found");
    expect(app.shows("text:Polkit agent running")).toBe(true);
    expect(app.shows("text:err")).toBe(true);
    expect(app.shows("text:Backup & Restore")).toBe(true);
    expect(app.shows("role:button[First Aid]")).toBe(true);
  });

  test("compact phone layout renders Appearance", async () => {
    const app = await open("App.tsx", PHONE);
    await app.waitFor("text:Translucent panels");
    expect(app.shows("text:Panel background opacity")).toBe(true);
  });
});
