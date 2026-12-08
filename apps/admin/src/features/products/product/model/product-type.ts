const latinSlug = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;
const russianText = /^[а-яё0-9\s.,()«»"'\-]+$/i;

export function resolveProductTypeFields(
    form: {type: string; subtype: string; catalogTypeLabel: string},
    original: {type?: string; subtype?: string} | null,
    isCreate: boolean,
): Record<string, string> {
    const rawType = form.type.trim();
    const type = rawType.toLowerCase();
    const subtype = form.subtype.trim();
    const label = form.catalogTypeLabel.trim();
    const typeChanged = isCreate || rawType !== (original?.type ?? '').trim();
    const subtypeChanged = isCreate || subtype !== (original?.subtype ?? '').trim();

    if ((typeChanged || label) && type && (type.length > 255 || !latinSlug.test(type) || !/[a-z]/.test(type))) {
        throw new Error('Тип должен быть указан латиницей: буквы, цифры, дефис или подчёркивание');
    }
    const isRussian = (value: string) => value.length <= 255 && /[а-яё]/i.test(value) && russianText.test(value);
    if (subtypeChanged && subtype && !isRussian(subtype)) {
        throw new Error('Подтип должен быть указан на русском языке');
    }
    if (label && (!type || !isRussian(label))) {
        throw new Error('Для названия типа в каталоге укажите тип латиницей и название на русском');
    }
    return {
        ...((typeChanged || label) ? {type} : {}),
        ...(subtypeChanged ? {subtype} : {}),
        ...(label ? {catalogTypeLabel: label} : {}),
    };
}
