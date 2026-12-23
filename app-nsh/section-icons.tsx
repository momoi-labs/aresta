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

const SECTION_ICONS = {
  appearance: { icon: appearance, color: "#1d1d1f" },
  wallpaper: { icon: wallpaper, color: "#30a8c8" },
  menubar: { icon: menubar, color: "#8e8e93" },
  dock: { icon: dock, color: "#8e8e93" },
  search: { icon: search, color: "#8e8e93" },
  titlebars: { icon: titlebars, color: "#1d1d1f" },
  windows: { icon: windows, color: "#0a7aff" },
  controlcenter: { icon: controlcenter, color: "#8e8e93" },
  switcher: { icon: switcher, color: "#8e8e93" },
  quake: { icon: quake, color: "#1d1d1f" },
  animations: { icon: animations, color: "#5e5ce6" },
  authorization: { icon: authorization, color: "#177dbe" },
  keyboard: { icon: keyboard, color: "#8e8e93" },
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
