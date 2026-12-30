import React, { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Animated,
    useWindowDimensions,
    TextInput,
    Vibration,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '../components/icons';
import { useGame } from '../context/GameContext';
import { AIThemeModal } from '../components/AIThemeModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { normalizeText } from '../data/undercover';
import { Theme } from '../types/game';
import { colors, gradients } from '../styles/colors';
import { useAndroidBack } from '../hooks/device';

// El ancho de tarjeta se deriva del padding y el gap reales del grid: las
// tarjetas mas sus gaps deben caber exactas en el ancho disponible, o flexWrap
// baja la ultima y deja un hueco por fila.
const GRID_H_PADDING = 20;
const CARD_GAP = 10;
const MIN_CARD_WIDTH = 150;

interface ThemeSelectionScreenProps {
    onBack: () => void;
    onNext: () => void;
}

const CATEGORY_TABS = [
    { id: 'all', label: 'Todos', icon: 'apps-outline' },
    { id: 'ai', label: 'Mis Temas IA', icon: 'sparkles-outline' },
    { id: 'popular', label: 'Populares', icon: 'flame-outline' },
    { id: 'entertainment', label: 'Cultura Pop', icon: 'film-outline' },
    { id: 'culture', label: 'Sociedad', icon: 'earth-outline' },
    { id: 'local', label: 'Colombia / Caribe', icon: 'musical-notes-outline' },
];

interface ThemeCardProps {
    theme: Theme;
    width: number;
    isSelected: boolean;
    onSelect: (themeId: string) => void;
    onDelete: (theme: Theme) => void;
}

// Memorizada: al escribir en el buscador o elegir una tematica solo se repintan
// las tarjetas que cambian.
const ThemeCard = React.memo<ThemeCardProps>(({ theme, width, isSelected, onSelect, onDelete }) => (
    <View style={{ width }}>
        <TouchableOpacity
            style={[styles.themeCard, isSelected && { borderColor: theme.color }]}
            onPress={() => onSelect(theme.id)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`${theme.name}, ${theme.words.length} palabras`}
            accessibilityState={{ selected: isSelected }}
        >
            <LinearGradient
                colors={isSelected ? [`${theme.color}45`, 'rgba(255, 255, 255, 0.04)'] : gradients.cardGlass}
                style={styles.themeCardGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <View style={[styles.iconContainer, { backgroundColor: `${theme.color}25` }]}>
                    <Text style={styles.themeIcon}>{theme.icon}</Text>
                </View>
                <Text style={styles.themeName} numberOfLines={2}>
                    {theme.name}
                </Text>
                <Text style={styles.themeWordCount}>{theme.words.length} palabras</Text>

                {isSelected ? (
                    <View style={[styles.selectedBadge, { backgroundColor: theme.color }]}>
                        <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                    </View>
                ) : null}
            </LinearGradient>
        </TouchableOpacity>

        {theme.isAiGenerated ? (
            <TouchableOpacity
                style={styles.deleteCustomBtn}
                onPress={() => onDelete(theme)}
                activeOpacity={0.7}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Eliminar ${theme.name}`}
            >
                <Ionicons name="trash-outline" size={15} color={colors.impostorLight} />
            </TouchableOpacity>
        ) : null}
    </View>
));

export const ThemeSelectionScreen: React.FC<ThemeSelectionScreenProps> = ({
    onBack,
    onNext,
}) => {
    const {
        gameState,
        selectTheme,
        allThemes,
        customThemes,
        addCustomTheme,
        deleteCustomTheme,
    } = useGame();

    const [selectedThemeId, setSelectedThemeId] = useState<string | null>(
        gameState.config.themeId || null
    );
    const [selectedTab, setSelectedTab] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [showAIModal, setShowAIModal] = useState<boolean>(false);
    const [deletingTheme, setDeletingTheme] = useState<{ id: string; name: string } | null>(null);

    useAndroidBack(onBack);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const headerAnim = useRef(new Animated.Value(-15)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.spring(headerAnim, { toValue: 0, friction: 8, tension: 50, useNativeDriver: true }),
        ]).start();
    }, []);

    const { width } = useWindowDimensions();
    const available = width - GRID_H_PADDING * 2;
    const columns = Math.max(2, Math.floor((available + CARD_GAP) / (MIN_CARD_WIDTH + CARD_GAP)));
    const cardWidth = Math.floor((available - CARD_GAP * (columns - 1)) / columns);

    const filteredThemes = useMemo(() => allThemes.filter((theme) => {
        if (selectedTab === 'ai') {
            if (!theme.isAiGenerated && !customThemes.some(ct => ct.id === theme.id)) return false;
        } else if (selectedTab === 'popular') {
            if (!['animales', 'comidas', 'peliculas', 'deportes', 'videojuegos'].includes(theme.id)) return false;
        } else if (selectedTab === 'entertainment') {
            if (!['peliculas', 'videojuegos', 'musica', 'superheroes'].includes(theme.id)) return false;
        } else if (selectedTab === 'culture') {
            if (!['paises', 'profesiones', 'lugares', 'objetos', 'ropa', 'biblia'].includes(theme.id)) return false;
        } else if (selectedTab === 'local') {
            if (!['costeno', 'shalom'].includes(theme.id)) return false;
        }

        if (searchQuery.trim().length > 0) {
            const query = normalizeText(searchQuery);
            return (
                normalizeText(theme.name).includes(query) ||
                theme.words.some(w => normalizeText(w.word).includes(query))
            );
        }

        return true;
    }), [allThemes, customThemes, selectedTab, searchQuery]);

    const handleSelectTheme = useCallback((themeId: string) => {
        Vibration.vibrate(20);
        setSelectedThemeId(themeId);
    }, []);

    const handleAskDelete = useCallback((theme: Theme) => {
        Vibration.vibrate(15);
        setDeletingTheme({ id: theme.id, name: theme.name });
    }, []);

    // Sortea dentro de lo que se esta viendo, para respetar categoria y busqueda
    const handleRandomTheme = () => {
        const options = filteredThemes.filter(t => t.id !== selectedThemeId);
        if (options.length === 0) return;
        handleSelectTheme(options[Math.floor(Math.random() * options.length)].id);
    };

    const handleConfirm = () => {
        if (selectedThemeId) {
            const themeObj = allThemes.find(t => t.id === selectedThemeId);
            selectTheme(themeObj || selectedThemeId);
            onNext();
        }
    };

    const handleThemeCreatedByAI = async (newTheme: Theme) => {
        const updated = await addCustomTheme(newTheme);
        setSelectedThemeId(newTheme.id);
        selectTheme(newTheme, updated);
        onNext();
    };

    const handleThemeSaved = async (newTheme: Theme) => {
        await addCustomTheme(newTheme);
        setSelectedThemeId(newTheme.id);
    };

    const handleConfirmDelete = () => {
        if (!deletingTheme) return;
        Vibration.vibrate([0, 50, 50, 100]);
        deleteCustomTheme(deletingTheme.id);
        if (selectedThemeId === deletingTheme.id) {
            setSelectedThemeId(null);
        }
        setDeletingTheme(null);
    };

    const selectedThemeObj = allThemes.find(t => t.id === selectedThemeId);

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={gradients.appBackground}
                style={StyleSheet.absoluteFillObject}
            />

            {/* Header */}
            <Animated.View
                style={[
                    styles.header,
                    { opacity: fadeAnim, transform: [{ translateY: headerAnim }] },
                ]}
            >
                <View style={styles.topNavRow}>
                    <TouchableOpacity accessibilityRole="button" style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
                        <Ionicons name="arrow-back" size={20} color={colors.textSecondary} />
                        <Text style={styles.backButtonText}>Jugadores</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        accessibilityRole="button"
                        style={styles.headerBadge}
                        onPress={handleRandomTheme}
                        activeOpacity={0.75}
                    >
                        <Ionicons name="shuffle" size={16} color={colors.cyan} />
                        <Text style={styles.headerBadgeText}>Al azar</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.titleSection}>
                    <Text style={styles.title}>Elige la Temática</Text>
                    <Text style={styles.subtitle}>
                        De aquí saldrá la palabra secreta
                    </Text>
                </View>
            </Animated.View>

            {/* Main Scroll Content */}
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
            >
                {/* AI Theme Generator Banner */}
                <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.aiHeroBanner}
                    onPress={() => {
                        Vibration.vibrate(20);
                        setShowAIModal(true);
                    }}
                    activeOpacity={0.85}
                >
                    <LinearGradient
                        colors={['#7952FF', '#FF4D94', '#00F0FF']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.aiHeroGradient}
                    >
                        <View style={styles.aiHeroInner}>
                            <View style={styles.aiHeroIconBox}>
                                <MaterialCommunityIcons name="robot" size={24} color="#FFFFFF" />
                            </View>

                            <View style={styles.aiHeroContent}>
                                <Text style={styles.aiHeroTitle}>Crear Temática con IA</Text>
                                <Text style={styles.aiHeroSubtitle}>
                                    Genera palabras y pistas sobre cualquier tema al instante
                                </Text>
                            </View>

                            <View style={styles.aiHeroArrow}>
                                <Ionicons name="flash" size={16} color={colors.cyan} />
                            </View>
                        </View>
                    </LinearGradient>
                </TouchableOpacity>

                {/* Search Bar */}
                <View style={styles.searchWrapper}>
                    <Ionicons name="search-outline" size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Buscar temática o palabra..."
                        placeholderTextColor={colors.textMuted}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity accessibilityRole="button" onPress={() => setSearchQuery('')} hitSlop={12} accessibilityLabel="Borrar búsqueda" style={styles.searchClearBtn}>
                            <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Category Pills */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.tabsScroll}
                    contentContainerStyle={styles.tabsRow}
                >
                    {CATEGORY_TABS.map(tab => {
                        const isActive = selectedTab === tab.id;
                        return (
                            <TouchableOpacity
                                accessibilityRole="button"
                                key={tab.id}
                                style={[
                                    styles.tabPill,
                                    isActive && styles.tabPillActive,
                                ]}
                                onPress={() => {
                                    Vibration.vibrate(10);
                                    setSelectedTab(tab.id);
                                }}
                                accessibilityState={{ selected: isActive }}
                                activeOpacity={0.75}
                            >
                                <Ionicons
                                    name={tab.icon as any}
                                    size={14}
                                    color={isActive ? '#FFFFFF' : colors.textMuted}
                                    style={{ marginRight: 6 }}
                                />
                                <Text
                                    style={[
                                        styles.tabPillText,
                                        isActive && styles.tabPillTextActive,
                                    ]}
                                >
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {/* Themes Grid */}
                <View style={styles.themesGrid}>
                    {filteredThemes.length === 0 ? (
                        <View style={styles.emptyState}>
                            <Ionicons name="search-outline" size={40} color={colors.textDisabled} />
                            <Text style={styles.emptyTitle}>No encontramos temáticas</Text>
                            <Text style={styles.emptySubtitle}>
                                Intenta con otro término o crea una personalizada con IA
                            </Text>
                            <TouchableOpacity
                                accessibilityRole="button"
                                style={styles.emptyCreateBtn}
                                onPress={() => setShowAIModal(true)}
                            >
                                <MaterialCommunityIcons name="robot" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                                <Text style={styles.emptyCreateText}>Crear con IA</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        filteredThemes.map(theme => (
                            <ThemeCard
                                key={theme.id}
                                theme={theme}
                                width={cardWidth}
                                isSelected={selectedThemeId === theme.id}
                                onSelect={handleSelectTheme}
                                onDelete={handleAskDelete}
                            />
                        ))
                    )}
                </View>
            </ScrollView>

            {/* Fixed Bottom CTA Bar */}
            <View style={styles.bottomBar}>
                <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.confirmButton}
                    onPress={handleConfirm}
                    disabled={!selectedThemeObj}
                    activeOpacity={0.85}
                    accessibilityState={{ disabled: !selectedThemeObj }}
                >
                    <LinearGradient
                        colors={selectedThemeObj ? gradients.primaryAction : ['#232635', '#1B1E2B']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.confirmButtonGradient}
                    >
                        <Text
                            style={[styles.confirmButtonText, !selectedThemeObj && { color: colors.textMuted }]}
                            numberOfLines={1}
                        >
                            {selectedThemeObj ? `Iniciar con ${selectedThemeObj.name}` : 'Elige una temática'}
                        </Text>
                        {selectedThemeObj ? <Ionicons name="arrow-forward" size={18} color="#FFFFFF" /> : null}
                    </LinearGradient>
                </TouchableOpacity>
            </View>

            {/* AI Theme Modal */}
            <AIThemeModal
                visible={showAIModal}
                onClose={() => setShowAIModal(false)}
                onThemeCreatedAndSelect={handleThemeCreatedByAI}
                onThemeSaved={handleThemeSaved}
            />

            {/* Delete Theme Confirmation Modal */}
            <ConfirmModal
                visible={deletingTheme !== null}
                icon="trash-outline"
                title="¿Eliminar temática?"
                message={`"${deletingTheme?.name ?? ''}" se borrará de tus temas de IA. No se puede deshacer.`}
                actions={[{ label: 'Eliminar', tone: 'danger', icon: 'trash-outline', onPress: handleConfirmDelete }]}
                cancelLabel="Conservar"
                onCancel={() => setDeletingTheme(null)}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.bgDeep,
    },
    header: {
        paddingTop: 12,
        paddingHorizontal: 20,
        paddingBottom: 12,
    },
    topNavRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
    },
    backButtonText: {
        color: colors.textSecondary,
        fontSize: 14,
        fontWeight: '700',
    },
    headerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 36,
        backgroundColor: colors.bgGlassHover,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    headerBadgeText: {
        color: colors.cyan,
        fontSize: 12,
        fontWeight: '800',
    },
    titleSection: {
        gap: 4,
    },
    title: {
        fontSize: 26,
        fontWeight: '900',
        color: colors.textPrimary,
        letterSpacing: 0.3,
    },
    subtitle: {
        fontSize: 13,
        color: colors.textMuted,
        lineHeight: 18,
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: GRID_H_PADDING,
        paddingBottom: 24,
    },
    aiHeroBanner: {
        borderRadius: 20,
        overflow: 'hidden',
        marginBottom: 14,
    },
    aiHeroGradient: {
        padding: 2,
    },
    aiHeroInner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgCard,
        borderRadius: 18,
        padding: 14,
        gap: 12,
    },
    aiHeroIconBox: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: 'rgba(121, 82, 255, 0.25)',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
    },
    aiHeroContent: {
        flex: 1,
    },
    aiHeroTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    aiHeroSubtitle: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: 1,
    },
    aiHeroArrow: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: colors.bgGlassHover,
        justifyContent: 'center',
        alignItems: 'center',
    },
    searchWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgCard,
        borderRadius: 14,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        marginBottom: 12,
        height: 44,
    },
    searchInput: {
        flex: 1,
        color: colors.textPrimary,
        fontSize: 14,
        fontWeight: '600',
    },
    searchClearBtn: {
        padding: 4,
    },
    tabsScroll: {
        marginHorizontal: -GRID_H_PADDING,
        flexGrow: 0,
    },
    tabsRow: {
        paddingHorizontal: GRID_H_PADDING,
        flexDirection: 'row',
        gap: 8,
        marginBottom: 14,
    },
    tabPill: {
        minHeight: 40,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgCard,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    tabPillActive: {
        backgroundColor: 'rgba(121, 82, 255, 0.25)',
        borderColor: colors.primary,
    },
    tabPillText: {
        color: colors.textMuted,
        fontSize: 12,
        fontWeight: '700',
    },
    tabPillTextActive: {
        color: colors.textPrimary,
        fontWeight: '900',
    },
    themesGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-start',
        gap: CARD_GAP,
    },
    themeCard: {
        borderRadius: 18,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: colors.borderSubtle,
    },
    themeCardGradient: {
        padding: 14,
        alignItems: 'center',
        minHeight: 145,
        justifyContent: 'center',
        position: 'relative',
    },
    iconContainer: {
        width: 50,
        height: 50,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    themeIcon: {
        fontSize: 26,
    },
    themeName: {
        fontSize: 14,
        fontWeight: '800',
        color: colors.textPrimary,
        textAlign: 'center',
        marginBottom: 4,
    },
    themeWordCount: {
        fontSize: 12,
        color: colors.textMuted,
        fontWeight: '600',
    },
    selectedBadge: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 22,
        height: 22,
        borderRadius: 11,
        justifyContent: 'center',
        alignItems: 'center',
    },
    deleteCustomBtn: {
        position: 'absolute',
        top: 8,
        left: 8,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 42, 85, 0.16)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyState: {
        width: '100%',
        alignItems: 'center',
        paddingVertical: 36,
        gap: 8,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    emptySubtitle: {
        fontSize: 12,
        color: colors.textMuted,
        textAlign: 'center',
        marginBottom: 10,
    },
    emptyCreateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.primary,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
    },
    emptyCreateText: {
        fontSize: 13,
        fontWeight: '800',
        color: '#FFFFFF',
    },
    bottomBar: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 16,
        backgroundColor: 'rgba(7, 8, 12, 0.95)',
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
    },
    confirmButton: {
        borderRadius: 16,
        overflow: 'hidden',
    },
    confirmButtonGradient: {
        gap: 8,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
    },
    confirmButtonText: {
        flexShrink: 1,
        fontSize: 16,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: 0.3,
    },
});
