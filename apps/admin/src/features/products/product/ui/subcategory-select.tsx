import {Label} from "@site/ui/label";
import {INDOOR_SUBCATEGORY_LABELS, isIndoorCategory} from "../constants.ts";
import {EditableDropdown} from "./editable-dropdown.tsx";

type Props = {
    category: string;
    value: string;
    onChange: (value: string) => void;
    options?: Record<string, string>;
};

export function SubcategorySelect({category, value, onChange, options = {}}: Props) {
    const choices = isIndoorCategory(category)
        ? INDOOR_SUBCATEGORY_LABELS
        : Object.fromEntries(Object.entries(options).filter(([key]) => !(key in INDOOR_SUBCATEGORY_LABELS) && key !== "fooliage"));
    // Preserve the historical misspelling until the administrator chooses a new value.
    const displayValue = value === "fooliage" && isIndoorCategory(category)
        ? "Декоративно-лиственные (старый код: fooliage)"
        : choices[value] ?? value;

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="product-subcategory" className="text-sm font-medium text-zinc-500">Подкатегория</Label>
            <div className="w-56 max-w-full">
                <EditableDropdown id="product-subcategory" value={value} displayValue={displayValue} onChange={onChange}
                                  options={choices} label="подкатегорию" placeholder="Не выбрана"/>
            </div>
        </div>
    );
}
