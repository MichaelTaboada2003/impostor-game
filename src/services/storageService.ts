import AsyncStorage from '@react-native-async-storage/async-storage';
import { Theme, PlayerGroup, GameConfig } from '../types/game';

const CUSTOM_THEMES_KEY = '@impostor_custom_themes_v1';
const SAVED_GROUPS_KEY = '@impostor_saved_groups_v1';
const RECENT_NAMES_KEY = '@impostor_recent_names_v1';
const SETTINGS_KEY = '@impostor_settings_v1';
const USED_WORDS_KEY = '@impostor_used_words_v1';
const MUSIC_KEY = '@impostor_music_v1';

export type SavedSettings = Omit<GameConfig, 'themeId'>;
export type UsedWords = Record<string, string[]>;

const parse = (data: string | null): unknown => {
    if (!data) return null;
    try {
        return JSON.parse(data);
    } catch {
        return null;
    }
};

// Un fallo de lectura se propaga a proposito. Antes se devolvia [] y la
// escritura siguiente guardaba esa lista vacia encima de los datos reales.
const readList = async <T,>(key: string): Promise<T[]> => {
    const parsed = parse(await AsyncStorage.getItem(key));
    return Array.isArray(parsed) ? (parsed.filter(Boolean) as T[]) : [];
};

const updateList = async <T,>(key: string, change: (current: T[]) => T[]): Promise<T[]> => {
    const updated = change(await readList<T>(key));
    await AsyncStorage.setItem(key, JSON.stringify(updated));
    return updated;
};

const saveQuietly = async (key: string, value: unknown): Promise<void> => {
    try {
        await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.warn(`No se pudo guardar ${key}:`, error);
    }
};

// Las operaciones sobre tematicas y plantillas lanzan si fallan: quien llama
// decide que mostrar. Nombres, ajustes e historial son comodidades y no avisan.
export const storageService = {
    getCustomThemes: () => readList<Theme>(CUSTOM_THEMES_KEY),

    saveCustomTheme: (theme: Theme) =>
        updateList<Theme>(CUSTOM_THEMES_KEY, current => [theme, ...current.filter(t => t.id !== theme.id)]),

    deleteCustomTheme: (themeId: string) =>
        updateList<Theme>(CUSTOM_THEMES_KEY, current => current.filter(t => t.id !== themeId)),

    getSavedGroups: () => readList<PlayerGroup>(SAVED_GROUPS_KEY),

    saveGroup: (name: string, players: string[]) =>
        updateList<PlayerGroup>(SAVED_GROUPS_KEY, current => [
            {
                id: `group_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                name: name.trim() || 'Nuevo Grupo',
                players,
                createdAt: Date.now(),
            },
            ...current,
        ]),

    updateGroup: (group: PlayerGroup) =>
        updateList<PlayerGroup>(SAVED_GROUPS_KEY, current => current.map(g => (g.id === group.id ? group : g))),

    deleteGroup: (groupId: string) =>
        updateList<PlayerGroup>(SAVED_GROUPS_KEY, current => current.filter(g => g.id !== groupId)),

    saveRecentNames: (names: string[]) => saveQuietly(RECENT_NAMES_KEY, names),
    // Sin readList: filtrar los nombres vacios desplazaria al resto de jugadores.
    async getRecentNames(): Promise<string[]> {
        const parsed = parse(await AsyncStorage.getItem(RECENT_NAMES_KEY));
        return Array.isArray(parsed) ? parsed.map(name => String(name ?? '')) : [];
    },

    saveSettings: (settings: SavedSettings) => saveQuietly(SETTINGS_KEY, settings),
    async getSettings(): Promise<Partial<SavedSettings>> {
        const parsed = parse(await AsyncStorage.getItem(SETTINGS_KEY));
        return parsed && typeof parsed === 'object' ? (parsed as Partial<SavedSettings>) : {};
    },

    saveMusicOn: (on: boolean) => saveQuietly(MUSIC_KEY, on),
    async getMusicOn(): Promise<boolean> {
        return parse(await AsyncStorage.getItem(MUSIC_KEY)) !== false;
    },

    saveUsedWords: (used: UsedWords) => saveQuietly(USED_WORDS_KEY, used),
    async getUsedWords(): Promise<UsedWords> {
        const parsed = parse(await AsyncStorage.getItem(USED_WORDS_KEY));
        return parsed && typeof parsed === 'object' ? (parsed as UsedWords) : {};
    },
};
