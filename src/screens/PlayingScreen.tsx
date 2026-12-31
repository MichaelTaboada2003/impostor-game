import React, { useState } from 'react';
import { ScrollView, StyleSheet, Vibration, View, useWindowDimensions } from 'react-native';
import { ConfirmModal } from '../components/ConfirmModal';
import { DebateTimer } from '../components/DebateTimer';
import { WhoStartsModal } from '../components/WhoStartsModal';
import { Button, Card, IconButton, LinkButton, Mask, Screen, T, TopBar } from '../components/ui';
import { playersAtTable, useGame } from '../context/GameContext';
import { useMusic } from '../context/MusicContext';
import { useAndroidBack } from '../hooks/device';
import { fitLine, palette } from '../styles/theme';

interface PlayingScreenProps {
    onStartVoting: () => void;
    onReveal: () => void;
    onNewGame: () => void;
}

export const PlayingScreen: React.FC<PlayingScreenProps> = ({ onStartVoting, onReveal, onNewGame }) => {
    const { gameState, resetGame, setStarter, allThemes, debateClock } = useGame();
    const { musicOn, setMusicOn } = useMusic();
    const { width } = useWindowDimensions();
    const [showReveal, setShowReveal] = useState(false);
    const [showExit, setShowExit] = useState(false);
    const [showWhoStarts, setShowWhoStarts] = useState(false);

    useAndroidBack(() => setShowExit(true));

    const { players, maxRounds, currentRound, starterId, config } = gameState;
    const theme = allThemes.find(t => t.id === config.themeId);
    // Orden de turnos: desde quien empieza, siguiendo la mesa
    const atTable = playersAtTable(players);
    const first = Math.max(0, atTable.findIndex(p => p.id === starterId));
    const turns = [...atTable.slice(first), ...atTable.slice(0, first)];
    const starter = turns[0];
    if (!starter) return null;

    const impostors = players.filter(p => p.isImpostor).length;
    const impostorsLeft = atTable.filter(p => p.isImpostor).length;
    // Votaciones que aun se pueden fallar antes de quedarse sin rondas para todos
    const misses = maxRounds - currentRound + 2 - impostorsLeft;
    const rule =
        impostors > 1
            ? `${impostorsLeft === 1 ? 'Queda 1 impostor' : `Quedan ${impostorsLeft} impostores`}: ${
                  misses === 1 ? 'si fallan esta votación, pierden.' : `con ${misses} votaciones falladas, pierden.`
              }`
            : maxRounds === 1
            ? 'Hay una sola votación: si el impostor se salva, gana.'
            : `Si el impostor sobrevive ${maxRounds} votaciones, gana.`;

    const handleExit = () => {
        resetGame();
        onNewGame();
    };

    return (
        <Screen>
            <ConfirmModal
                visible={showExit}
                title="¿Salir de la partida?"
                message="La partida actual se pierde. Los nombres y ajustes se conservan."
                actions={[{ label: 'Salir al inicio', tone: 'danger', onPress: handleExit }]}
                cancelLabel="Seguir jugando"
                onCancel={() => setShowExit(false)}
            />
            <ConfirmModal
                visible={showReveal}
                title="¿Revelar sin votar?"
                message="Todos verán la palabra secreta y quién era el impostor. La partida termina aquí."
                actions={[{ label: 'Revelar y terminar', tone: 'danger', onPress: onReveal }]}
                cancelLabel="Seguir debatiendo"
                onCancel={() => setShowReveal(false)}
            />

            <View style={styles.header}>
                <TopBar label="Salir" icon="close" onPress={() => setShowExit(true)}>
                    <T color={palette.paper} numberOfLines={1} style={styles.shrink}>{theme ? `${theme.name},` : ''}</T>
                    <T color={palette.paper} numberOfLines={1} style={styles.fixed}>ronda {currentRound} de {maxRounds}</T>
                </TopBar>
            </View>

            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                <DebateTimer
                    targetSeconds={config.roundTimerSeconds}
                    suspended={showWhoStarts || showExit || showReveal}
                    clock={debateClock}
                />

                <View style={styles.starter}>
                    <View style={styles.flex}>
                        <T kind="display" size={fitLine(`Empieza ${starter.name}`, width - 170, 23, 14)} color={palette.paper} numberOfLines={1}>
                            Empieza {starter.name}
                        </T>
                        <T kind="medium" color={palette.paper}>En sentido horario</T>
                    </View>
                    <IconButton
                        icon={musicOn ? 'volume-high' : 'volume-mute'}
                        label={musicOn ? 'Silenciar la música' : 'Activar la música'}
                        size={52}
                        onPress={() => setMusicOn(!musicOn)}
                    />
                    <IconButton
                        icon="shuffle"
                        label="Sortear quién empieza"
                        size={52}
                        onPress={() => {
                            Vibration.vibrate(15);
                            setShowWhoStarts(true);
                        }}
                    />
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.turns}
                    contentContainerStyle={styles.turnsRow}
                >
                    {turns.map((player, position) => {
                        const first = position === 0;
                        return (
                            <Card key={player.id} style={[styles.turn, first && styles.turnFirst]}>
                                <Mask index={player.id} size={44} tint={first ? palette.paper : undefined} />
                                <T
                                    size={fitLine(player.name, 78, 14, 11)}
                                    color={first ? palette.paper : palette.navy}
                                    numberOfLines={1}
                                    maxFontSizeMultiplier={1.05}
                                >
                                    {player.name}
                                </T>
                            </Card>
                        );
                    })}
                </ScrollView>

                <T kind="medium" color={palette.paper} style={styles.rule}>
                    {impostors > 1 ? '' : 'Una sola palabra por turno. '}{rule}
                </T>
            </ScrollView>

            <View style={styles.footer}>
                <Button
                    label="Votar"
                    onPress={() => {
                        Vibration.vibrate(25);
                        onStartVoting();
                    }}
                />
                <LinkButton label="Revelar sin votar" onPress={() => setShowReveal(true)} />
            </View>

            <WhoStartsModal
                visible={showWhoStarts}
                players={atTable}
                onPicked={setStarter}
                onClose={() => setShowWhoStarts(false)}
            />
        </Screen>
    );
};

const styles = StyleSheet.create({
    flex: { flex: 1 },
    shrink: { flexShrink: 1 },
    fixed: { flexShrink: 0 },
    header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10 },
    scroll: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 12, gap: 16 },
    starter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    turns: { marginHorizontal: -20, flexGrow: 0 },
    turnsRow: { flexGrow: 1, paddingHorizontal: 20, gap: 8 },
    turn: { flexGrow: 1, minWidth: 82, height: 96, borderRadius: 12, gap: 6, paddingHorizontal: 2 },
    turnFirst: { backgroundColor: palette.navy },
    rule: { lineHeight: 23 },
    footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 6 },
});
