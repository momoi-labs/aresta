import { View } from "nsh";
import { Icon, type KisoIconName } from "@momoi-labs/kiso-nsh";

const SECTION_ICONS: Record<string, { icon: KisoIconName; tone: string }> = {
  appearance: { icon: "blend", tone: "bg-foreground" },
  wallpaper: { icon: "monitor", tone: "bg-info" },
  menubar: { icon: "panel-top", tone: "bg-muted-foreground" },
  dock: { icon: "panel-bottom", tone: "bg-muted-foreground" },
  search: { icon: "search", tone: "bg-muted-foreground" },
  titlebars: { icon: "maximize-2", tone: "bg-foreground" },
  windows: { icon: "layers", tone: "bg-primary" },
  controlcenter: { icon: "sliders-horizontal", tone: "bg-muted-foreground" },
  switcher: { icon: "layout-grid", tone: "bg-muted-foreground" },
  quake: { icon: "terminal", tone: "bg-foreground" },
  animations: { icon: "zap", tone: "bg-chart-4" },
  authorization: { icon: "lock", tone: "bg-primary" },
  keyboard: { icon: "code", tone: "bg-muted-foreground" },
  doctor: { icon: "plus", tone: "bg-danger" },
};

export function SectionIcon(props: { id: string }) {
  const spec = SECTION_ICONS[props.id] ?? SECTION_ICONS.appearance;
  return (
    <View class={`h-6 w-6 rounded-[6px] items-center justify-center shrink-0 ${spec.tone}`}>
      <Icon name={spec.icon} size={14} tone="inherit" class="tint-background" />
    </View>
  );
}
