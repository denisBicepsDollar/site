import {MessagesSquare, Package, SquareText} from "lucide-react";
// import {Settings2} from "lucide-react";

export const dashboardNavigation = [
    {to: "/dashboard/products", label: "Товары", icon: Package},
    {to: "/dashboard/orders", label: "Заказы", icon: SquareText},
    {to: "/dashboard/messages", label: "Сообщения", icon: MessagesSquare},
    // {to: "/dashboard/settings", label: "Настройки", icon: Settings2},
];
