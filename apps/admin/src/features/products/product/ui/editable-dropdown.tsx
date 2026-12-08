import {ChevronDown} from "lucide-react";
import {Button} from "@site/ui/button";
import {Input} from "@site/ui/input";
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from "@/shared/ui/actions/dropdown-menu.tsx";

type Props = {
    id: string;
    value: string;
    displayValue?: string;
    onChange: (value: string) => void;
    options: Record<string, string>;
    label: string;
    placeholder: string;
    maxLength?: number;
    showCode?: boolean;
};

/** Editable input plus an explicit, keyboard-accessible dropdown of existing values. */
export function EditableDropdown({id, value, displayValue = value, onChange, options, label, placeholder, maxLength, showCode = false}: Props) {
    return (
        <div className="flex min-w-0 w-full items-center">
            <Input id={id} value={displayValue} onChange={event => onChange(event.target.value)}
                   placeholder={placeholder} maxLength={maxLength} className="min-w-0 flex-1 rounded-r-none"/>
            <DropdownMenu>
                <DropdownMenuTrigger render={<Button type="button" variant="outline" aria-label={`Выбрать ${label}`} className="h-11 w-11 shrink-0 rounded-l-none px-2"/>}>
                    <ChevronDown aria-hidden="true" className="size-4"/>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-h-72 w-64">
                    <DropdownMenuItem onClick={() => onChange("")}>Не выбрано</DropdownMenuItem>
                    {Object.entries(options).map(([key, name]) => (
                        <DropdownMenuItem key={key} onClick={() => onChange(key)}>
                            <span className="min-w-0 break-words">{showCode && key !== name ? `${key} — ${name}` : name}</span>
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
