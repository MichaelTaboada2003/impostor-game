import React, { useCallback, useMemo, useState } from 'react';
import {
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    Vibration,
    View,
    useWindowDimensions,
} from 'react-native';
import { AIThemeModal } from '../components/AIThemeModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { Ionicons, MaterialCommunityIcons } from '../components/icons';
import { Button, IconButton, Screen, T, TopBar } from '../components/ui';
import { useGame } from '../context/GameContext';
import { THEME_ICONS } from '../data/themeIcons';
import { normalizeText } from '../data/undercover';
import { useAndroidBack } from '../hooks/device';
import { fitSize, fonts, palette } from '../styles/theme';
import { Theme } from '../types/game';

interface ThemeSelectionScreenProps {
    onBack: () => void;
    onNext: () => void;
}

const PADDING = 20;
const GAP = 10;
// Lo que asoman por detras las dos cartas de cada mazo
const STACK = 8;

const TABS: { id: string; label: string; themes?: string[] }[] = [
    { id: 'all', label: 'Todas' },
    { id: 'ai', label: 'Mis temas' },
    { id: 'popular', label: 'Populares', themes: ['animales', 'comidas', 'peliculas', 'deportes', 'videojuegos'] },
    { id: 'entertainment', label: 'Cultura pop', themes: ['peliculas', 'videojuegos', 'musica', 'superheroes'] },
    { id: 'culture', label: 'Sociedad', themes: ['paises', 'profesiones', 'lugares', 'objetos', 'ropa', 'biblia'] },
    { id: 'local', label: 'Caribe', themes: ['costeno', 'shalom'] },
];

interface DeckProps {
    theme: Theme;
    width: number;
    isSelected: boolean;
    onSelect: (themeId: string) => void;
    onDelete: (theme: Theme) => void;
}

// Memorizado: al escribir en el buscador o elegir una tematica solo se repintan
// los mazos que cambian.
const Deck = React.memo<DeckProps>(({ theme, width, isSelected, onSelect, onDelete }) => {
    const paper = isSelected ? palette.navy : palette.paper;
    const ink = isSelected ? palette.paper : palette.navy;
    const icon = THEME_ICONS[theme.id];
    const cardWidth = width - STACK;
    return (
        <View style={{ width, height: cardWidth * 1.38 + STACK }}>
            <TouchableOpacity
                style={styles.deck}
                onPress={() => onSelect(theme.id)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`${theme.name}, ${theme.words.length} palabras`}
                accessibilityState={{ selected: isSelected }}
            >
                <View style={[styles.deckCard, { backgroundColor: paper, left: STACK, top: STACK, right: 0, bottom: 0 }]} />
                <View
                    style={[
                        styles.deckCard,
                        { backgroundColor: paper, left: STACK / 2, top: STACK / 2, right: STACK / 2, bottom: STACK / 2 },
                    ]}
                />
                <View style={[styles.deckCard, styles.deckTop, { backgroundColor: paper }]}>
                    <T kind="display" size={16} color={ink} style={styles.deckCount} allowFontScaling={false}>
                        {theme.words.length}
                    </T>
                    {icon ? (
                        <MaterialCommunityIcons name={icon} size={46} color={isSelected ? palette.paper : palette.red} />
                    ) : (
                        <T size={36} allowFontScaling={false}>{theme.icon}</T>
                    )}
                    <T
                        size={fitSize(theme.name, cardWidth * 1.05, 15, 12)}
                        color={ink}
                        center
                        numberOfLines={2}
                        maxFontSizeMultiplier={1.05}
                    >
                        {theme.name}
                    </T>
                </View>
            </TouchableOpacity>
            {theme.isAiGenerated ? (
                <TouchableOpacity
                    style={styles.delete}
                    onPress={() => onDelete(theme)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Eliminar ${theme.name}`}
                >
                    <Ionicons name="trash-outline" size={18} color={ink} />
                </TouchableOpacity>
            ) : null}
        </View>
    );
});

export const ThemeSelectionScreen: React.FC<ThemeSelectionScreenProps> = ({ onBack, onNext }) => {
    const { gameState, selectTheme, allThemes, customThemes, addCustomTheme, deleteCustomTheme } = useGame();
    const [selectedId, setSelectedId] = useState<string | null>(gameState.config.themeId || null);
    const [tab, setTab] = useState('all');
    const [isSearching, setIsSearching] = useState(false);
    const [query, setQuery] = useState('');
    const [showAI, setShowAI] = useState(false);
    const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
    const { width } = useWindowDimensions();

    useAndroidBack(onBack);

    const available = width - PADDING * 2;
    const columns = Math.max(3, Math.floor((available + GAP) / (130 + GAP)));
    const deckWidth = Math.floor((available - GAP * (columns - 1)) / columns);

    const visibleThemes = useMemo(() => {
        const allowed = TABS.find(t => t.id === tab)?.themes;
        const search = normalizeText(query.trim());
        return allThemes.filter(theme => {
            if (tab === 'ai' && !theme.isAiGenerated && !customThemes.some(c => c.id === theme.id)) return false;
            if (allowed && !allowed.includes(theme.id)) return false;
            if (!search) return true;
            return (
                normalizeText(theme.name).includes(search) ||
                theme.words.some(w => normalizeText(w.word).includes(search))
            );
        });
    }, [allThemes, customThemes, tab, query]);

    const handleSelect = useCallback((themeId: string) => {
        Vibration.vibrate(20);
        setSelectedId(themeId);
    }, []);

    const handleAskDelete = useCallback((theme: Theme) => {
        Vibration.vibrate(15);
        setDeleting({ id: theme.id, name: theme.name });
    }, []);

    // Sortea dentro de lo que se esta viendo, para respetar categoria y busqueda
    const handleRandom = () => {
        const options = visibleThemes.filter(t => t.id !== selectedId);
        if (options.length === 0) return;
        handleSelect(options[Math.floor(Math.random() * options.length)].id);
    };

    const toggleSearch = () => {
        setIsSearching(open => !open);
        setQuery('');
    };

    const selectedTheme = allThemes.find(t => t.id === selectedId);

    const handleConfirm = () => {
        if (!selectedTheme) return;
        selectTheme(selectedTheme);
        onNext();
    };

    const handleCreatedByAI = async (theme: Theme) => {
        const updated = await addCustomTheme(theme);
        setSelectedId(theme.id);
        selectTheme(theme, updated);
        onNext();
    };

    const handleSavedByAI = async (theme: Theme) => {
        await addCustomTheme(theme);
        setSelectedId(theme.id);
    };

    const handleDelete = () => {
        if (!deleting) return;
        Vibration.vibrate([0, 50, 50, 100]);
        deleteCustomTheme(deleting.id);
        if (selectedId === deleting.id) setSelectedId(null);
        setDeleting(null);
    };

    return (
        <Screen>
            <View style={styles.header}>
                <TopBar label="Atrás" onPress={onBack}>
                    <IconButton
                        icon={isSearching ? 'close' : 'search'}
                        label={isSearching ? 'Cerrar búsqueda' : 'Buscar temática'}
                        onPress={toggleSearch}
                    />
                    <Button small label="Al azar" onPress={handleRandom} />
                </TopBar>
                {isSearching ? (
                    <TextInput
                        style={styles.search}
                        value={query}
                        onChangeText={setQuery}
                        placeholder="Tema o palabra"
                        placeholderTextColor={palette.muted}
                        selectionColor={palette.red}
                        autoFocus
                        returnKeyType="search"
                        accessibilityLabel="Buscar tema o palabra"
                    />
                ) : (
                    <T kind="display" size={32} color={palette.paper} accessibilityRole="header">Elige una baraja</T>
                )}
            </View>

            <ScrollView
                style={styles.flex}
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
            >
                <TouchableOpacity
                    style={styles.joker}
                    onPress={() => {
                        Vibration.vibrate(20);
                        setShowAI(true);
                    }}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                >
                    <MaterialCommunityIcons name="star-four-points" size={34} color={palette.paper} />
                    <View style={styles.flex}>
                        <T kind="display" size={19} color={palette.paper}>Comodín</T>
                        <T kind="medium" size={15} color={palette.paper}>La IA inventa el tema que quieras</T>
                    </View>
                </TouchableOpacity>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.tabs}
                    contentContainerStyle={styles.tabsRow}
                    keyboardShouldPersistTaps="handled"
                >
                    {TABS.map(item => {
                        const active = item.id === tab;
                        return (
                            <TouchableOpacity
                                key={item.id}
                                style={[styles.tab, active && styles.tabActive]}
                                onPress={() => {
                                    Vibration.vibrate(10);
                                    setTab(item.id);
                                }}
                                activeOpacity={0.75}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                            >
                                <T size={15} color={active ? palette.navy : palette.paper}>{item.label}</T>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {visibleThemes.length === 0 ? (
                    <View style={styles.empty}>
                        <T kind="display" size={22} color={palette.paper} center>
                            {tab === 'ai' && !query ? 'Aún no tienes temas propios' : 'No hay barajas así'}
                        </T>
                        <T kind="medium" color={palette.paper} center>Usa el comodín y la IA la crea por ti.</T>
                    </View>
                ) : (
                    <View style={styles.grid}>
                        {visibleThemes.map(theme => (
                            <Deck
                                key={theme.id}
                                theme={theme}
                                width={deckWidth}
                                isSelected={theme.id === selectedId}
                                onSelect={handleSelect}
                                onDelete={handleAskDelete}
                            />
                        ))}
                    </View>
                )}
            </ScrollView>

            <View style={styles.footer}>
                <Button
                    label={selectedTheme ? `Repartir ${selectedTheme.name}` : 'Elige una baraja'}
                    tone="paper"
                    disabled={!selectedTheme}
                    onPress={handleConfirm}
                />
            </View>

            <AIThemeModal
                visible={showAI}
                onClose={() => setShowAI(false)}
                onThemeCreatedAndSelect={handleCreatedByAI}
                onThemeSaved={handleSavedByAI}
            />
            <ConfirmModal
                visible={deleting !== null}
                title="¿Eliminar baraja?"
                message={`"${deleting?.name ?? ''}" se borrará de tus temas. No se puede deshacer.`}
                actions={[{ label: 'Eliminar', tone: 'danger', onPress: handleDelete }]}
                cancelLabel="Conservar"
                onCancel={() => setDeleting(null)}
            />
        </Screen>
    );
};

const styles = StyleSheet.create({
    flex: { flex: 1 },
    header: { paddingHorizontal: PADDING, paddingTop: 12, paddingBottom: 12, gap: 8 },
    search: {
        minHeight: 48,
        borderRadius: 12,
        backgroundColor: palette.paper,
        paddingHorizontal: 16,
        fontFamily: fonts.bold,
        fontSize: 17,
        color: palette.navy,
    },
    scroll: { paddingHorizontal: PADDING, paddingBottom: 14 },
    joker: {
        minHeight: 74,
        borderRadius: 16,
        backgroundColor: palette.navy,
        paddingHorizontal: 18,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    tabs: { marginHorizontal: -PADDING, marginVertical: 12, flexGrow: 0 },
    tabsRow: { paddingHorizontal: PADDING, gap: 4 },
    tab: { minHeight: 44, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center' },
    tabActive: { backgroundColor: palette.paper },
    grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 16 },
    deck: { flex: 1 },
    // El borde rojo separa las cartas del mazo sin necesidad de sombras
    deckCard: { position: 'absolute', borderRadius: 14, borderWidth: 2, borderColor: palette.red },
    deckTop: {
        left: 0,
        top: 0,
        right: STACK,
        bottom: STACK,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingTop: 14,
    },
    deckCount: { position: 'absolute', left: 9, top: 5 },
    delete: {
        position: 'absolute',
        right: STACK,
        top: 0,
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    empty: { paddingVertical: 48, gap: 8 },
    footer: { paddingHorizontal: PADDING, paddingTop: 10, paddingBottom: 16 },
});
