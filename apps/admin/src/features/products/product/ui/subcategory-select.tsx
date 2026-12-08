import {useState} from "react";
import {Input} from "@site/ui/input";
import {Label} from "@site/ui/label";
import {INDOOR_SUBCATEGORIES} from "../constants.ts";

type Props = {value: string; onChange: (value: string) => void};

export function IndoorSubcategorySelect({value, onChange}: Props) {
    const [custom, setCustom] = useState(() => Boolean(value && !INDOOR_SUBCATEGORIES.includes(value)));
    // Existing products may hydrate after the component has mounted.
    const isCustom = custom || Boolean(value && !INDOOR_SUBCATEGORIES.includes(value));
    const selected = isCustom ? "custom" : value;

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="product-subcategory" className="text-sm font-medium text-zinc-500">
                Подкатегория
            </Label>
            <select
                id="product-subcategory"
                value={selected}
                onChange={(event) => {
                    const next = event.target.value;
                    setCustom(next === "custom");
                    onChange(next === "custom" ? "" : next);
                }}
                className="h-9 rounded-lg border border-zinc-300 bg-transparent px-2 text-sm dark:border-zinc-600"
            >
                <option value="">Выберите подкатегорию</option>
                {INDOOR_SUBCATEGORIES.map((option) => <option key={option} value={option}>{option}</option>)}
                <option value="custom">Своя подкатегория</option>
            </select>
            {isCustom && (
                <div className="flex flex-col gap-1">
                    <Label htmlFor="product-custom-subcategory" className="sr-only">Своя подкатегория</Label>
                    <Input
                        id="product-custom-subcategory"
                        value={value}
                        placeholder="Например, tropical"
                        onChange={(event) => onChange(event.target.value)}
                        aria-describedby="subcategory-hint"
                        className="h-9 w-40 rounded-lg"
                    />
                    <span id="subcategory-hint" className="text-xs text-zinc-500">Латиница, цифры, дефис или _</span>
                </div>
            )}
        </div>
    );
}
