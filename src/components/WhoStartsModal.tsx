import React, { useState, useEffect, useRef } from 'react';
import { Animated, Modal, StyleSheet, Vibration, View } from 'react-native';
import { Button, Card, Mask, T, cornerFor } from './ui';
import { useReducedMotion } from '../hooks/device';
import { fitLine, palette } from '../styles/theme';
import { Player } from '../types/game';

interface WhoStartsModalProps {
    visible: boolean;
    players: Player[];
    onPicked: (playerId: number) => void;
    onClose: () => void;
}

export const WhoStartsModal: React.FC<WhoStartsModalProps> = ({ visible, players, onPicked, onClose }) => {
    const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
    const [isSpinning, setIsSpinning] = useState(false);
    const reducedMotion = useReducedMotion();
    const scaleAnim = useRef(new Animated.Value(1)).current;

    // La cadena de setTimeout se guarda para poder cancelarla: cerrar a media tirada
    // dejaba la ruleta corriendo, vibrando y escribiendo estado en segundo plano.
    const spinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const stopSpin = () => {
        if (spinTimer.current) {
            clearTimeout(spinTimer.current);
            spinTimer.current = null;
        }
    };

    useEffect(() => {
        if (visible && players.length > 0) {
            spinRoulette();
        } else {
            stopSpin();
        }
        return stopSpin;
    }, [visible]);

    const spinRoulette = () => {
        stopSpin();
        setIsSpinning(true);
        setSelectedPlayer(null);

        const total = players.length;

        // El elegido se decide antes de girar y la tirada se alarga lo justo
        // para terminar sobre el. Antes la ruleta recorria los jugadores en
        // orden y al final sorteaba otro distinto, asi que daba un salto y la
        // animacion no significaba nada.
        const winnerIdx = Math.floor(Math.random() * total);
        const base = 22 + Math.floor(Math.random() * total);
        const lastShown = (base - 1) % total;
        const totalSteps = base + ((winnerIdx - lastShown + total) % total);

        if (reducedMotion) {
            setSelectedPlayer(players[winnerIdx]);
            onPicked(players[winnerIdx].id);
            setIsSpinning(false);
            Vibration.vibrate(60);
            return;
        }

        let counter = 0;
        let speed = 50;

        const step = () => {
            setSelectedPlayer(players[counter % total]);
            Vibration.vibrate(20);
            counter++;

            if (counter < totalSteps) {
                // Desaceleracion final: la ruleta se frena antes de pararse.
                if (counter > totalSteps - 7) {
                    speed += 40;
                }
                spinTimer.current = setTimeout(step, speed);
                return;
            }

            spinTimer.current = null;
            setIsSpinning(false);
            onPicked(players[winnerIdx].id);
                        Vibration.vibrate([0, 80, 50, 180]);

            Animated.sequence([
                Animated.spring(scaleAnim, { toValue: 1.06, friction: 4, useNativeDriver: true }),
                Animated.spring(scaleAnim, { toValue: 1, friction: 6, useNativeDriver: true }),
            ]).start();
        };

        step();
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={styles.overlay}>
                <View style={styles.content} accessibilityViewIsModal>
                    <T kind="display" size={28} color={palette.paper} center accessibilityRole="header">¿Quién empieza?</T>
                    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                        <Card
                            corner={selectedPlayer ? cornerFor(selectedPlayer.name, selectedPlayer.id) : '?'}
                            cornerSize={32}
                            style={styles.card}
                        >
                            {selectedPlayer ? <Mask index={selectedPlayer.id} size={118} /> : null}
                            <T
                                kind="display"
                                size={fitLine(selectedPlayer?.name ?? '', 206, 30, 16)}
                                center
                                numberOfLines={1}
                                accessibilityLiveRegion={isSpinning ? 'none' : 'polite'}
                            >
                                {selectedPlayer?.name ?? ' '}
                            </T>
                            <T kind="medium">{isSpinning ? 'Barajando...' : 'da la primera pista'}</T>
                        </Card>
                    </Animated.View>
                    <T kind="medium" color={palette.paper} center>Después, en sentido horario</T>
                    <View style={styles.actions}>
                        <Button label="Otra vez" tone="paper" small style={styles.again} disabled={isSpinning} onPress={spinRoulette} />
                        <Button label="A jugar" tone="red" style={styles.ready} disabled={isSpinning} onPress={onClose} />
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: palette.navy, alignItems: 'center', justifyContent: 'center', padding: 24 },
    content: { width: '100%', maxWidth: 360, alignItems: 'center', gap: 22 },
    card: { width: 240, height: 330, borderRadius: 22, gap: 12 },
    actions: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
    again: { flex: 1, minHeight: 60, borderRadius: 14 },
    ready: { flex: 1.5 },
});
