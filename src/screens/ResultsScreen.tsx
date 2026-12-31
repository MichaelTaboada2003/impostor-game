import React, { useEffect, useRef } from 'react';
import { Animated, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '../components/icons';
import { Button, Card, CardBack, Mask, Screen, T, cornerFor } from '../components/ui';
import { useGame } from '../context/GameContext';
import { useAndroidBack, useReducedMotion } from '../hooks/device';
import { fitLine, fitSize, palette } from '../styles/theme';

interface ResultsScreenProps {
    onReplay: () => void;
    onNewGame: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({ onReplay, onNewGame }) => {
    const { gameState, replayCurrentTheme, resetGame } = useGame();
    const { width, height } = useWindowDimensions();
    const reducedMotion = useReducedMotion();
    const deal = useRef(new Animated.Value(0)).current;

    const impostors = gameState.players.filter(p => p.isImpostor);
    const single = impostors.length === 1 ? impostors[0] : null;
    const votes = gameState.votingHistory ?? [];
    // Sin ganador, la partida se termino a mano
    const title =
        gameState.winner === 'crewmates'
            ? 'Gana la tripulación'
            : gameState.winner === 'impostors'
            ? single
                ? 'Gana el impostor'
                : 'Ganan los impostores'
            : 'Partida terminada';

    useEffect(() => {
        if (reducedMotion) {
            deal.setValue(1);
            return;
        }
        Animated.spring(deal, { toValue: 1, friction: 7, tension: 50, useNativeDriver: true }).start();
    }, [reducedMotion]);

    const handleReplay = () => {
        replayCurrentTheme();
        onReplay();
    };

    const handleNewGame = () => {
        resetGame();
        onNewGame();
    };

    useAndroidBack(handleNewGame);

    const scale = height < 720 ? 0.74 : 1;
    const cardSize = { width: 224 * scale, height: 318 * scale };
    const tilt = (degrees: number) =>
        deal.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${degrees}deg`] });

    return (
        <Screen>
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                {single ? (
                    <View style={[styles.stage, { height: 356 * scale }]}>
                        <Animated.View
                            style={[
                                styles.behind,
                                {
                                    transform: [
                                        { translateX: deal.interpolate({ inputRange: [0, 1], outputRange: [0, -38 * scale] }) },
                                        { rotate: tilt(-14) },
                                    ],
                                },
                            ]}
                        >
                            <CardBack style={cardSize} />
                        </Animated.View>
                        <Animated.View style={{ transform: [{ translateX: 10 }, { rotate: tilt(4) }] }}>
                            <Card
                                corner={cornerFor(single.name, single.id)}
                                cornerSize={32 * scale}
                                style={[cardSize, styles.front, { gap: 10 * scale }]}
                            >
                                <Mask index={single.id} size={scale < 1 ? 74 : 116} />
                                <T kind="display" size={fitLine(single.name, 186 * scale, 32, 14)} center numberOfLines={1}>
                                    {single.name}
                                </T>
                                <T size={scale < 1 ? 14 : 17}>era el impostor</T>
                            </Card>
                        </Animated.View>
                    </View>
                ) : (
                    <View style={styles.several}>
                        <T size={18} color={palette.paper} center>Los impostores eran</T>
                        <View style={styles.severalCards}>
                            {impostors.map((player, i) => (
                                <Animated.View key={player.id} style={{ transform: [{ rotate: tilt(i % 2 ? 2 : -2) }] }}>
                                    <Card corner={cornerFor(player.name, player.id)} cornerSize={18} style={styles.smallCard}>
                                        <Mask index={player.id} size={62} />
                                        <T kind="display" size={fitLine(player.name, 112, 18, 11)} numberOfLines={1}>
                                            {player.name}
                                        </T>
                                        <T size={14}>
                                            {player.caught || player.id === gameState.ejectedPlayerId ? 'Cayó' : 'Se salvó'}
                                        </T>
                                    </Card>
                                </Animated.View>
                            ))}
                        </View>
                    </View>
                )}

                <View style={styles.summary}>
                    <T
                        kind="display"
                        size={fitLine(title, width - 40, 31, 20)}
                        color={palette.paper}
                        center
                        accessibilityRole="header"
                    >
                        {title}
                    </T>
                    <T kind="medium" size={17} color={palette.paper} center>La palabra era</T>
                    <T kind="display" size={fitSize(gameState.secretWord, width - 60, 27, 16)} color={palette.paper} center>
                        {gameState.secretWord}
                    </T>
                    {gameState.config.gameMode === 'undercover' && gameState.undercoverWord ? (
                        <T kind="medium" size={17} color={palette.paper} center>
                            El infiltrado tenía {gameState.undercoverWord}
                        </T>
                    ) : null}
                </View>

                {votes.length > 0 ? (
                    <View style={styles.votes}>
                        {votes.map(vote => {
                            const hit = impostors.some(p => p.id === vote.targetId);
                            return (
                                <View key={vote.voterId} style={styles.vote}>
                                    <T color={palette.paper} style={styles.flex} numberOfLines={2}>
                                        {vote.voterName} votó a {vote.targetName}
                                    </T>
                                    <T color={palette.paper}>{hit ? 'Acertó' : 'Falló'}</T>
                                    <Ionicons name={hit ? 'checkmark' : 'close'} size={20} color={palette.paper} />
                                </View>
                            );
                        })}
                    </View>
                ) : null}
            </ScrollView>

            <View style={styles.footer}>
                <Button label="Otra baraja" tone="paper" small style={styles.other} onPress={handleNewGame} />
                <Button label="Revancha" style={styles.again} onPress={handleReplay} />
            </View>
        </Screen>
    );
};

const styles = StyleSheet.create({
    flex: { flex: 1 },
    scroll: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, gap: 18, justifyContent: 'space-between' },
    stage: { alignItems: 'center', justifyContent: 'center' },
    behind: { position: 'absolute' },
    front: { borderRadius: 22, borderWidth: 4, borderColor: palette.red },
    several: { gap: 14, paddingTop: 12 },
    severalCards: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
    smallCard: { width: 132, height: 176, borderRadius: 16, gap: 6 },
    summary: { gap: 4 },
    votes: { borderBottomWidth: 2, borderBottomColor: palette.redLine },
    vote: {
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderTopWidth: 2,
        borderTopColor: palette.redLine,
    },
    footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
    other: { flex: 1, minHeight: 60, borderRadius: 14 },
    again: { flex: 1.4 },
});
