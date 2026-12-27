import { Image, View } from "nsh";
import appearance from "./assets/icons/appearance.svg";
import wallpaper from "./assets/icons/wallpaper.svg";
import titlebars from "./assets/icons/titlebars.svg";
import menubar from "./assets/icons/menubar.svg";
import dock from "./assets/icons/dock.svg";
import controlcenter from "./assets/icons/controlcenter.svg";
import switcher from "./assets/icons/switcher.svg";
import quake from "./assets/icons/quake.svg";
import animations from "./assets/icons/animations.svg";
import authorization from "./assets/icons/authorization.svg";
import keyboard from "./assets/icons/keyboard.svg";
import search from "./assets/icons/search.svg";
import windows from "./assets/icons/windows.svg";
import doctor from "./assets/icons/doctor.svg";

export const SECTION_ICONS = {
  appearance: { icon: appearance, color: "#1d1d1f" },
  wallpaper: { icon: wallpaper, color: "#0e87a5" },
  menubar: { icon: menubar, color: "#5e5ce6" },
  dock: { icon: dock, color: "#d2570a" },
  search: { icon: search, color: "#c93a8f" },
  titlebars: { icon: titlebars, color: "#55606e" },
  windows: { icon: windows, color: "#0a7aff" },
  controlcenter: { icon: controlcenter, color: "#0f8a6d" },
  switcher: { icon: switcher, color: "#9243c4" },
  quake: { icon: quake, color: "#2e7d32" },
  animations: { icon: animations, color: "#a8700a" },
  authorization: { icon: authorization, color: "#177dbe" },
  keyboard: { icon: keyboard, color: "#8a5a44" },
  doctor: { icon: doctor, color: "#ff3b30" },
};

export function SectionIcon(props: { id: string }) {
  const spec = SECTION_ICONS[props.id as keyof typeof SECTION_ICONS] ?? SECTION_ICONS.windows;
  return (
    <View class="h-[22px] w-[22px] rounded-[6px] items-center justify-center shrink-0 border border-white/10" style={{ backgroundColor: spec.color }}>
      <Image src={spec.icon} class="h-4 w-4" />
    </View>
  );
}
