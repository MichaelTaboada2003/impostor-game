import React, { useRef, useState } from 'react';
import { Animated, Modal, ScrollView, StyleSheet, TouchableOpacity, Vibration, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '../components/icons';
import { Button, Card, LinkButton, Mask, Screen, T, TopBar, cornerFor } from '../components/ui';
import { playersAtTable, useGame } from '../context/GameContext';
import { useAndroidBack, useReducedMotion } from '../hooks/device';
import { fitLine, palette } from '../styles/theme';
import { Player } from '../types/game';

interface VotingScreenProps {
    onVotedComplete: () => void;
    onBackToDiscussion: () => void;
}

interface VotingOutcome {
    ejectedPlayer: Player | null;
    winner: 'crewmates' | 'impostors' | null;
    isGameOver: boolean;
    impostorsLeft: number;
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

    // Voltea la carta del mas votado, igual que en el reparto
    const flip = useRef(new Animated.Value(0)).current;
    const suspectsScroll = useRef<ScrollView>(null);
    const reducedMotion = useReducedMotion();

    useAndroidBack(onBackToDiscussion);

    // Votante ya registrado. Evita que un doble toque en confirmar salte a alguien.
    const lastVoterId = useRef<number | null>(null);

    const voters = playersAtTable(gameState.players);
    const totalPlayers = voters.length;
    const currentVoter = voters[activeVoterIndex];
    const several = gameState.players.filter(p => p.isImpostor).length > 1;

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
        if (votingOutcome?.ejectedPlayer?.isImpostor) {
            Vibration.vibrate([0, 80, 40, 80, 40, 200]);
        } else {
            Vibration.vibrate([0, 200, 100, 200]);
        }

        if (reducedMotion) {
            setRevealedStatus(true);
            return;
        }
        Animated.timing(flip, { toValue: 1, duration: 200, useNativeDriver: true }).start(() => {
            setRevealedStatus(true);
            Animated.timing(flip, { toValue: 0, duration: 240, useNativeDriver: true }).start();
        });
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

    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    if (!currentVoter) return null;

    // Cartas solapadas como en la mano; con mucha gente se estrechan y se desplazan
    const suspects = voters.filter(p => p.id !== currentVoter.id);
    const stripHeight = Math.max(92, Math.min(168, (height - 330) / suspects.length + OVERLAP));
    const maskSize = Math.min(80, stripHeight - 34);
    const selectedName = suspects.find(p => p.id === selectedSuspectId)?.name;
    const isLastVoter = activeVoterIndex === totalPlayers - 1;

    const ejected = votingOutcome?.ejectedPlayer ?? null;
    const isGameOver = votingOutcome?.isGameOver ?? false;
    const nextRound = (votingOutcome?.currentRound ?? 1) + 1;
    const impostorsLeft = votingOutcome?.impostorsLeft ?? 0;
    const escaped = !isGameOver
        ? impostorsLeft > 1
            ? `Siguen ${impostorsLeft} impostores en la mesa.`
            : 'El impostor sigue en la mesa.'
        : several
        ? 'Ya no quedan rondas para atraparlos a todos: ganan los impostores.'
        : 'Era la última ronda: el impostor se salva y gana.';
    const verdict = !ejected
        ? { title: 'Empate', text: isGameOver ? escaped : `Nadie sale. ${escaped}` }
        : !revealedStatus
        ? { title: 'El más votado', text: `${ejected.votesReceived} de ${totalPlayers} votos` }
        : !ejected.isImpostor
        ? { title: 'Se equivocaron', text: escaped }
        : impostorsLeft === 0
        ? { title: several ? '¡Cayeron todos!' : '¡Lo atraparon!', text: 'La tripulación gana la partida.' }
        : {
              title: '¡Cayó uno!',
              text: isGameOver
                  ? escaped
                  : `Sale de la mesa. ${impostorsLeft === 1 ? 'Queda 1 impostor.' : `Quedan ${impostorsLeft} impostores.`}`,
          };

    return (
        <Screen>
            <View style={styles.header}>
                <TopBar label="Debate" onPress={onBackToDiscussion}>
                    <T color={palette.paper}>Voto {activeVoterIndex + 1} de {totalPlayers}</T>
                </TopBar>
                <T
                    kind="display"
                    size={fitLine(`Vota ${currentVoter.name}`, width - 40, 34, 18)}
                    color={palette.paper}
                    numberOfLines={1}
                    accessibilityRole="header"
                >
                    Vota {currentVoter.name}
                </T>
                <T kind="medium" size={17} color={palette.paper}>{several ? '¿Quién crees que es impostor?' : '¿Quién crees que es el impostor?'}</T>
            </View>

            <ScrollView
                ref={suspectsScroll}
                style={styles.flex}
                contentContainerStyle={styles.hand}
                showsVerticalScrollIndicator={false}
            >
                {suspects.map((player, position) => {
                    const selected = player.id === selectedSuspectId;
                    const ink = selected ? palette.paper : palette.navy;
                    return (
                        <TouchableOpacity
                            key={player.id}
                            style={[
                                styles.strip,
                                { height: stripHeight, marginTop: position === 0 ? 0 : -OVERLAP },
                                selected && styles.stripSelected,
                            ]}
                            onPress={() => handleSelectVote(player.id)}
                            activeOpacity={0.9}
                            accessibilityRole="button"
                            accessibilityLabel={player.name}
                            accessibilityState={{ selected }}
                        >
                            <Mask index={player.id} size={maskSize} tint={selected ? palette.paper : undefined} />
                            <View style={styles.flex}>
                                <T kind="display" size={fitLine(player.name, width - 220, 25, 15)} color={ink} numberOfLines={1}>
                                    {player.name}
                                </T>
                                {selected ? <T kind="medium" color={ink}>Tu sospecha</T> : null}
                            </View>
                            {selected ? <Ionicons name="checkmark" size={34} color={ink} /> : null}
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            <View style={styles.footer}>
                <Button
                    label={selectedName ? `Votar por ${selectedName}` : 'Elige una carta'}
                    tone="paper"
                    disabled={!selectedName}
                    onPress={handleConfirmVote}
                />
                <T kind="medium" size={15} color={palette.paper} center style={styles.pass}>
                    {isLastVoter ? 'Es el último voto' : 'Después, pasa el teléfono'}
                </T>
            </View>

            <Modal
                visible={showEjectionModal}
                animationType="fade"
                // El veredicto no se descarta: hay que elegir como sigue la partida
                onRequestClose={() => {}}
            >
                <View style={[styles.verdict, { paddingTop: 24 + insets.top, paddingBottom: 16 + insets.bottom }]}>
                    <View style={styles.verdictBody}>
                        <T kind="display" size={34} color={palette.paper} center accessibilityRole="header">
                            {verdict.title}
                        </T>
                        <Animated.View
                            style={{
                                transform: [
                                    { rotate: '-2deg' },
                                    { scaleX: flip.interpolate({ inputRange: [0, 1], outputRange: [1, 0.02] }) },
                                ],
                            }}
                        >
                            {ejected ? (
                                <Card
                                    corner={revealedStatus ? cornerFor(ejected.name, ejected.id) : '?'}
                                    cornerSize={34}
                                    style={[styles.verdictCard, height < 700 && styles.verdictCardShort]}
                                >
                                    <Mask index={ejected.id} size={height < 700 ? 84 : 132} />
                                    <T
                                        kind="display"
                                        size={fitLine(ejected.name, 216, 32, 16)}
                                        center
                                        numberOfLines={1}
                                    >
                                        {ejected.name}
                                    </T>
                                    <T size={18} center accessibilityLiveRegion="polite">
                                        {!revealedStatus
                                            ? several ? '¿Es impostor?' : '¿Es el impostor?'
                                            : ejected.isImpostor
                                            ? several ? 'era impostor' : 'era el impostor'
                                            : 'era tripulante'}
                                    </T>
                                </Card>
                            ) : (
                                <Card corner="=" cornerSize={34} style={[styles.verdictCard, height < 700 && styles.verdictCardShort]}>
                                    <MaterialCommunityIcons name="scale-balance" size={132} color={palette.red} />
                                </Card>
                            )}
                        </Animated.View>
                        <T kind="medium" size={18} color={palette.paper} center style={styles.verdictText}>
                            {verdict.text}
                        </T>
                    </View>

                    {ejected && !revealedStatus ? (
                        <Button label="Voltear la carta" onPress={handleRevealEjection} />
                    ) : isGameOver ? (
                        <Button label="Ver resultados" onPress={handleGoToResults} />
                    ) : (
                        <View>
                            <Button
                                label={`Ir a la ronda ${nextRound} de ${votingOutcome?.maxRounds ?? nextRound}`}
                                onPress={handleGoToNextRound}
                            />
                            <LinkButton label="Terminar y revelar ahora" onPress={handleGoToResults} />
                        </View>
                    )}
                </View>
            </Modal>
        </Screen>
    );
};

const OVERLAP = 14;

const styles = StyleSheet.create({
    flex: { flex: 1 },
    header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 4 },
    hand: { paddingHorizontal: 20, paddingVertical: 10 },
    strip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 18,
        paddingHorizontal: 20,
        borderRadius: 20,
        borderWidth: 3,
        borderColor: palette.red,
        backgroundColor: palette.paper,
    },
    stripSelected: {
        backgroundColor: palette.navy,
        zIndex: 1,
        transform: [{ translateX: -4 }, { rotate: '-2deg' }],
    },
    footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12, gap: 8 },
    pass: { minHeight: 22 },
    verdict: { flex: 1, backgroundColor: palette.red, paddingHorizontal: 20 },
    verdictBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 26 },
    verdictCard: { width: 252, height: 350, borderRadius: 22, gap: 12 },
    verdictCardShort: { width: 220, height: 280 },
    verdictText: { lineHeight: 25, maxWidth: 300 },
});
