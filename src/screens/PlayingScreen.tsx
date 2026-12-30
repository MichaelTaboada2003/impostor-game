import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Animated,
    ScrollView,
    Vibration,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '../components/icons';
import { useGame } from '../context/GameContext';
import { WhoStartsModal } from '../components/WhoStartsModal';
import { DebateTimer } from '../components/DebateTimer';
import { ConfirmModal } from '../components/ConfirmModal';
import { colors, gradients } from '../styles/colors';
import { useAndroidBack } from '../hooks/device';

interface PlayingScreenProps {
    onStartVoting: () => void;
    onReveal: () => void;
    onNewGame: () => void;
}

export const PlayingScreen: React.FC<PlayingScreenProps> = ({
    onStartVoting,
    onReveal,
    onNewGame,
}) => {
    const { gameState, resetGame, allThemes, debateClock } = useGame();
    const [showRevealModal, setShowRevealModal] = useState(false);
    const [showWhoStarts, setShowWhoStarts] = useState(false);

    const fadeAnim = useRef(new Animated.Value(0)).current;

    const currentTheme = allThemes.find(t => t.id === gameState.config.themeId);
    const impostorCount = gameState.players.filter(p => p.isImpostor).length;
    const isUndercover = gameState.config.gameMode === 'undercover';

    useEffect(() => {
        Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }, []);

    const handleNewGame = () => {
        resetGame();
        onNewGame();
    };

    const [showExitModal, setShowExitModal] = useState<boolean>(false);
    useAndroidBack(() => setShowExitModal(true));

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={gradients.appBackground}
                style={StyleSheet.absoluteFillObject}
            />

            <ConfirmModal
                visible={showExitModal}
                icon="exit-outline"
                title="¿Salir de la partida?"
                message="La partida actual se pierde. Los nombres y ajustes se conservan."
                actions={[{ label: 'Salir al inicio', tone: 'danger', icon: 'home-outline', onPress: handleNewGame }]}
                cancelLabel="Seguir jugando"
                onCancel={() => setShowExitModal(false)}
            />
            <ConfirmModal
                visible={showRevealModal}
                icon="eye-outline"
                title="¿Revelar sin votar?"
                message="Todos verán la palabra secreta y quién era el impostor. La partida termina aquí."
                actions={[{ label: 'Revelar y terminar', tone: 'danger', icon: 'eye-outline', onPress: onReveal }]}
                cancelLabel="Seguir debatiendo"
                onCancel={() => setShowRevealModal(false)}
            />

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
                    {/* Top Exit Navigation Bar */}
                    <View style={styles.topNavBar}>
                        <TouchableOpacity
                            accessibilityRole="button"
                            style={styles.topExitBtn}
                            onPress={() => {
                                Vibration.vibrate(15);
                                setShowExitModal(true);
                            }}
                            activeOpacity={0.7}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Ionicons name="close" size={16} color={colors.textSecondary} />
                            <Text style={styles.topExitBtnText}>Salir</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Header Info Bar */}
                    <View style={styles.headerInfoCard}>
                        <View style={styles.themeInfoLeft}>
                            <View
                                style={[
                                    styles.themeIconBox,
                                    { backgroundColor: `${currentTheme?.color || colors.primary}25` },
                                ]}
                            >
                                <Text style={styles.themeEmojiText}>{currentTheme?.icon || '🎭'}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.themeTitleText} numberOfLines={1}>
                                    {currentTheme?.name}
                                </Text>
                                <Text style={styles.themeMetaText}>
                                    {gameState.players.length} jugadores · {impostorCount} {impostorCount === 1 ? 'impostor' : 'impostores'}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.headerBadgesRow}>
                            <View style={styles.roundBadge}>
                                <Text style={styles.roundBadgeText}>
                                    Ronda {gameState.currentRound || 1}/{gameState.maxRounds || 2}
                                </Text>
                            </View>

                            {isUndercover && (
                                <View style={styles.undercoverBadge}>
                                    <Text style={styles.undercoverBadgeText}>UNDERCOVER</Text>
                                </View>
                            )}
                        </View>
                    </View>



                    {/* Who Starts Roulette Button */}
                    <TouchableOpacity
                        accessibilityRole="button"
                        style={styles.rouletteCard}
                        onPress={() => {
                            Vibration.vibrate(15);
                            setShowWhoStarts(true);
                        }}
                        activeOpacity={0.8}
                    >
                        <LinearGradient
                            colors={['rgba(121, 82, 255, 0.25)', 'rgba(121, 82, 255, 0.05)']}
                            style={styles.rouletteGradient}
                        >
                            <View style={styles.rouletteIconBox}>
                                <MaterialCommunityIcons name="dice-multiple" size={20} color={colors.primaryLight} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.rouletteTitle}>¿Quién da la primera pista?</Text>
                                <Text style={styles.rouletteSubtitle}>Toca para sortear el jugador inicial</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={colors.primaryLight} />
                        </LinearGradient>
                    </TouchableOpacity>

                    <DebateTimer
                        targetSeconds={gameState.config.roundTimerSeconds || 0}
                        suspended={showWhoStarts}
                        clock={debateClock}
                    />

                    {/* Turn Guidelines Card */}
                    <View style={styles.guidelinesCard}>
                        <View style={styles.guidelinesHeader}>
                            <Ionicons name="bulb-outline" size={16} color={colors.primaryLight} />
                            <Text style={styles.guidelinesTitle}>Dinámica de la Ronda</Text>
                        </View>
                        <View style={styles.guidelinesList}>
                            <View style={styles.guidelineRow}>
                                <View style={styles.dot} />
                                <Text style={styles.guidelineText}>
                                    Por turnos, cada jugador dice <Text style={{ fontWeight: '800', color: '#FFFFFF' }}>UNA</Text> palabra o pista corta.
                                </Text>
                            </View>
                            <View style={styles.guidelineRow}>
                                <View style={styles.dot} />
                                <Text style={styles.guidelineText}>
                                    {isUndercover
                                        ? 'El infiltrado tiene una palabra parecida y no sabe que es distinta.'
                                        : 'El impostor no conoce la palabra secreta e intentará camuflarse.'}
                                </Text>
                            </View>
                            <View style={styles.guidelineRow}>
                                <View style={styles.dot} />
                                <Text style={styles.guidelineText}>
                                    {gameState.maxRounds === 1
                                        ? 'Solo hay una votación: si el impostor se salva, gana.'
                                        : `Si el impostor sobrevive ${gameState.maxRounds} votaciones, gana.`}
                                </Text>
                            </View>
                        </View>
                    </View>
                </Animated.View>
            </ScrollView>

            <View style={styles.bottomBar}>
                <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.votingActionBtn}
                    onPress={() => {
                        Vibration.vibrate(25);
                        onStartVoting();
                    }}
                    activeOpacity={0.85}
                >
                    <LinearGradient
                        colors={['#FF2A55', '#7952FF']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.votingActionGradient}
                    >
                        <MaterialCommunityIcons name="vote" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                        <Text style={styles.votingActionText}>Iniciar Votación</Text>
                    </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.quickRevealLink}
                    onPress={() => setShowRevealModal(true)}
                    activeOpacity={0.7}
                >
                    <Text style={styles.quickRevealLinkText}>Revelar sin votar</Text>
                </TouchableOpacity>
            </View>

            {/* Who Starts Roulette Modal */}
            <WhoStartsModal
                visible={showWhoStarts}
                players={gameState.players}
                onClose={() => setShowWhoStarts(false)}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.bgDeep,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 24,
    },
    content: {
        gap: 14,
    },
    headerInfoCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: colors.bgCard,
        borderRadius: 18,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    themeInfoLeft: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    themeIconBox: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    themeEmojiText: {
        fontSize: 22,
    },
    themeTitleText: {
        fontSize: 17,
        fontWeight: '900',
        color: colors.textPrimary,
    },
    themeMetaText: {
        fontSize: 12,
        color: colors.textMuted,
    },
    headerBadgesRow: {
        alignItems: 'flex-end',
        marginLeft: 10,
        gap: 6,
    },
    roundBadge: {
        backgroundColor: 'rgba(121, 82, 255, 0.2)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: colors.primaryLight,
    },
    roundBadgeText: {
        fontSize: 11,
        fontWeight: '900',
        color: colors.primaryLight,
        letterSpacing: 0.5,
    },
    undercoverBadge: {
        backgroundColor: 'rgba(255, 77, 148, 0.2)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: colors.aiPink,
    },
    undercoverBadgeText: {
        fontSize: 11,
        fontWeight: '900',
        color: colors.aiPink,
        letterSpacing: 0.8,
    },

    rouletteCard: {
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    rouletteGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        gap: 12,
    },
    rouletteIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: colors.bgGlassHover,
        justifyContent: 'center',
        alignItems: 'center',
    },
    rouletteTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    rouletteSubtitle: {
        fontSize: 12,
        color: colors.textMuted,
    },
    guidelinesCard: {
        backgroundColor: colors.bgCard,
        borderRadius: 18,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        gap: 10,
    },
    guidelinesHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    guidelinesTitle: {
        fontSize: 13,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    guidelinesList: {
        gap: 6,
    },
    guidelineRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
    },
    dot: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: colors.cyan,
        marginTop: 6,
    },
    guidelineText: {
        flex: 1,
        fontSize: 12,
        color: colors.textSecondary,
        lineHeight: 16,
    },
    bottomBar: {
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 4,
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
    },
    votingActionBtn: {
        borderRadius: 16,
        overflow: 'hidden',
    },
    votingActionGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
    },
    votingActionText: {
        fontSize: 16,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: 0.5,
    },
    quickRevealLink: {
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
    },
    quickRevealLinkText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.textMuted,
    },
    topNavBar: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        marginBottom: 10,
    },
    topExitBtn: {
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
    topExitBtnText: {
        fontSize: 12,
        fontWeight: '700',
        color: colors.textSecondary,
    },
});

