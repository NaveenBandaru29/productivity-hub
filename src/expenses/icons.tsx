import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import Utensils from "lucide-react-native/icons/utensils";
import Bus from "lucide-react-native/icons/bus";
import Bag from "lucide-react-native/icons/shopping-bag";
import Cart from "lucide-react-native/icons/shopping-cart";
import House from "lucide-react-native/icons/house";
import Receipt from "lucide-react-native/icons/receipt";
import Heart from "lucide-react-native/icons/heart-pulse";
import Ticket from "lucide-react-native/icons/ticket";
import More from "lucide-react-native/icons/ellipsis";
import Wallet from "lucide-react-native/icons/wallet";
import Landmark from "lucide-react-native/icons/landmark";
import PiggyBank from "lucide-react-native/icons/piggy-bank";
import Building from "lucide-react-native/icons/building";
import CreditCard from "lucide-react-native/icons/credit-card";
import Smartphone from "lucide-react-native/icons/smartphone";
import TrendingUp from "lucide-react-native/icons/trending-up";
import Lock from "lucide-react-native/icons/lock";
import HandCoins from "lucide-react-native/icons/hand-coins";
import Gem from "lucide-react-native/icons/gem";
import Briefcase from "lucide-react-native/icons/briefcase";
import Store from "lucide-react-native/icons/store";
import Percent from "lucide-react-native/icons/percent";
import Gift from "lucide-react-native/icons/gift";
import RotateCcw from "lucide-react-native/icons/rotate-ccw";
import Coins from "lucide-react-native/icons/coins";
import Car from "lucide-react-native/icons/car";
import Fuel from "lucide-react-native/icons/fuel";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import Plane from "lucide-react-native/icons/plane";
import Shirt from "lucide-react-native/icons/shirt";
import Baby from "lucide-react-native/icons/baby";
import Film from "lucide-react-native/icons/film";
import Wifi from "lucide-react-native/icons/wifi";
import Zap from "lucide-react-native/icons/zap";
import Book from "lucide-react-native/icons/book";
import Banknote from "lucide-react-native/icons/banknote";
import ArrowLeftRight from "lucide-react-native/icons/arrow-left-right";
import { useColors } from "../hub/ui";

const glyphs: Record<string, LucideIcon> = {
  food: Utensils,
  travel: Bus,
  shopping: Bag,
  cart: Cart,
  home: House,
  bills: Receipt,
  health: Heart,
  leisure: Ticket,
  other: More,
  wallet: Wallet,
  bank: Landmark,
  savings: PiggyBank,
  building: Building,
  card: CreditCard,
  phone: Smartphone,
  chart: TrendingUp,
  lock: Lock,
  loan: HandCoins,
  gem: Gem,
  salary: Briefcase,
  business: Store,
  percent: Percent,
  gift: Gift,
  refund: RotateCcw,
  coins: Coins,
  car: Car,
  fuel: Fuel,
  education: GraduationCap,
  flight: Plane,
  clothes: Shirt,
  kids: Baby,
  movies: Film,
  internet: Wifi,
  power: Zap,
  books: Book,
  cash: Banknote,
  transfer: ArrowLeftRight,
};
/** Icons offered when creating an account or category. */
export const iconChoices = Object.keys(glyphs).filter((k) => k !== "transfer");

export function FinanceIcon({
  name,
  color,
  size = 18,
}: {
  name: string;
  color: string;
  size?: number;
}) {
  const Glyph = glyphs[name] ?? More;
  return <Glyph size={size} color={color} strokeWidth={1.8} />;
}

/** A rounded tile tinted with an account's or category's own color. */
export function ColorTile({
  icon,
  color,
  size = 36,
}: {
  icon: string;
  color: string;
  size?: number;
}) {
  const c = useColors();
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size / 3),
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.dark ? color + "33" : color + "1f",
      }}
    >
      <FinanceIcon name={icon} color={c.dark ? c.fg : color} size={Math.round(size / 2)} />
    </View>
  );
}
