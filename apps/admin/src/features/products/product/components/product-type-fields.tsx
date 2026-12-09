import {Input} from "@site/ui/input";
import {Label} from "@site/ui/label";
import {EditableDropdown} from "../ui/editable-dropdown.tsx";

type Props = {
    type: string;
    subtype: string;
    subtypeCode: string;
    catalogTypeLabel: string;
    currentTypeLabel: string;
    typeOptions?: Record<string, string>;
    onTypeChange: (value: string) => void;
    onSubtypeChange: (value: string) => void;
    onSubtypeCodeChange: (value: string) => void;
    onCatalogTypeLabelChange: (value: string) => void;
};

export function ProductTypeFields({type, subtype, subtypeCode, catalogTypeLabel, currentTypeLabel, typeOptions = {}, onTypeChange, onSubtypeChange, onSubtypeCodeChange, onCatalogTypeLabelChange}: Props) {
    return (
        <div className="grid gap-4 border-t border-[#E5E5EA] pt-4 dark:border-[#38383A] sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="product-type">Type — латиницей</Label>
                <EditableDropdown id="product-type" value={type} onChange={onTypeChange} options={typeOptions} label="тип" placeholder="Например, monstera" maxLength={255} showCode/>
                <p className="text-xs text-zinc-500">Код для каталога и артикула: при создании не менее трёх латинских букв.</p>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="product-type-label">Type — на русском</Label>
                <Input id="product-type-label" value={catalogTypeLabel} onChange={event => onCatalogTypeLabelChange(event.target.value)} placeholder={currentTypeLabel || "Например, Монстеры"} maxLength={255}/>
                <p className="text-xs text-zinc-500">
                    {currentTypeLabel ? `Сейчас: ${currentTypeLabel}. ` : ""}
                    Подпись в каталоге общая для всех товаров с этим type. Оставьте пустым, чтобы не менять.
                </p>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="product-subtype-code">Subtype — латиницей</Label>
                <Input id="product-subtype-code" value={subtypeCode} onChange={event => onSubtypeCodeChange(event.target.value)} placeholder="Например, leaf" maxLength={255}/>
                <p className="text-xs text-zinc-500">Код для артикула: при создании не менее трёх латинских букв.</p>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="product-subtype">Subtype — на русском</Label>
                <Input id="product-subtype" value={subtype} onChange={event => onSubtypeChange(event.target.value)} placeholder="Например, Листовая" maxLength={255}/>
                <p className="text-xs text-zinc-500">Русское название подтипа хранится в карточке товара.</p>
            </div>
        </div>
    );
}
