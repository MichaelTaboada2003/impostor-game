import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Animated,
    Vibration,
    Pressable,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '../components/icons';
import { useGame } from '../context/GameContext';
import { colors, gradients } from '../styles/colors';
import { useAndroidBack, useReducedMotion } from '../hooks/device';
import { ConfirmModal } from '../components/ConfirmModal';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface RoleDistributionScreenProps {
    onBack: () => void;
    onComplete: () => void;
}

type CardState = 'waiting' | 'revealing' | 'revealed';

// Duracion del gesto de mantener presionado para revelar.
const HOLD_DURATION_MS = 700;
// Tras revelar, el boton de avanzar queda bloqueado este tiempo. El boton de
// avanzar se monta en la misma posicion que el de mantener presionado, asi que
// sin este bloqueo el dedo que acaba de completar el hold lo pulsa al soltar y
// salta al jugador siguiente antes de poder leer la palabra.
const ADVANCE_LOCK_MS = 1600;

export const RoleDistributionScreen: React.FC<RoleDistributionScreenProps> = ({
    onBack,
    onComplete,
}) => {
    const {
        gameState,
        nextPlayer,
        getCurrentPlayer,
        allThemes,
        resetGame,
    } = useGame();

    const [showExitModal, setShowExitModal] = useState<boolean>(false);
    const [canAdvance, setCanAdvance] = useState<boolean>(false);
    const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);

    const currentThemeData = allThemes.find(t => t.id === gameState.config.themeId);
    const [cardState, setCardState] = useState<CardState>('waiting');
    const cardStateRef = useRef<CardState>('waiting');

    const holdProgress = useRef(new Animated.Value(0)).current;
    const cardOpacity = useRef(new Animated.Value(1)).current;
    const revealOpacity = useRef(new Animated.Value(0)).current;
    const cardScale = useRef(new Animated.Value(1)).current;
    const shakeAnim = useRef(new Animated.Value(0)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    const reducedMotion = useReducedMotion();
    const currentPlayer = getCurrentPlayer();
    const currentTheme = currentThemeData;
    const isUndercoverMode = gameState.config.gameMode === 'undercover';
    const hasHints = !currentThemeData?.noHints && (gameState.config.allowHints ?? true);
    const progress = ((gameState.currentPlayerIndex + 1) / gameState.players.length) * 100;

    useEffect(() => {
        Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();

        pulseLoop.current?.stop();
        pulseAnim.setValue(1);
        if (reducedMotion) return;
        pulseLoop.current = Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.05, duration: 900, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 0.96, duration: 900, useNativeDriver: true }),
            ])
        );
        pulseLoop.current.start();

        return () => {
            pulseLoop.current?.stop();
        };
    }, [gameState.currentPlayerIndex, reducedMotion]);

    const resetToWaiting = () => {
        cardStateRef.current = 'waiting';
        setCardState('waiting');
        setCanAdvance(false);
        if (advanceTimer.current) {
            clearTimeout(advanceTimer.current);
            advanceTimer.current = null;
        }
        cardOpacity.setValue(1);
        revealOpacity.setValue(0);
        cardScale.setValue(1);
        holdProgress.setValue(0);
    };

    useEffect(() => {
        resetToWaiting();
    }, [gameState.currentPlayerIndex]);

    useEffect(() => () => {
        if (advanceTimer.current) {
            clearTimeout(advanceTimer.current);
        }
    }, []);

    const startHold = () => {
        if (cardStateRef.current === 'revealed') return;

        cardStateRef.current = 'revealing';
        setCardState('revealing');
        Vibration.vibrate(20);

        Animated.timing(holdProgress, {
            toValue: 1,
            duration: HOLD_DURATION_MS,
            useNativeDriver: false,
        }).start(({ finished }) => {
            if (finished && cardStateRef.current === 'revealing') {
                revealCard();
            }
        });
    };

    const cancelHold = () => {
        // Si ya se reveló la carta, soltar el dedo NO debe resetear la carta
        if (cardStateRef.current === 'revealed') return;

        cardStateRef.current = 'waiting';
        holdProgress.stopAnimation();
        holdProgress.setValue(0);
        setCardState('waiting');
    };

    const revealCard = () => {
        cardStateRef.current = 'revealed';
        setCardState('revealed');

        setCanAdvance(false);
        if (advanceTimer.current) {
            clearTimeout(advanceTimer.current);
        }
        advanceTimer.current = setTimeout(() => {
            setCanAdvance(true);
            advanceTimer.current = null;
        }, ADVANCE_LOCK_MS);

        Animated.parallel([
            Animated.timing(cardOpacity, { toValue: 0, duration: 260, useNativeDriver: true }),
            Animated.timing(cardScale, { toValue: 0.94, duration: 260, useNativeDriver: true }),
        ]).start(() => {
            Animated.parallel([
                Animated.timing(revealOpacity, { toValue: 1, duration: 420, useNativeDriver: true }),
                Animated.spring(cardScale, { toValue: 1, friction: 7, tension: 50, useNativeDriver: true }),
            ]).start();
        });

        if (currentPlayer?.isImpostor && !isUndercoverMode) {
            Vibration.vibrate([0, 80, 40, 80, 40, 150]);
            if (!reducedMotion) Animated.sequence([
                Animated.timing(shakeAnim, { toValue: 8, duration: 40, useNativeDriver: true }),
                Animated.timing(shakeAnim, { toValue: -8, duration: 40, useNativeDriver: true }),
                Animated.timing(shakeAnim, { toValue: 6, duration: 40, useNativeDriver: true }),
                Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
            ]).start();
        } else {
            Vibration.vibrate(60);
        }
    };

    const handleNext = () => {
        // La ref cambia al instante y el estado no: sin ella, un doble toque
        // avanzaba dos veces y dejaba a un jugador sin ver su palabra.
        if (!canAdvance || cardStateRef.current !== 'revealed') return;
        Vibration.vibrate(20);
        const isLastPlayer = gameState.currentPlayerIndex === gameState.players.length - 1;
        if (isLastPlayer) {
            cardStateRef.current = 'waiting';
            onComplete();
        } else {
            resetToWaiting();
            nextPlayer();
        }
    };

    const handleOpenExitModal = () => {
        Vibration.vibrate(15);
        setShowExitModal(true);
    };

    useAndroidBack(handleOpenExitModal);

    const handleChangeTheme = () => {
        setShowExitModal(false);
        onBack();
    };

    const handleResetAll = () => {
        setShowExitModal(false);
        resetGame();
    };

    const progressWidth = holdProgress.interpolate({
        inputRange: [0, 1],
        outputRange: ['0%', '100%'],
    });

    if (!currentPlayer) return null;

    const isClassicImpostor = currentPlayer.isImpostor && !isUndercoverMode;

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={gradients.appBackground}
                style={StyleSheet.absoluteFillObject}
            />

            <ConfirmModal
                visible={showExitModal}
                icon="exit-outline"
                title="¿Salir del reparto?"
                message="Los roles de esta partida se pierden. Los nombres y ajustes se conservan."
                actions={[
                    { label: 'Cambiar temática', tone: 'primary', icon: 'grid-outline', onPress: handleChangeTheme },
                    { label: 'Volver al inicio', tone: 'danger', icon: 'home-outline', onPress: handleResetAll },
                ]}
                cancelLabel="Seguir repartiendo"
                onCancel={() => setShowExitModal(false)}
            />


            <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
                {/* Top Nav with Close / Exit Button */}
                <View style={styles.topNav}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        style={styles.exitBtn}
                        onPress={handleOpenExitModal}
                        activeOpacity={0.7}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="close" size={18} color={colors.textSecondary} />
                        <Text style={styles.exitBtnText}>Salir</Text>
                    </TouchableOpacity>

                    <View style={styles.themeTag}>
                        <Text style={styles.themeIcon}>{currentTheme?.icon || '🎭'}</Text>
                        <Text style={styles.themeName} numberOfLines={1}>{currentTheme?.name}</Text>
                    </View>
                </View>

                {/* Header Progress */}
                <View style={styles.header}>
                    <View style={styles.progressSection}>
                        <View style={styles.progressBar}>
                            <View style={[styles.progressFill, { width: `${progress}%` }]} />
                        </View>
                        <Text style={styles.progressText}>
                            Jugador {gameState.currentPlayerIndex + 1} de {gameState.players.length}
                        </Text>
                    </View>
                </View>


                {/* Player Header Avatar */}
                <View style={styles.playerSection}>
                    <PlayerAvatar name={currentPlayer.name} index={currentPlayer.id} size={56} />
                    <Text style={styles.playerName} numberOfLines={1}>{currentPlayer.name}</Text>
                    <Text style={styles.playerInstruction}>
                        {cardState === 'waiting' && 'Que nadie más vea la pantalla'}
                        {cardState === 'revealing' && 'No sueltes todavía...'}
                        {cardState === 'revealed' && 'Memoriza tu rol y palabra en secreto'}
                    </Text>
                </View>

                {/* Card Container */}
                <View style={styles.cardContainer}>
                    {/* Hidden Card Front */}
                    <Animated.View
                        style={[
                            styles.card,
                            {
                                opacity: cardOpacity,
                                transform: [{ scale: cardState === 'waiting' ? pulseAnim : cardScale }],
                            },
                        ]}
                    >
                        <TouchableOpacity
                            accessibilityRole="button"
                            style={styles.cardTouchable}
                            onPressIn={startHold}
                            onPressOut={cancelHold}
                            activeOpacity={1}
                            disabled={cardState === 'revealed'}
                        >
                            <LinearGradient
                                colors={['#171A27', '#10121B']}
                                style={styles.cardGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 0, y: 1 }}
                            >
                                <View style={styles.scanIconCircle}>
                                    <MaterialCommunityIcons name="fingerprint" size={60} color={colors.primaryLight} />
                                </View>

                                <Text style={styles.cardHiddenTitle}>IDENTIDAD PRIVADA</Text>
                                <Text style={styles.cardHiddenText}>
                                    {cardState === 'waiting' ? 'Mantén presionado para ver tu rol' : 'Revelando tu rol...'}
                                </Text>

                                <View style={styles.holdProgressContainer}>
                                    <View style={styles.holdProgressBg}>
                                        <Animated.View style={[styles.holdProgressBar, { width: progressWidth }]}>
                                            <LinearGradient
                                                colors={['#7952FF', '#00F0FF']}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 0 }}
                                                style={StyleSheet.absoluteFillObject}
                                            />
                                        </Animated.View>
                                    </View>
                                </View>
                            </LinearGradient>
                        </TouchableOpacity>
                    </Animated.View>

                    {/* Revealed Card Back */}
                    <Animated.View
                        style={[
                            styles.card,
                            styles.cardRevealed,
                            {
                                opacity: revealOpacity,
                                transform: [{ scale: cardScale }, { translateX: shakeAnim }],
                            },
                        ]}
                    >
                        <LinearGradient
                            colors={
                                isClassicImpostor
                                    ? ['#261016', '#14080B']
                                    : ['#0E1826', '#090F1A']
                            }
                            style={[
                                styles.cardGradient,
                                { borderColor: isClassicImpostor ? colors.impostor : colors.cyan },
                            ]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 0, y: 1 }}
                        >
                            <View style={styles.roleContent}>
                                <View
                                    style={[
                                        styles.roleIconCircle,
                                        { backgroundColor: isClassicImpostor ? 'rgba(255, 42, 85, 0.2)' : 'rgba(0, 240, 255, 0.2)' },
                                    ]}
                                >
                                    {isClassicImpostor ? (
                                        <MaterialCommunityIcons name="incognito" size={36} color={colors.impostor} />
                                    ) : (
                                        <Ionicons name="shield-checkmark" size={36} color={colors.cyan} />
                                    )}
                                </View>

                                <Text
                                    style={[
                                        styles.roleTitle,
                                        { color: isClassicImpostor ? colors.impostor : colors.cyan },
                                    ]}
                                >
                                    {isClassicImpostor ? 'IMPOSTOR' : 'TRIPULANTE'}
                                </Text>

                                <View style={styles.wordDisplayBox}>
                                    <Text style={styles.wordDisplayLabel}>
                                        {isClassicImpostor ? 'TU SITUACIÓN' : 'TU PALABRA SECRETA'}
                                    </Text>
                                    <Text style={styles.wordDisplayText} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
                                        {currentPlayer.word || (isClassicImpostor ? '???' : (gameState.secretWord || 'Palabra'))}
                                    </Text>

                                </View>

                                {isClassicImpostor ? (
                                    <View style={styles.impostorWarningBox}>
                                        <Text style={styles.impostorWarningTitle}>NO CONOCES LA PALABRA</Text>
                                        {hasHints && currentPlayer.hint ? (
                                            <View style={styles.hintLine}>
                                                <Text style={styles.hintPrefix}>Tu pista: </Text>
                                                <Text style={styles.hintHighlight}>{currentPlayer.hint}</Text>
                                            </View>
                                        ) : null}
                                    </View>
                                ) : (
                                    <View style={styles.crewmateRuleBox}>
                                        <Text style={styles.crewmateRuleText}>
                                            {isUndercoverMode
                                                ? 'Da pistas ingeniosas sin hacerte notar'
                                                : 'Da pistas sin regalar la palabra'}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </LinearGradient>
                    </Animated.View>
                </View>

                {/* Bottom Trigger Button */}
                {/* Estructura deliberadamente minima, igual a la version de abril que
                    funcionaba: fondo solido y UN SOLO <Text> como hijo directo.
                    Sin LinearGradient, sin iconos de @expo/vector-icons, sin View
                    envolvente ni fragmentos. En el dispositivo se pintaba el fondo del
                    boton pero NINGUNO de sus hijos, asi que se eliminan todas las
                    piezas que podian estar causandolo. */}
                <View style={styles.bottomBar}>
                    <Pressable
                        style={[
                            styles.bottomBtn,
                            cardState === 'revealed' && !canAdvance
                                ? styles.bottomBtnLocked
                                : styles.bottomBtnActive,
                        ]}
                        onPressIn={cardState !== 'revealed' ? startHold : undefined}
                        onPressOut={cardState !== 'revealed' ? cancelHold : undefined}
                        onPress={cardState === 'revealed' ? handleNext : undefined}
                        disabled={cardState === 'revealed' && !canAdvance}
                    >
                        <Text
                            style={
                                cardState === 'revealed' && !canAdvance
                                    ? styles.bottomBtnTextLocked
                                    : styles.bottomBtnText
                            }
                        >
                            {cardState === 'waiting'
                                ? 'MANTÉN PRESIONADO'
                                : cardState === 'revealing'
                                    ? 'REVELANDO...'
                                    : !canAdvance
                                        ? 'Memoriza tu palabra...'
                                        : gameState.currentPlayerIndex === gameState.players.length - 1
                                            ? '¡Comenzar Debate!  →'
                                            : 'Siguiente Jugador  →'}
                        </Text>
                    </Pressable>
                </View>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.bgDeep,
    },
    content: {
        flex: 1,
        paddingHorizontal: 20,
        paddingTop: 16,
    },
    topNav: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    exitBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgGlassHover,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        gap: 4,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    exitBtnText: {
        fontSize: 12,
        fontWeight: '700',
        color: colors.textSecondary,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    progressSection: {
        flex: 1,
    },

    progressBar: {
        height: 4,
        backgroundColor: colors.bgElevated,
        borderRadius: 2,
        overflow: 'hidden',
        marginBottom: 6,
    },
    progressFill: {
        height: '100%',
        backgroundColor: colors.cyan,
    },
    progressText: {
        fontSize: 12,
        color: colors.textMuted,
        fontWeight: '600',
    },
    themeTag: {
        flexShrink: 1,
        marginLeft: 12,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgCard,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        gap: 6,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    themeIcon: {
        fontSize: 14,
    },
    themeName: {
        flexShrink: 1,
        fontSize: 12,
        color: colors.textSecondary,
        fontWeight: '800',
    },
    playerSection: {
        alignItems: 'center',
        marginBottom: 16,
    },
    playerName: {
        marginTop: 10,
        fontSize: 22,
        fontWeight: '900',
        color: colors.textPrimary,
    },
    playerInstruction: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: 2,
        textAlign: 'center',
    },
    cardContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    card: {
        width: '100%',
        maxWidth: 420,
        minHeight: 275,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.borderLight,
        overflow: 'hidden',
    },
    cardRevealed: {
        position: 'absolute',
    },
    cardTouchable: {
        flex: 1,
    },
    cardGradient: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
        borderRadius: 24,
    },
    scanIconCircle: {
        width: 84,
        height: 84,
        borderRadius: 42,
        backgroundColor: colors.bgGlassHover,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    cardHiddenTitle: {
        fontSize: 11,
        fontWeight: '900',
        color: colors.textMuted,
        letterSpacing: 2,
        marginBottom: 4,
    },
    cardHiddenText: {
        fontSize: 14,
        color: colors.textSecondary,
        textAlign: 'center',
        marginBottom: 20,
        fontWeight: '600',
    },
    holdProgressContainer: {
        width: '75%',
    },
    holdProgressBg: {
        height: 6,
        backgroundColor: colors.bgGlass,
        borderRadius: 3,
        overflow: 'hidden',
    },
    holdProgressBar: {
        height: '100%',
    },
    roleContent: {
        alignItems: 'center',
        width: '100%',
    },
    roleIconCircle: {
        width: 68,
        height: 68,
        borderRadius: 34,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    roleTitle: {
        fontSize: 24,
        fontWeight: '900',
        letterSpacing: 2,
        marginBottom: 16,
    },
    wordDisplayBox: {
        width: '100%',
        backgroundColor: colors.bgDeep,
        borderRadius: 16,
        padding: 16,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        marginBottom: 12,
    },
    wordDisplayLabel: {
        fontSize: 11,
        fontWeight: '900',
        color: colors.textMuted,
        letterSpacing: 1.5,
        marginBottom: 6,
    },
    wordDisplayText: {
        fontSize: 28,
        fontWeight: '900',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    impostorWarningBox: {
        alignItems: 'center',
        gap: 4,
    },
    impostorWarningTitle: {
        fontSize: 11,
        fontWeight: '900',
        color: colors.impostor,
        letterSpacing: 1,
    },
    hintLine: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    hintPrefix: {
        fontSize: 15,
        color: colors.textMuted,
    },
    hintHighlight: {
        fontSize: 16,
        fontWeight: '800',
        color: colors.warning,
    },
    crewmateRuleBox: {
        alignItems: 'center',
    },
    crewmateRuleText: {
        fontSize: 12,
        color: colors.textMuted,
        textAlign: 'center',
    },
    bottomBar: {
        paddingVertical: 18,
        // Blindaje: sin esto la barra puede quedar comprimida o empujada fuera de
        // pantalla en telefonos bajos, ocultando el boton de avanzar.
        flexShrink: 0,
    },
    bottomBtn: {
        borderRadius: 16,
        // Altura propia: no depende del texto para existir.
        minHeight: 52,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        paddingHorizontal: 16,
    },
    bottomBtnActive: {
        backgroundColor: '#7952FF',
    },
    bottomBtnLocked: {
        backgroundColor: '#2A2A3E',
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    bottomBtnText: {
        fontSize: 16,
        fontWeight: '900',
        color: '#FFFFFF',
        textAlign: 'center',
    },
    bottomBtnTextLocked: {
        fontSize: 15,
        fontWeight: '800',
        color: colors.textSecondary,
        textAlign: 'center',
    },
});

