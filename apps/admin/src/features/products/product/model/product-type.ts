const latinSlug = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;
const russianText = /^[а-яё0-9\s.,()«»"'\-]+$/i;

export function resolveProductTypeFields(
    form: {type: string; subtype: string; subtypeCode: string; catalogTypeLabel: string},
    original: {type?: string; subtype?: string; subtypeCode?: string} | null,
    isCreate: boolean,
): Record<string, string> {
    const rawType = form.type.trim();
    const type = rawType.toLowerCase();
    const subtype = form.subtype.trim();
    const rawSubtypeCode = form.subtypeCode.trim();
    const subtypeCode = rawSubtypeCode.toLowerCase();
    const label = form.catalogTypeLabel.trim();
    const typeChanged = isCreate || rawType !== (original?.type ?? '').trim();
    const subtypeChanged = isCreate || subtype !== (original?.subtype ?? '').trim();
    const subtypeCodeChanged = isCreate || rawSubtypeCode !== (original?.subtypeCode ?? '').trim();

    if ((typeChanged || label) && type && (type.length > 255 || !latinSlug.test(type) || !/[a-z]/.test(type))) {
        throw new Error('Тип должен быть указан латиницей: буквы, цифры, дефис или подчёркивание');
    }
    if (subtypeCodeChanged && subtypeCode && (subtypeCode.length > 255 || !latinSlug.test(subtypeCode) || !/[a-z]/.test(subtypeCode))) {
        throw new Error('Код подтипа должен быть указан латиницей: буквы, цифры, дефис или подчёркивание');
    }
    if (isCreate && (type.replace(/[^a-z]/g, '').length < 3 || subtypeCode.replace(/[^a-z]/g, '').length < 3)) {
        throw new Error('Для создания товара укажите в type и subtype не менее трёх латинских букв');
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
        ...(subtypeCodeChanged ? {subtypeCode} : {}),
        ...(label ? {catalogTypeLabel: label} : {}),
    };
}
