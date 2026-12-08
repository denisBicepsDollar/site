import {CATEGORIES, isIndoorCategory} from '../constants.ts';

/** New products must use the same category slugs as the storefront catalog. */
export function resolveSubcategory(category: string, subcategory: string, isCreateMode: boolean): string | null {
    const value = subcategory.trim();
    if (isCreateMode && !CATEGORIES.includes(category)) {
        throw new Error('Выберите категорию товара');
    }
    if (isCreateMode && isIndoorCategory(category)) {
        if (value && (!/^[a-zA-Z0-9]+(?:[-_][a-zA-Z0-9]+)*$/.test(value) || !/[a-zA-Z]/.test(value))) {
            throw new Error('Подкатегория должна содержать латинские буквы, цифры, дефис или подчёркивание');
        }
        return value ? value.toLowerCase() : null;
    }
    // Preserve historical non-empty values when editing; an empty field clears the subcategory.
    return value || null;
}

export function changeProductCategory<T extends {category: string; subcategory: string}>(state: T, category: string): T {
    if (state.category === category) return state;
    return {...state, category, subcategory: ''};
}
