/* ============================================================================
   CONSTANTS — справочники и лимиты страницы товара.
   ============================================================================ */

export const MAX_NAME_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 5000;
export const MAX_NOTE_LENGTH = 500;

/* Категории товара */
export const CATEGORIES = ['indoor', 'outdoor'];

export const CATEGORY_LABELS: Record<string, string> = {indoor: 'Комнатные', outdoor: 'Садовые'};
export const getCategoryLabel = (category: string) => CATEGORY_LABELS[category] ?? category;
export const INDOOR_SUBCATEGORY_LABELS: Record<string, string> = {foliage: 'Декоративно-лиственные', flowering: 'Цветущие'};
export const INDOOR_SUBCATEGORIES = Object.keys(INDOOR_SUBCATEGORY_LABELS);
export const isIndoorCategory = (category: string) => category === 'indoor' || category === 'Комнатные';

/* Какие размеры предлагать для быстрого добавления в зависимости от категории */
const SIZES_BY_CATEGORY = {
    indoor: ['D5', 'D7', 'D10'],
    outdoor: ['P9', 'C1', 'C2'],
    Комнатные: ['D5', 'D7', 'D10'],
    Садовые: ['P9', 'C1', 'C2'],
};

export const getSizePresets = category => SIZES_BY_CATEGORY[category] ?? [];

/* Значения по умолчанию для нового товара */
export const DEFAULT_CATEGORY = CATEGORIES[0];
export const DEFAULT_STATUS = 'draft';

/* Варианты статуса товара */
export const STATUSES = [
    {
        value: 'active',
        name: 'Активен',
        description: 'Показывается в каталоге, можно купить',
    },
    {
        value: 'draft',
        name: 'Черновик',
        description: 'Не виден в каталоге, требует редактирования',
    },
    {
        value: 'archived',
        name: 'Архив',
        description: 'Скрыт с витрины, остается в истории',
    },
];

export const BREAKPOINTS = {
    xl: 1600,
    lg: 1366,
    md: 1200,
    sm: 800,
};
