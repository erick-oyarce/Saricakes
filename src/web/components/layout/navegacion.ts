import {
  ChefHat,
  CookingPot,
  Ellipsis,
  LayoutDashboard,
  Package,
  Settings,
  Store,
  Wheat,
  type LucideIcon,
} from "lucide-react";

export type ItemNav = { to: string; label: string; icon: LucideIcon; end?: boolean };

/** Navegación principal (barra inferior en celular, lateral en escritorio). */
export const NAV_PRINCIPAL: ItemNav[] = [
  { to: "/", label: "Inicio", icon: LayoutDashboard, end: true },
  { to: "/insumos", label: "Insumos", icon: Wheat },
  { to: "/recetas", label: "Recetas", icon: ChefHat },
  { to: "/productos", label: "Productos", icon: Package },
];

/** Navegación secundaria (menú "Más" en celular, parte baja de la barra lateral). */
export const NAV_SECUNDARIA: ItemNav[] = [
  { to: "/produccion", label: "Producción", icon: CookingPot },
  { to: "/proveedores", label: "Proveedores", icon: Store },
  { to: "/configuracion", label: "Configuración", icon: Settings },
];

export const NAV_MAS: ItemNav = { to: "/mas", label: "Más", icon: Ellipsis };
