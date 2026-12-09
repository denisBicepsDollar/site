export function orderDeleteDescription(orderNumber: string, status: string): string {
    const inventory = ["new", "confirmed", "processing", "shipped"].includes(status)
        ? "Остатки существующих вариантов будут восстановлены. "
        : "Остатки товаров не изменятся. ";
    return `Заказ ${orderNumber} и его позиции будут удалены без возможности восстановления. ${inventory}`;
}
