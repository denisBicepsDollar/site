import {Input} from "@site/ui/input";
import {Label} from "@site/ui/label";

type Props = {
    type: string;
    subtype: string;
    catalogTypeLabel: string;
    currentTypeLabel: string;
    onTypeChange: (value: string) => void;
    onSubtypeChange: (value: string) => void;
    onCatalogTypeLabelChange: (value: string) => void;
};

export function ProductTypeFields({type, subtype, catalogTypeLabel, currentTypeLabel, onTypeChange, onSubtypeChange, onCatalogTypeLabelChange}: Props) {
    return (
        <div className="grid gap-4 border-t border-[#E5E5EA] pt-4 dark:border-[#38383A] sm:grid-cols-3">
            <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="product-type">Type — латиницей</Label>
                <Input id="product-type" value={type} onChange={event => onTypeChange(event.target.value)} placeholder="Например, monstera" maxLength={255}/>
                <p className="text-xs text-zinc-500">Код типа для адреса и фильтров каталога.</p>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="product-subtype">Subtype — на русском</Label>
                <Input id="product-subtype" value={subtype} onChange={event => onSubtypeChange(event.target.value)} placeholder="Например, Монстера" maxLength={255}/>
                <p className="text-xs text-zinc-500">Подтип хранится в карточке товара.</p>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="product-type-label">Название type в каталоге</Label>
                <Input id="product-type-label" value={catalogTypeLabel} onChange={event => onCatalogTypeLabelChange(event.target.value)} placeholder={currentTypeLabel || "Например, Монстеры"} maxLength={255}/>
                <p className="text-xs text-zinc-500">
                    {currentTypeLabel ? `Сейчас: ${currentTypeLabel}. ` : ""}
                    Название на русском для всех товаров с этим type. Оставьте пустым, чтобы не менять.
                </p>
            </div>
        </div>
    );
}
