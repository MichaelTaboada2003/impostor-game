import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Animated,
    ScrollView,
    Switch,
    Vibration,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Updates from 'expo-updates';
import { Ionicons, MaterialCommunityIcons } from '../components/icons';
import { useGame, maxImpostorsFor, MIN_PLAYERS, MAX_PLAYERS } from '../context/GameContext';
import { colors, gradients } from '../styles/colors';
import { APP_VERSION } from '../version';

// Etiqueta de version del badge de cabecera. Muestra la version actual de la app (APP_VERSION)
// y el identificador corto del bundle en ejecucion si existe.
const BUILD_LABEL = (() => {
    try {
        if (__DEV__) return `v${APP_VERSION} · dev`;
        const id = (Updates.updateId || '').replace(/-/g, '');
        return id ? `v${APP_VERSION} · ${id.slice(0, 6)}` : `v${APP_VERSION}`;
    } catch {
        return `v${APP_VERSION}`;
    }
})();

interface CounterCardProps {
    label: string;
    icon: React.ReactNode;
    value: number;
    min: number;
    max: number;
    hint: string;
    accent: string;
    background: [string, string];
    onChange: (value: number) => void;
}

const CounterCard: React.FC<CounterCardProps> = ({
    label,
    icon,
    value,
    min,
    max,
    hint,
    accent,
    background,
    onChange,
}) => {
    const renderStep = (step: 1 | -1) => {
        const isDisabled = step === 1 ? value >= max : value <= min;
        return (
            <TouchableOpacity
                style={[styles.touchBtn, isDisabled && styles.touchBtnDisabled]}
                onPress={() => {
                    Vibration.vibrate(25);
                    onChange(value + step);
                }}
                disabled={isDisabled}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`${step === 1 ? 'Añadir' : 'Quitar'} ${label.toLowerCase()}`}
                accessibilityState={{ disabled: isDisabled }}
            >
                <Ionicons name={step === 1 ? 'add' : 'remove'} size={22} color={colors.textPrimary} />
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.counterCard}>
            <LinearGradient colors={background} style={styles.counterCardGradient}>
                <View style={styles.counterCardHeader}>
                    {icon}
                    <Text style={styles.counterCardLabel}>{label}</Text>
                </View>
                <View style={styles.counterBody}>
                    {renderStep(-1)}
                    <Text
                        style={[styles.counterValue, { color: accent }]}
                        maxFontSizeMultiplier={1.2}
                        accessibilityLabel={`${value} ${label.toLowerCase()}`}
                        accessibilityLiveRegion="polite"
                    >
                        {value}
                    </Text>
                    {renderStep(1)}
                </View>
                <Text style={styles.counterHint}>{hint}</Text>
            </LinearGradient>
        </View>
    );
};

interface SetupScreenProps {
    onNext: () => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({ onNext }) => {
    const {
        gameState,
        setNumberOfPlayers,
        setNumberOfImpostors,
        setAllowHints,
        setGameMode,
        setRoundTimerSeconds,
    } = useGame();

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0.95)).current;
    const titleAnim = useRef(new Animated.Value(-15)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 450, useNativeDriver: true }),
            Animated.spring(scaleAnim, { toValue: 1, friction: 8, tension: 50, useNativeDriver: true }),
            Animated.spring(titleAnim, { toValue: 0, friction: 8, tension: 50, useNativeDriver: true }),
        ]).start();
    }, []);

    const {
        numberOfPlayers,
        numberOfImpostors,
        allowHints,
        gameMode = 'classic',
        roundTimerSeconds = 120,
    } = gameState.config;

    const maxImpostors = maxImpostorsFor(numberOfPlayers);

    const timerOptions = [
        { label: 'Libre', seconds: 0 },
        { label: '1 min', seconds: 60 },
        { label: '2 min', seconds: 120 },
        { label: '3 min', seconds: 180 },
        { label: '5 min', seconds: 300 },
    ];

    const crewmatesCount = numberOfPlayers - numberOfImpostors;

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={gradients.appBackground}
                style={StyleSheet.absoluteFillObject}
            />

            <LinearGradient
                colors={['rgba(121, 82, 255, 0.28)', 'rgba(121, 82, 255, 0)']}
                style={styles.topGlow}
                pointerEvents="none"
            />

            {/* Header */}
            <Animated.View
                style={[
                    styles.header,
                    { opacity: fadeAnim, transform: [{ translateY: titleAnim }] },
                ]}
            >
                <View style={styles.appBadgeRow}>
                    <View style={styles.appIconPill}>
                        <MaterialCommunityIcons name="incognito" size={20} color={colors.primaryLight} />
                        <Text style={styles.appBadgeTitle}>IMPOSTOR GAME</Text>
                    </View>
                    <View style={styles.versionTag}>
                        <Text style={styles.versionText}>{BUILD_LABEL}</Text>
                    </View>
                </View>
                <Text style={styles.mainTitle}>Configura la Partida</Text>
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View
                    style={[
                        styles.content,
                        { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
                    ]}
                >
                    {/* Game Mode Segmented Switch */}
                    <View style={styles.cardSection}>
                        <View style={styles.sectionHeaderRow}>
                            <Ionicons name="game-controller-outline" size={18} color={colors.primaryLight} />
                            <Text style={styles.sectionTitle}>Modo de Juego</Text>
                        </View>

                        <View style={styles.modeSegmentContainer}>
                            <TouchableOpacity
                                accessibilityRole="button"
                                style={[
                                    styles.modeSegmentBtn,
                                    gameMode === 'classic' && styles.modeSegmentBtnActive,
                                ]}
                                accessibilityState={{ selected: gameMode === 'classic' }}
                                onPress={() => {
                                    Vibration.vibrate(20);
                                    setGameMode('classic');
                                }}
                                activeOpacity={0.8}
                            >
                                <Ionicons
                                    name="eye-off-outline"
                                    size={18}
                                    color={gameMode === 'classic' ? '#FFFFFF' : colors.textMuted}
                                />
                                <Text
                                    style={[
                                        styles.modeSegmentText,
                                        gameMode === 'classic' && styles.modeSegmentTextActive,
                                    ]}
                                >
                                    Clásico
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                accessibilityRole="button"
                                style={[
                                    styles.modeSegmentBtn,
                                    gameMode === 'undercover' && styles.modeSegmentBtnActiveUndercover,
                                ]}
                                accessibilityState={{ selected: gameMode === 'undercover' }}
                                onPress={() => {
                                    Vibration.vibrate(20);
                                    setGameMode('undercover');
                                }}
                                activeOpacity={0.8}
                            >
                                <MaterialCommunityIcons
                                    name="shield-account-outline"
                                    size={18}
                                    color={gameMode === 'undercover' ? colors.aiPink : colors.textMuted}
                                />
                                <Text
                                    style={[
                                        styles.modeSegmentText,
                                        gameMode === 'undercover' && styles.modeSegmentTextActiveUndercover,
                                    ]}
                                >
                                    Undercover
                                </Text>
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.modeDescription}>
                            {gameMode === 'classic'
                                ? 'El impostor ve "???" y debe deducir la palabra escuchando a los demás.'
                                : 'El infiltrado recibe una palabra muy parecida y cree que es tripulante.'}
                        </Text>
                    </View>

                    {/* Dual Counter: Players & Impostors */}
                    <View style={styles.counterRow}>
                        <CounterCard
                            label="Jugadores"
                            icon={<Ionicons name="people" size={16} color={colors.cyan} />}
                            value={numberOfPlayers}
                            min={MIN_PLAYERS}
                            max={MAX_PLAYERS}
                            hint={`${MIN_PLAYERS} a ${MAX_PLAYERS} jugadores`}
                            accent={colors.cyan}
                            background={gradients.cardGlass}
                            onChange={setNumberOfPlayers}
                        />
                        <CounterCard
                            label="Impostores"
                            icon={<MaterialCommunityIcons name="incognito" size={16} color={colors.impostor} />}
                            value={numberOfImpostors}
                            min={1}
                            max={maxImpostors}
                            hint={maxImpostors === 1 ? 'Máximo 1' : `1 a ${maxImpostors} impostores`}
                            accent={colors.impostor}
                            background={['rgba(255, 42, 85, 0.12)', 'rgba(255, 42, 85, 0.02)']}
                            onChange={setNumberOfImpostors}
                        />
                    </View>

                    {/* Balance Preview Badge */}
                    <View style={styles.balancePill}>
                        <View style={styles.balanceTeam}>
                            <Ionicons name="shield-checkmark" size={14} color={colors.cyan} />
                            <Text style={styles.balanceTeamText}>{crewmatesCount} Tripulantes</Text>
                        </View>
                        <Text style={styles.balanceVs}>VS</Text>
                        <View style={styles.balanceTeam}>
                            <MaterialCommunityIcons name="sword-cross" size={14} color={colors.impostor} />
                            <Text style={[styles.balanceTeamText, { color: colors.impostor }]}>
                                {numberOfImpostors} {numberOfImpostors === 1 ? 'Impostor' : 'Impostores'}
                            </Text>
                        </View>
                    </View>

                    {/* Round Timer Card */}
                    <View style={styles.cardSection}>
                        <View style={styles.sectionHeaderRow}>
                            <Ionicons name="timer-outline" size={18} color={colors.warning} />
                            <Text style={styles.sectionTitle}>Tiempo de Debate</Text>
                        </View>

                        <View style={styles.timerPillsRow}>
                            {timerOptions.map(opt => {
                                const isActive = roundTimerSeconds === opt.seconds;
                                return (
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        key={opt.seconds}
                                        style={[
                                            styles.timerPill,
                                            isActive && styles.timerPillActive,
                                        ]}
                                        accessibilityState={{ selected: isActive }}
                                        onPress={() => {
                                            Vibration.vibrate(15);
                                            setRoundTimerSeconds(opt.seconds);
                                        }}
                                        activeOpacity={0.75}
                                    >
                                        <Text
                                            style={[
                                                styles.timerPillText,
                                                isActive && styles.timerPillTextActive,
                                            ]}
                                        >
                                            {opt.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* Hints Toggle Card (Classic Mode Only) */}
                    {gameMode === 'classic' && (
                        <View style={styles.switchRowCard}>
                            <View style={styles.switchInfo}>
                                <View style={styles.switchTitleRow}>
                                    <Ionicons name="bulb-outline" size={18} color={colors.warning} />
                                    <Text style={styles.switchTitle}>Pistas para el Impostor</Text>
                                </View>
                                <Text style={styles.switchSubtitle}>
                                    El impostor recibe una palabra relacionada para poder disimular
                                </Text>
                            </View>
                            <Switch
                                value={allowHints}
                                onValueChange={(val) => {
                                    Vibration.vibrate(20);
                                    setAllowHints(val);
                                }}
                                trackColor={{ false: 'rgba(255, 255, 255, 0.1)', true: colors.primary }}
                                thumbColor={allowHints ? '#FFFFFF' : '#8E8E93'}
                                accessibilityLabel="Pistas para el impostor"
                            />
                        </View>
                    )}
                </Animated.View>
            </ScrollView>

            {/* Fixed Bottom CTA Bar */}
            <View style={styles.bottomBar}>
                <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.continueButton}
                    onPress={onNext}
                    activeOpacity={0.85}
                >
                    <LinearGradient
                        colors={['#7952FF', '#9D7DFF']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.continueGradient}
                    >
                        <Text style={styles.continueText}>Ingresar Nombres</Text>
                        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.bgDeep,
    },
    topGlow: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 220,
    },
    header: {
        paddingTop: 12,
        paddingHorizontal: 20,
        paddingBottom: 14,
    },
    appBadgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    appIconPill: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgGlassHover,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        gap: 6,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    appBadgeTitle: {
        fontSize: 11,
        fontWeight: '900',
        color: colors.primaryLight,
        letterSpacing: 1.2,
    },
    versionTag: {
        backgroundColor: 'rgba(0, 240, 255, 0.15)',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.3)',
    },
    versionText: {
        fontSize: 11,
        fontWeight: '900',
        color: colors.cyan,
        letterSpacing: 0.5,
    },
    mainTitle: {
        fontSize: 26,
        fontWeight: '900',
        color: colors.textPrimary,
        letterSpacing: 0.3,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 24,
    },
    content: {
        gap: 14,
    },
    cardSection: {
        backgroundColor: colors.bgCard,
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: colors.textPrimary,
        letterSpacing: 0.3,
    },
    modeSegmentContainer: {
        flexDirection: 'row',
        backgroundColor: colors.bgElevated,
        borderRadius: 14,
        padding: 4,
        gap: 6,
    },
    modeSegmentBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 11,
        gap: 6,
    },
    modeSegmentBtnActive: {
        backgroundColor: colors.primary,
    },
    modeSegmentBtnActiveUndercover: {
        backgroundColor: 'rgba(255, 77, 148, 0.25)',
        borderWidth: 1,
        borderColor: colors.aiPink,
    },
    modeSegmentText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.textMuted,
    },
    modeSegmentTextActive: {
        color: '#FFFFFF',
        fontWeight: '900',
    },
    modeSegmentTextActiveUndercover: {
        color: colors.aiPink,
        fontWeight: '900',
    },
    modeDescription: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: 10,
        lineHeight: 16,
    },
    counterRow: {
        flexDirection: 'row',
        gap: 12,
    },
    counterCard: {
        flex: 1,
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    counterCardGradient: {
        paddingVertical: 14,
        paddingHorizontal: 10,
        alignItems: 'center',
    },
    counterCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 10,
    },
    counterCardLabel: {
        fontSize: 13,
        fontWeight: '800',
        color: colors.textSecondary,
    },
    counterBody: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'stretch',
        marginBottom: 8,
    },
    touchBtn: {
        width: 44,
        height: 44,
        borderRadius: 13,
        backgroundColor: colors.bgGlassActive,
        justifyContent: 'center',
        alignItems: 'center',
    },
    touchBtnDisabled: {
        opacity: 0.35,
    },
    counterValue: {
        flex: 1,
        fontSize: 30,
        fontWeight: '900',
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
    },
    counterHint: {
        fontSize: 12,
        color: colors.textMuted,
        textAlign: 'center',
    },
    balancePill: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.bgElevated,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        gap: 12,
    },
    balanceTeam: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    balanceTeamText: {
        fontSize: 12,
        fontWeight: '800',
        color: colors.cyan,
    },
    balanceVs: {
        fontSize: 12,
        fontWeight: '900',
        color: colors.textDisabled,
    },
    timerPillsRow: {
        flexDirection: 'row',
        gap: 6,
    },
    timerPill: {
        flex: 1,
        backgroundColor: colors.bgElevated,
        minHeight: 44,
        justifyContent: 'center',
        borderRadius: 10,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    timerPillActive: {
        backgroundColor: 'rgba(255, 184, 0, 0.2)',
        borderColor: colors.warning,
    },
    timerPillText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.textMuted,
    },
    timerPillTextActive: {
        color: colors.warning,
        fontWeight: '900',
    },
    switchRowCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgCard,
        borderRadius: 18,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        gap: 12,
    },
    switchInfo: {
        flex: 1,
    },
    switchTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    switchTitle: {
        fontSize: 13,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    switchSubtitle: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: 2,
    },
    bottomBar: {
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 16,
        backgroundColor: 'rgba(7, 8, 12, 0.95)',
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
    },
    continueButton: {
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
        elevation: 6,
    },
    continueGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
    },
    continueText: {
        fontSize: 16,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: 0.5,
    },
});
