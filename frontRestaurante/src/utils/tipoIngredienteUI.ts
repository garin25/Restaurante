import {
  Apple,
  Beef,
  Bird,
  Carrot,
  Croissant,
  CupSoda,
  Droplet,
  Flame,
  Milk,
  Package,
  PawPrint,
  PiggyBank,
  Sprout,
  Wheat,
  type LucideIcon,
} from 'lucide-react';

type TipoIngredienteEstilo = {
  badgeClass: string;
  iconClass: string;
  icon: LucideIcon;
};

export const tipoIngredienteUI: Record<string, TipoIngredienteEstilo> = {
  ANIMAL: { badgeClass: 'bg-amber-100 text-amber-800', iconClass: 'bg-amber-50 text-amber-700', icon: PawPrint },
  CARNE: { badgeClass: 'bg-rose-100 text-rose-800', iconClass: 'bg-rose-50 text-rose-700', icon: Beef },
  POLLO: { badgeClass: 'bg-orange-100 text-orange-800', iconClass: 'bg-orange-50 text-orange-700', icon: Bird },
  CERDO: { badgeClass: 'bg-pink-100 text-pink-800', iconClass: 'bg-pink-50 text-pink-700', icon: PiggyBank },
  VERDURA: { badgeClass: 'bg-green-100 text-green-800', iconClass: 'bg-green-50 text-green-700', icon: Carrot },
  FRUTA: { badgeClass: 'bg-red-100 text-red-800', iconClass: 'bg-red-50 text-red-700', icon: Apple },
  LACTEO: { badgeClass: 'bg-sky-100 text-sky-800', iconClass: 'bg-sky-50 text-sky-700', icon: Milk },
  GRANO: { badgeClass: 'bg-yellow-100 text-yellow-800', iconClass: 'bg-yellow-50 text-yellow-700', icon: Wheat },
  LEGUMBRE: { badgeClass: 'bg-lime-100 text-lime-800', iconClass: 'bg-lime-50 text-lime-700', icon: Sprout },
  GRASA: { badgeClass: 'bg-orange-100 text-orange-800', iconClass: 'bg-orange-50 text-orange-700', icon: Droplet },
  CONDIMENTO: { badgeClass: 'bg-violet-100 text-violet-800', iconClass: 'bg-violet-50 text-violet-700', icon: Flame },
  PANIFICADO: { badgeClass: 'bg-yellow-100 text-yellow-800', iconClass: 'bg-yellow-50 text-yellow-700', icon: Croissant },
  BEBIDA: { badgeClass: 'bg-cyan-100 text-cyan-800', iconClass: 'bg-cyan-50 text-cyan-700', icon: CupSoda },
};

const tipoIngredienteUIFallback: TipoIngredienteEstilo = {
  badgeClass: 'bg-slate-100 text-slate-800',
  iconClass: 'bg-slate-50 text-slate-700',
  icon: Package,
};

export const obtenerTipoIngredienteUI = (tipo: string): TipoIngredienteEstilo =>
  tipoIngredienteUI[tipo] ?? tipoIngredienteUIFallback;
