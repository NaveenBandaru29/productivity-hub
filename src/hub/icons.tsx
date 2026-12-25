import Wallet from "lucide-react-native/icons/wallet";
import React from "react";
import { View } from "react-native";
import Footprints from "lucide-react-native/icons/footprints";
import House from "lucide-react-native/icons/house";
import Droplet from "lucide-react-native/icons/droplet";
import Leaf from "lucide-react-native/icons/leaf";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import PanelsTopLeft from "lucide-react-native/icons/panels-top-left";
import ChartColumn from "lucide-react-native/icons/chart-column";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import Check from "lucide-react-native/icons/check";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Plus from "lucide-react-native/icons/plus";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronUp from "lucide-react-native/icons/chevron-up";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import GripVertical from "lucide-react-native/icons/grip-vertical";
import Star from "lucide-react-native/icons/star";
import StickyNote from "lucide-react-native/icons/sticky-note";
import List from "lucide-react-native/icons/list";
import Repeat2 from "lucide-react-native/icons/repeat-2";
import Clock3 from "lucide-react-native/icons/clock-3";
import Timer from "lucide-react-native/icons/timer";
import Bell from "lucide-react-native/icons/bell";
import WandSparkles from "lucide-react-native/icons/wand-sparkles";
import Sun from "lucide-react-native/icons/sun";
import Moon from "lucide-react-native/icons/moon";
import Monitor from "lucide-react-native/icons/monitor";
import Pipette from "lucide-react-native/icons/pipette";
import Trash2 from "lucide-react-native/icons/trash-2";
import X from "lucide-react-native/icons/x";
import Palette from "lucide-react-native/icons/palette";
import Download from "lucide-react-native/icons/download";
import Upload from "lucide-react-native/icons/upload";

import Pin from "lucide-react-native/icons/pin";
import Archive from "lucide-react-native/icons/archive";
import Search from "lucide-react-native/icons/search";
import Tag from "lucide-react-native/icons/tag";
import PenLine from "lucide-react-native/icons/pen-line";
import Bold from "lucide-react-native/icons/bold";
import Italic from "lucide-react-native/icons/italic";
import Heading from "lucide-react-native/icons/heading";
import ListChecks from "lucide-react-native/icons/list-checks";
import Calculator from "lucide-react-native/icons/calculator";
import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import Filter from "lucide-react-native/icons/filter";
import ArrowUpDown from "lucide-react-native/icons/arrow-up-down";

import Ellipsis from "lucide-react-native/icons/ellipsis";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import Info from "lucide-react-native/icons/info";
import History from "lucide-react-native/icons/history";
import LogOut from "lucide-react-native/icons/log-out";

import Copy from "lucide-react-native/icons/copy";
import Undo from "lucide-react-native/icons/undo-2";
import Redo from "lucide-react-native/icons/redo-2";
import Code from "lucide-react-native/icons/code";
import Type from "lucide-react-native/icons/type";

import Mic from "lucide-react-native/icons/mic";
import Picture from "lucide-react-native/icons/image";
import Pencil from "lucide-react-native/icons/pencil";
import Paperclip from "lucide-react-native/icons/paperclip";
import Eraser from "lucide-react-native/icons/eraser";
import Play from "lucide-react-native/icons/play";
import Pause from "lucide-react-native/icons/pause";
import Square from "lucide-react-native/icons/square";

import Underline from "lucide-react-native/icons/underline";
import Strikethrough from "lucide-react-native/icons/strikethrough";
import Heading1 from "lucide-react-native/icons/heading-1";
import Heading2 from "lucide-react-native/icons/heading-2";
import ListOrdered from "lucide-react-native/icons/list-ordered";
import RemoveFormatting from "lucide-react-native/icons/remove-formatting";

const icons = {
  underline: Underline, strike: Strikethrough, h1: Heading1, h2: Heading2,
  numbered: ListOrdered, clear: RemoveFormatting,
  voice: Mic, image: Picture, drawing: Pencil, attach: Paperclip,
  eraser: Eraser, play: Play, pause: Pause, stop: Square,
  copy: Copy, undo: Undo, redo: Redo, source: Code, type: Type,
  warning: TriangleAlert,
  calculator: Calculator, eye: Eye, eyeOff: EyeOff, filter: Filter, sort: ArrowUpDown,
  alert: CircleAlert,
  info: Info,
  history: History,
  logout: LogOut,
  more: Ellipsis,
  pin:Pin, archive:Archive, search:Search, tag:Tag, pen:PenLine, bold:Bold, italic:Italic, heading:Heading, checklist:ListChecks,
  water: Droplet,
  steps: Footprints,
  wellbeing: Leaf,
  home: House,
  apps: LayoutGrid,
  cards: PanelsTopLeft,
  insights: ChartColumn,
  settings: SlidersHorizontal,
  calendar: CalendarDays,
  check: Check,
  arrow: ArrowRight,
  plus: Plus,
  previous: ChevronLeft,
  next: ChevronRight,
  up: ChevronUp,
  down: ChevronDown,
  grip: GripVertical,
  star: Star,
  note: StickyNote,
  list: List,
  repeat: Repeat2,
  time: Clock3,
  timer: Timer,
  wallet: Wallet,
  bell: Bell,
  quick: WandSparkles,
  light: Sun,
  dark: Moon,
  system: Monitor,
  custom: Pipette,
  delete: Trash2,
  close: X,
  palette: Palette,
  download: Download,
  upload: Upload,
};
export type IconName = keyof typeof icons;
export function Icon({
  name,
  color,
  size = 22,
  filled = false,
}: {
  name: IconName;
  color: string;
  size?: number;
  filled?: boolean;
}) {
  const Glyph = icons[name];
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <Glyph
        color={color}
        size={size}
        strokeWidth={1.8}
        fill={filled ? color : "none"}
      />
    </View>
  );
}
