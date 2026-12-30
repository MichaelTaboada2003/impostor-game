import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Animated,
    Vibration,
    Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '../components/icons';
import { useGame } from '../context/GameContext';
import { Player } from '../types/game';
import { colors, gradients } from '../styles/colors';
import { useAndroidBack, useReducedMotion } from '../hooks/device';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface VotingScreenProps {
    onVotedComplete: () => void;
    onBackToDiscussion: () => void;
}

interface VotingOutcome {
    ejectedPlayer: Player | null;
    winner: 'crewmates' | 'impostors' | null;
    isGameOver: boolean;
    currentRound: number;
    maxRounds: number;
}

export const VotingScreen: React.FC<VotingScreenProps> = ({
    onVotedComplete,
    onBackToDiscussion,
}) => {
    const { gameState, submitVote, calculateVotingResults, continueToNextRound } = useGame();
    const [selectedSuspectId, setSelectedSuspectId] = useState<number | null>(null);
    const [activeVoterIndex, setActiveVoterIndex] = useState<number>(0);
    const [showEjectionModal, setShowEjectionModal] = useState(false);
    const [votingOutcome, setVotingOutcome] = useState<VotingOutcome | null>(null);
    const [revealedStatus, setRevealedStatus] = useState(false);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const shakeAnim = useRef(new Animated.Value(0)).current;
    const suspectsScroll = useRef<ScrollView>(null);
    const reducedMotion = useReducedMotion();

    useEffect(() => {
        Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }, []);

    useAndroidBack(onBackToDiscussion);

    // Votante ya registrado. Evita que un doble toque en confirmar salte a alguien.
    const lastVoterId = useRef<number | null>(null);

    const totalPlayers = gameState.players.length;
    const currentVoter = gameState.players[activeVoterIndex];

    const handleSelectVote = (suspectId: number) => {
        Vibration.vibrate(25);
        setSelectedSuspectId(suspectId);
    };

    const handleConfirmVote = () => {
        if (selectedSuspectId === null || lastVoterId.current === currentVoter.id) return;
        lastVoterId.current = currentVoter.id;

        submitVote(currentVoter.id, selectedSuspectId);
        setSelectedSuspectId(null);

        if (activeVoterIndex < totalPlayers - 1) {
            setActiveVoterIndex(prev => prev + 1);
            suspectsScroll.current?.scrollTo({ y: 0, animated: false });
        } else {
            const outcome = calculateVotingResults();
            setVotingOutcome(outcome);
            setShowEjectionModal(true);
            setRevealedStatus(false);
            Vibration.vibrate([0, 100, 80, 150, 80, 300]);
        }
    };

    const handleRevealEjection = () => {
        setRevealedStatus(true);
        if (votingOutcome?.ejectedPlayer?.isImpostor) {
            Vibration.vibrate([0, 80, 40, 80, 40, 200]);
        } else {
            Vibration.vibrate([0, 200, 100, 200]);
        }

        if (reducedMotion) return;
        Animated.sequence([
            Animated.timing(shakeAnim, { toValue: 8, duration: 40, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -8, duration: 40, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 6, duration: 40, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
        ]).start();
    };

    const handleGoToNextRound = () => {
        setShowEjectionModal(false);
        continueToNextRound();
        onBackToDiscussion();
    };

    const handleGoToResults = () => {
        setShowEjectionModal(false);
        onVotedComplete();
    };

    if (!currentVoter) return null;

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={gradients.appBackground}
                style={StyleSheet.absoluteFillObject}
            />

            <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.topNavRow}>
                        <TouchableOpacity accessibilityRole="button" onPress={onBackToDiscussion} style={styles.backBtn} activeOpacity={0.7}>
                            <Ionicons name="arrow-back" size={16} color={colors.textSecondary} />
                            <Text style={styles.backBtnText}>Volver a Debate</Text>
                        </TouchableOpacity>

                        <View style={styles.roundHeaderBadge}>
                            <Text style={styles.roundHeaderBadgeText}>
                                Ronda {gameState.currentRound} de {gameState.maxRounds}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.voterHeaderCard}>
                        <View style={styles.voterRow}>
                            <PlayerAvatar name={currentVoter.name} index={currentVoter.id} size={48} />
                            <View style={{ flex: 1 }}>
                                <Text style={styles.title} numberOfLines={1}>
                                    Vota {currentVoter.name}
                                </Text>
                                <Text style={styles.subtitle}>
                                    {activeVoterIndex === 0
                                        ? `Voto 1 de ${totalPlayers}`
                                        : `Voto ${activeVoterIndex + 1} de ${totalPlayers} · pásale el teléfono`}
                                </Text>
                            </View>
                        </View>

                        {/* Progress */}
                        <View style={styles.progressBarBg}>
                            <View
                                style={[
                                    styles.progressBarFill,
                                    { width: `${((activeVoterIndex + 1) / totalPlayers) * 100}%` },
                                ]}
                            />
                        </View>
                    </View>
                </View>

                {/* Prompt Card */}
                <View style={styles.promptCard}>
                    <Ionicons name="finger-print" size={18} color={colors.impostor} style={{ marginRight: 8 }} />
                    <Text style={styles.promptText}>
                        ¿Quién crees que es el impostor?
                    </Text>
                </View>

                {/* Suspects List */}
                <ScrollView
                    ref={suspectsScroll}
                    style={styles.suspectsScroll}
                    contentContainerStyle={styles.suspectsGrid}
                    showsVerticalScrollIndicator={false}
                >
                    {gameState.players.map((player) => {
                        const isSelf = player.id === currentVoter.id;
                        const isSelected = selectedSuspectId === player.id;

                        return (
                            <TouchableOpacity
                                accessibilityRole="button"
                                key={player.id}
                                style={[
                                    styles.suspectCard,
                                    isSelected && styles.suspectCardSelected,
                                    isSelf && styles.suspectCardSelf,
                                ]}
                                onPress={() => handleSelectVote(player.id)}
                                disabled={isSelf}
                                accessibilityState={{ selected: isSelected, disabled: isSelf }}
                                activeOpacity={0.8}
                            >
                                <LinearGradient
                                    colors={
                                        isSelected
                                            ? ['rgba(255, 42, 85, 0.3)', 'rgba(255, 42, 85, 0.08)']
                                            : gradients.cardGlass
                                    }
                                    style={styles.suspectGradient}
                                >
                                    <PlayerAvatar name={player.name} index={player.id} size={40} />

                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={[
                                                styles.suspectName,
                                                isSelected && { color: colors.impostorLight },
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {player.name}
                                        </Text>
                                        {isSelf && (
                                            <Text style={styles.selfLabel}>No puedes votarte</Text>
                                        )}
                                    </View>

                                    {isSelected ? (
                                        <View style={styles.suspectTagBox}>
                                            <Ionicons name="checkmark-circle" size={18} color={colors.impostor} />
                                        </View>
                                    ) : isSelf ? null : (
                                        <View style={styles.emptyCheckRadio} />
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {/* Fixed Bottom CTA Bar */}
                <View style={styles.bottomBar}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        style={[
                            styles.confirmVoteBtn,
                        ]}
                        onPress={handleConfirmVote}
                        disabled={selectedSuspectId === null}
                        activeOpacity={0.85}
                    >
                        <LinearGradient
                            colors={
                                selectedSuspectId !== null
                                    ? ['#FF2A55', '#D6133C']
                                    : ['#232635', '#1B1E2B']
                            }
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.confirmVoteGradient}
                        >
                            <Text
                                style={[
                                    styles.confirmVoteText,
                                    selectedSuspectId === null && { color: colors.textMuted },
                                ]}
                            >
                                {selectedSuspectId === null
                                    ? 'Elige un sospechoso'
                                    : activeVoterIndex < totalPlayers - 1
                                    ? 'Confirmar Voto'
                                    : 'Ver Veredicto del Grupo'}
                            </Text>
                            {selectedSuspectId !== null ? (
                                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
                            ) : null}
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </Animated.View>

            {/* Verdict / Trial Modal */}
            <Modal
                visible={showEjectionModal}
                transparent
                animationType="fade"
                // El veredicto no se descarta: hay que elegir como sigue la partida
                onRequestClose={() => {}}
            >
                <View style={styles.ejectionOverlay}>
                    <Animated.View
                        style={[
                            styles.ejectionCard,
                            { transform: [{ translateX: shakeAnim }] },
                        ]}
                    >
                        <LinearGradient
                            colors={gradients.sheetGlass}
                            style={styles.ejectionGradient}
                        >
                            <View style={styles.verdictHeaderBox}>
                                <MaterialCommunityIcons name="gavel" size={24} color={colors.impostor} />
                                <Text style={styles.ejectionHeaderTitle}>VEREDICTO DEL GRUPO</Text>
                            </View>

                            {/* Round Badge */}
                            {votingOutcome && (
                                <View style={styles.verdictRoundBadge}>
                                    <Text style={styles.verdictRoundBadgeText}>
                                        RONDA {votingOutcome.currentRound} DE {votingOutcome.maxRounds}
                                    </Text>
                                </View>
                            )}

                            {votingOutcome?.ejectedPlayer ? (
                                <>
                                    <Text style={styles.ejectedLabel}>El más votado, con {votingOutcome.ejectedPlayer.votesReceived} de {totalPlayers} votos</Text>
                                    <View style={styles.ejectedNameBox}>
                                        <Text style={styles.ejectedPlayerName}>
                                            {votingOutcome.ejectedPlayer.name}
                                        </Text>
                                    </View>

                                    {!revealedStatus ? (
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            style={styles.revealIdentityBtn}
                                            onPress={handleRevealEjection}
                                            activeOpacity={0.85}
                                        >
                                            <LinearGradient
                                                colors={['#7952FF', '#FF2A55']}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 0 }}
                                                style={styles.revealIdentityGradient}
                                            >
                                                <Ionicons name="eye-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                                                <Text style={styles.revealIdentityText}>
                                                    Revelar Identidad
                                                </Text>
                                            </LinearGradient>
                                        </TouchableOpacity>
                                    ) : (
                                        <View style={styles.verdictResultBox}>
                                            <View
                                                style={[
                                                    styles.verdictIconCircle,
                                                    {
                                                        backgroundColor: votingOutcome.ejectedPlayer.isImpostor
                                                            ? 'rgba(255, 42, 85, 0.2)'
                                                            : 'rgba(0, 240, 255, 0.2)',
                                                    },
                                                ]}
                                            >
                                                {votingOutcome.ejectedPlayer.isImpostor ? (
                                                    <MaterialCommunityIcons name="knife-military" size={40} color={colors.impostor} />
                                                ) : (
                                                    <Ionicons name="shield-checkmark" size={40} color={colors.cyan} />
                                                )}
                                            </View>

                                            <Text
                                                style={[
                                                    styles.verdictRoleText,
                                                    {
                                                        color: votingOutcome.ejectedPlayer.isImpostor
                                                            ? colors.impostor
                                                            : colors.cyan,
                                                    },
                                                ]}
                                            >
                                                {votingOutcome.ejectedPlayer.isImpostor
                                                    ? '¡ERA EL IMPOSTOR!'
                                                    : '¡ERA UN TRIPULANTE!'}
                                            </Text>

                                            <Text style={styles.verdictSub}>
                                                {votingOutcome.ejectedPlayer.isImpostor
                                                    ? '¡La tripulación descubrió al impostor y gana la partida!'
                                                    : votingOutcome.isGameOver
                                                    ? 'Era la última ronda: el impostor sobrevivió y gana la partida.'
                                                    : `"${votingOutcome.ejectedPlayer.name}" era inocente. El impostor sigue en juego.`}
                                            </Text>

                                            {/* If game is over (Impostor caught OR reached max rounds) */}
                                            {votingOutcome.isGameOver ? (
                                                <TouchableOpacity
                                                    accessibilityRole="button"
                                                    style={styles.goToResultsBtn}
                                                    onPress={handleGoToResults}
                                                    activeOpacity={0.85}
                                                >
                                                    <LinearGradient
                                                        colors={['#00B894', '#00F59B']}
                                                        style={styles.goToResultsGradient}
                                                    >
                                                        <Text style={styles.goToResultsText}>
                                                            Ver Resultados Finales
                                                        </Text>
                                                        <Ionicons name="arrow-forward" size={18} color="#07080C" style={{ marginLeft: 6 }} />
                                                    </LinearGradient>
                                                </TouchableOpacity>
                                            ) : (
                                                /* If game continues to next round */
                                                <View style={styles.roundActionCol}>
                                                    <TouchableOpacity
                                                        accessibilityRole="button"
                                                        style={styles.nextRoundPrimaryBtn}
                                                        onPress={handleGoToNextRound}
                                                        activeOpacity={0.85}
                                                    >
                                                        <LinearGradient
                                                            colors={['#7952FF', '#9D7DFF']}
                                                            style={styles.nextRoundGradient}
                                                        >
                                                            <Text style={styles.nextRoundText}>
                                                                Ir a la ronda {votingOutcome.currentRound + 1} de {votingOutcome.maxRounds}
                                                            </Text>
                                                        </LinearGradient>
                                                    </TouchableOpacity>

                                                    <TouchableOpacity
                                                        accessibilityRole="button"
                                                        style={styles.endGameNowBtn}
                                                        onPress={handleGoToResults}
                                                    >
                                                        <Text style={styles.endGameNowText}>
                                                            Terminar partida y revelar ahora
                                                        </Text>
                                                    </TouchableOpacity>
                                                </View>
                                            )}
                                        </View>
                                    )}
                                </>
                            ) : (
                                /* TIE STATE */
                                <View style={styles.tieBox}>
                                    <Ionicons name="scale-outline" size={44} color={colors.warning} style={{ marginBottom: 8 }} />
                                    <Text style={styles.tieTitle}>EMPATE</Text>
                                    <Text style={styles.tieSub}>
                                        {votingOutcome?.isGameOver
                                            ? 'No hubo consenso. El impostor aguantó hasta la última ronda y gana la partida.'
                                            : 'No hubo consenso para expulsar a un sospechoso. El impostor sigue libre.'}
                                    </Text>

                                    {votingOutcome?.isGameOver ? (
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            style={styles.goToResultsBtn}
                                            onPress={handleGoToResults}
                                        >
                                            <LinearGradient
                                                colors={['#7952FF', '#9D7DFF']}
                                                style={styles.goToResultsGradient}
                                            >
                                                <Text style={[styles.goToResultsText, { color: '#FFFFFF' }]}>Ver Resultados</Text>
                                            </LinearGradient>
                                        </TouchableOpacity>
                                    ) : (
                                        <View style={styles.roundActionCol}>
                                            <TouchableOpacity
                                                accessibilityRole="button"
                                                style={styles.nextRoundPrimaryBtn}
                                                onPress={handleGoToNextRound}
                                                activeOpacity={0.85}
                                            >
                                                <LinearGradient
                                                    colors={['#7952FF', '#9D7DFF']}
                                                    style={styles.nextRoundGradient}
                                                >
                                                    <Text style={styles.nextRoundText}>
                                                        Ir a la ronda {(votingOutcome?.currentRound || 1) + 1} de {votingOutcome?.maxRounds || 2}
                                                    </Text>
                                                </LinearGradient>
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                accessibilityRole="button"
                                                style={styles.endGameNowBtn}
                                                onPress={handleGoToResults}
                                            >
                                                <Text style={styles.endGameNowText}>
                                                    Terminar partida y revelar ahora
                                                </Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>
                            )}
                        </LinearGradient>
                    </Animated.View>
                </View>
            </Modal>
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
        paddingTop: 12,
    },
    header: {
        marginBottom: 14,
    },
    topNavRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    backBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
    },
    backBtnText: {
        color: colors.textSecondary,
        fontSize: 13,
        fontWeight: '700',
    },
    roundHeaderBadge: {
        backgroundColor: 'rgba(121, 82, 255, 0.2)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.primaryLight,
    },
    roundHeaderBadgeText: {
        fontSize: 12,
        fontWeight: '800',
        color: colors.primaryLight,
    },
    voterHeaderCard: {
        backgroundColor: colors.bgCard,
        borderRadius: 18,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    voterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    title: {
        fontSize: 22,
        fontWeight: '900',
        color: colors.textPrimary,
    },
    subtitle: {
        fontSize: 13,
        color: colors.textMuted,
        marginTop: 2,
    },
    progressBarBg: {
        height: 4,
        backgroundColor: colors.bgElevated,
        borderRadius: 2,
        overflow: 'hidden',
        marginTop: 12,
    },
    progressBarFill: {
        height: '100%',
        backgroundColor: colors.impostor,
    },
    promptCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 42, 85, 0.1)',
        borderRadius: 14,
        padding: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 42, 85, 0.25)',
    },
    promptText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.textPrimary,
        flex: 1,
    },
    suspectsScroll: {
        flex: 1,
    },
    suspectsGrid: {
        gap: 8,
        paddingBottom: 24,
    },
    suspectCard: {
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    suspectCardSelected: {
        borderColor: colors.impostor,
        borderWidth: 1.5,
    },
    suspectCardSelf: {
        opacity: 0.55,
    },
    suspectGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        gap: 12,
    },
    suspectName: {
        fontSize: 16,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    selfLabel: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: 1,
    },
    suspectTagBox: {
        padding: 4,
    },
    emptyCheckRadio: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 1.5,
        borderColor: colors.borderLight,
    },
    bottomBar: {
        marginHorizontal: -20,
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 16,
        backgroundColor: 'rgba(7, 8, 12, 0.95)',
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
    },
    confirmVoteBtn: {
        borderRadius: 16,
        overflow: 'hidden',
    },
    confirmVoteGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
    },
    confirmVoteText: {
        fontSize: 16,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: 0.3,
    },
    ejectionOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.92)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    ejectionCard: {
        width: '100%',
        maxWidth: 360,
        borderRadius: 26,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    ejectionGradient: {
        padding: 24,
        alignItems: 'center',
    },
    verdictHeaderBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 6,
    },
    ejectionHeaderTitle: {
        fontSize: 12,
        fontWeight: '900',
        color: colors.impostor,
        letterSpacing: 2,
    },
    verdictRoundBadge: {
        backgroundColor: 'rgba(121, 82, 255, 0.2)',
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 8,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: colors.primary,
    },
    verdictRoundBadgeText: {
        fontSize: 11,
        fontWeight: '800',
        color: colors.primaryLight,
        letterSpacing: 1,
    },
    ejectedLabel: {
        fontSize: 13,
        color: colors.textMuted,
        marginBottom: 8,
    },
    ejectedNameBox: {
        backgroundColor: 'rgba(255, 42, 85, 0.15)',
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.impostor,
        marginBottom: 20,
    },
    ejectedPlayerName: {
        fontSize: 24,
        fontWeight: '900',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    revealIdentityBtn: {
        width: '100%',
        borderRadius: 14,
        overflow: 'hidden',
    },
    revealIdentityGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
    },
    revealIdentityText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '900',
    },
    verdictResultBox: {
        width: '100%',
        alignItems: 'center',
    },
    verdictIconCircle: {
        width: 72,
        height: 72,
        borderRadius: 36,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    verdictRoleText: {
        fontSize: 22,
        fontWeight: '900',
        letterSpacing: 1,
        textAlign: 'center',
    },
    verdictSub: {
        fontSize: 13,
        color: colors.textSecondary,
        textAlign: 'center',
        marginTop: 4,
        marginBottom: 18,
        lineHeight: 18,
    },
    goToResultsBtn: {
        width: '100%',
        borderRadius: 14,
        overflow: 'hidden',
    },
    goToResultsGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
    },
    goToResultsText: {
        color: '#07080C',
        fontSize: 15,
        fontWeight: '900',
    },
    roundActionCol: {
        width: '100%',
        gap: 10,
    },
    nextRoundPrimaryBtn: {
        width: '100%',
        borderRadius: 14,
        overflow: 'hidden',
    },
    nextRoundGradient: {
        paddingVertical: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    nextRoundText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '900',
    },
    endGameNowBtn: {
        minHeight: 44,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 6,
    },
    endGameNowText: {
        fontSize: 13,
        color: colors.textMuted,
        fontWeight: '700',
    },
    tieBox: {
        alignItems: 'center',
        width: '100%',
    },
    tieTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: colors.warning,
        marginBottom: 6,
    },
    tieSub: {
        fontSize: 13,
        color: colors.textMuted,
        textAlign: 'center',
        marginBottom: 18,
        lineHeight: 18,
    },
});
